import "server-only";

import type { Acteur, ServiceResult } from "@/types";
import type { MessageType, Prisma, StatutJustification } from "@prisma/client";
import type { FichierData } from "@/services/piece-jointe.service";

import { prisma } from "@/lib/prisma";
import { messageRefusEvaluation } from "@/lib/roles";
import { refusDeStatutDeDepart } from "@/lib/statut-de-depart";
import {
  LIBELLE_TYPE_OBJECTIF,
  MESSAGE_ACCES_REFUSE,
  MESSAGE_JUSTIFICATION_INTROUVABLE,
  estJustificationValidee,
  peutEcrireDansLeFil,
} from "@/lib/justification";
import {
  droitsSurEtape,
  peutOuvrirJustification,
} from "@/services/acces.service";
import {
  marquerTraiteePourEvaluateurs,
  prevenir,
} from "@/services/prevenir.service";

export const CONFLIT_JUSTIFICATION = {
  success: false,
  error: "Cette justification a changé. Recharge le fil avant de réessayer.",
} as const;

export const MESSAGE_CONTENU_VIDE = "Le message ne peut pas être vide";

export const MESSAGE_FIL_INCLUDE = {
  auteur: { select: { id: true, name: true, image: true } },
  fichier: { select: { id: true, nomOriginal: true, mimeType: true } },
} satisfies Prisma.MessageInclude;

export type ThreadMessage = Prisma.MessageGetPayload<{
  include: typeof MESSAGE_FIL_INCLUDE;
}>;

type MessageAEcrire = {
  justificationId: string;
  auteurId: string;
  contenu: string | null;
  type: MessageType;
  fichierData?: FichierData | null;
};

type MiseAJourJustification = Pick<
  Prisma.JustificationUncheckedUpdateInput,
  "statut" | "soumiseAt" | "valideeAt" | "valideeParId"
>;

type DemandeMessage = {
  acteur: Acteur;
  authorName: string;
  justification: JustificationANotifier;
  contenu: string | null;
  fichierData?: FichierData | null;
};

export type JustificationANotifier = NonNullable<
  Awaited<ReturnType<typeof getJustificationANotifier>>
>;

export class DiscussionService {
  static addMessage(
    tx: Prisma.TransactionClient,
    input: MessageAEcrire,
  ): Promise<ThreadMessage> {
    const { justificationId, auteurId, contenu, type, fichierData } = input;

    return tx.message.create({
      data: {
        justificationId,
        auteurId,
        contenu,
        type,
        fichier: fichierData
          ? { create: { justificationId, ...fichierData } }
          : undefined,
      },
      include: MESSAGE_FIL_INCLUDE,
    });
  }

  static ajouterMessageEtChangerStatut(input: {
    message: MessageAEcrire;
    statutLu: StatutJustification;
    miseAJour: MiseAJourJustification;
  }): Promise<ServiceResult<ThreadMessage>> {
    const { message, statutLu, miseAJour } = input;

    return prisma.$transaction(
      async (tx): Promise<ServiceResult<ThreadMessage>> => {
        const { count } = await tx.justification.updateMany({
          where: { id: message.justificationId, statut: statutLu },
          data: miseAJour,
        });

        if (!count) return CONFLIT_JUSTIFICATION;

        return {
          success: true,
          data: await DiscussionService.addMessage(tx, message),
        };
      },
    );
  }

  static async postMessage(input: {
    acteur: Acteur;
    authorName: string;
    justificationId: string;
    contenu?: string | null;
    fichierData?: FichierData | null;
  }): Promise<ServiceResult<ThreadMessage>> {
    const { acteur, authorName, justificationId, fichierData } = input;
    const contenu = input.contenu?.trim() || null;

    if (!contenu && !fichierData) {
      return { success: false, error: MESSAGE_CONTENU_VIDE };
    }

    const verification = await verifierEcriture(acteur, justificationId);

    if (!verification.success) {
      return verification;
    }

    const { justification, estLeChef } = verification.data;
    const demande = { acteur, authorName, justification, contenu, fichierData };

    return ecrireMessage(demande, estLeChef);
  }
}

export function getJustificationANotifier(justificationId: string) {
  return prisma.justification.findUnique({
    where: { id: justificationId },
    select: {
      id: true,
      chefId: true,
      etapeId: true,
      statut: true,
      objectif: { select: { code: true, description: true, type: true } },
      etape: { select: { name: true, type: true, niveau: true } },
      chef: { select: { name: true, email: true } },
    },
  });
}

export async function estEvaluateur(
  acteur: Acteur,
  justification: { etapeId: string },
): Promise<boolean> {
  const droits = await droitsSurEtape(acteur, justification.etapeId);

  return droits.peutEvaluer;
}

async function verifierEcriture(
  acteur: Acteur,
  justificationId: string,
): Promise<
  ServiceResult<{ justification: JustificationANotifier; estLeChef: boolean }>
> {
  if (!(await peutOuvrirJustification(acteur, justificationId))) {
    return { success: false, error: MESSAGE_ACCES_REFUSE };
  }

  const justification = await getJustificationANotifier(justificationId);

  if (!justification) {
    return { success: false, error: MESSAGE_JUSTIFICATION_INTROUVABLE };
  }

  const estLeChef = justification.chefId === acteur.id;
  const refus = await refusDEcriture(acteur, justification, estLeChef);

  return refus
    ? { success: false, error: refus }
    : { success: true, data: { justification, estLeChef } };
}

async function refusDEcriture(
  acteur: Acteur,
  justification: JustificationANotifier,
  estLeChef: boolean,
): Promise<string | null> {
  if (estJustificationValidee(justification.statut)) {
    return `Cette ${LIBELLE_TYPE_OBJECTIF[justification.objectif.type]} est validée, le fil est clôturé`;
  }

  const peutEcrire = peutEcrireDansLeFil({
    estProprietaire: estLeChef,
    aLeDroit: await estEvaluateur(acteur, justification),
  });

  if (!peutEcrire) {
    return messageRefusEvaluation(justification.etape.type);
  }

  return estLeChef
    ? null
    : refusDeStatutDeDepart(justification.statut, justification.objectif.type);
}

async function ecrireMessage(demande: DemandeMessage, estLeChef: boolean) {
  const { justification } = demande;
  const resultat = await DiscussionService.ajouterMessageEtChangerStatut({
    message: messageUtilisateur(demande),
    statutLu: justification.statut,
    miseAJour: estLeChef
      ? { statut: "SOUMISE", soumiseAt: new Date() }
      : { statut: "DEMANDE_PRECISION" },
  });

  if (!resultat.success) return resultat;

  if (!estLeChef) {
    await marquerTraiteePourEvaluateurs(justification.id, justification.chefId);
  }
  await prevenir({
    nom: estLeChef ? "MESSAGE_DU_CHEF" : "MESSAGE_D_EVALUATEUR",
    justification,
    message: { auteur: demande.authorName, texte: demande.contenu },
  });

  return resultat;
}

function messageUtilisateur(demande: DemandeMessage): MessageAEcrire {
  return {
    justificationId: demande.justification.id,
    auteurId: demande.acteur.id,
    contenu: demande.contenu,
    type: "USER",
    fichierData: demande.fichierData,
  };
}
