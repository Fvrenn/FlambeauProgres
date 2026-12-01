import "server-only";

import type {
  JustificationAnnoncee,
  NouveauMessage,
  ServiceResult,
} from "@/types";

import {
  Prisma,
  type MessageType,
  type StatutJustification,
  type UserRole,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { REGLES_JUSTIFICATION } from "@/lib/fichiers";
import { StorageService } from "@/services/storage.service";
import {
  estEtape3,
  messageRefusEvaluation,
  peutTraiterDossierDe,
} from "@/lib/roles";
import {
  LIBELLE_TYPE_OBJECTIF,
  MESSAGE_AUTO_EVALUATION_ANNULER,
  MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
  TITRE_VALIDATION,
  estAValider,
  estJustificationValidee,
  peutEcrireDansLeFil,
  refusDeEvaluation,
} from "@/lib/justification";
import {
  droitsSurEtape,
  peutOuvrirJustification,
} from "@/services/acces.service";
import { estValideePourChef, getEtatDossier } from "@/services/dossier.service";
import {
  marquerTraiteePourEvaluateurs,
  prevenir,
  prevenirSi,
} from "@/services/prevenir.service";

export type FichierData = {
  nomOriginal: string;
  nomStockage: string;
  cheminFichier: string;
  type: "IMAGE" | "DOCUMENT";
  mimeType: string;
  taille: number;
};

export const MESSAGE_FIL_INCLUDE = {
  auteur: { select: { id: true, name: true, image: true } },
  fichier: { select: { id: true, nomOriginal: true, mimeType: true } },
} satisfies Prisma.MessageInclude;

export type ThreadMessage = Prisma.MessageGetPayload<{
  include: typeof MESSAGE_FIL_INCLUDE;
}>;

type ThreadData = {
  justificationId: string;
  statut: StatutJustification;
  objectif: { code: string; description: string };
  chef: { id: string; name: string };
  etapeId: string;
  etapeValidee: boolean;
  messages: ThreadMessage[];
};

export class DiscussionService {
  static addMessage(
    tx: Prisma.TransactionClient,
    input: {
      justificationId: string;
      auteurId: string;
      contenu: string | null;
      type: MessageType;
      fichierData?: FichierData | null;
    },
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

  static async stockerPieceJointe(
    file: File | undefined,
  ): Promise<ServiceResult<FichierData | null>> {
    if (!file) {
      return { success: true, data: null };
    }

    try {
      const { fileName, storedPath } = await StorageService.uploadFile(
        file,
        "justifications",
        REGLES_JUSTIFICATION,
      );

      return {
        success: true,
        data: {
          nomOriginal: file.name,
          nomStockage: fileName,
          cheminFichier: storedPath,
          type: file.type.startsWith("image/") ? "IMAGE" : "DOCUMENT",
          mimeType: file.type || "application/octet-stream",
          taille: file.size,
        },
      };
    } catch (error) {
      console.error("Erreur d'upload:", error);

      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors du téléchargement du fichier",
      };
    }
  }

  static async getThread(
    viewerId: string,
    viewerRole: UserRole,
    justificationId: string,
  ): Promise<ServiceResult<ThreadData>> {
    const allowed = await peutOuvrirJustification(
      { id: viewerId, role: viewerRole },
      justificationId,
    );

    if (!allowed) {
      return { success: false, error: "Accès refusé" };
    }

    const justification = await prisma.justification.findUnique({
      where: { id: justificationId },
      include: {
        chef: { select: { id: true, name: true } },
        objectif: { select: { code: true, description: true, type: true } },
        messages: {
          include: MESSAGE_FIL_INCLUDE,
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!justification) {
      return { success: false, error: "Justification introuvable" };
    }

    const etapeValidee = await estValideePourChef(
      justification.chefId,
      justification.etapeId,
    );

    return {
      success: true,
      data: {
        justificationId: justification.id,
        statut: justification.statut,
        objectif: justification.objectif,
        chef: justification.chef,
        etapeId: justification.etapeId,
        etapeValidee,
        messages: justification.messages,
      },
    };
  }

  static async postMessage(input: {
    viewerId: string;
    viewerRole: UserRole;
    authorName: string;
    justificationId: string;
    contenu?: string | null;
    fichierData?: FichierData | null;
  }): Promise<ServiceResult<ThreadMessage>> {
    const {
      viewerId,
      viewerRole,
      authorName,
      justificationId,
      contenu,
      fichierData,
    } = input;

    const trimmed = contenu?.trim() || null;

    if (!trimmed && !fichierData) {
      return { success: false, error: "Le message ne peut pas être vide" };
    }

    const allowed = await peutOuvrirJustification(
      { id: viewerId, role: viewerRole },
      justificationId,
    );

    if (!allowed) {
      return { success: false, error: "Accès refusé" };
    }

    const justification = await getJustificationANotifier(justificationId);

    if (!justification) {
      return { success: false, error: "Justification introuvable" };
    }

    if (estJustificationValidee(justification.statut)) {
      return {
        success: false,
        error: `Cette ${LIBELLE_TYPE_OBJECTIF[justification.objectif.type]} est validée, le fil est clôturé`,
      };
    }

    const fromChef = justification.chefId === viewerId;

    const peutEcrire = peutEcrireDansLeFil({
      estProprietaire: fromChef,
      aLeDroit: await estEvaluateur(viewerId, viewerRole, justification),
    });

    if (!peutEcrire) {
      return {
        success: false,
        error: messageRefusEvaluation(justification.etape.type),
      };
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await this.addMessage(tx, {
        justificationId,
        auteurId: viewerId,
        contenu: trimmed,
        type: "USER",
        fichierData,
      });

      await tx.justification.update({
        where: { id: justificationId },
        data: {
          statut: fromChef ? "SOUMISE" : "DEMANDE_PRECISION",
          ...(fromChef ? { soumiseAt: new Date() } : {}),
        },
      });

      return created;
    });

    const nouveauMessage = { auteur: authorName, texte: trimmed };

    if (fromChef) {
      await prevenirApresMessageDuChef(justification, nouveauMessage);
    } else {
      await prevenirApresMessageDEvaluateur(justification, nouveauMessage);
    }

    return { success: true, data: message };
  }

  static async validateRealisation(input: {
    referentId: string;
    referentName: string;
    referentRole: UserRole;
    justificationId: string;
  }): Promise<ServiceResult<ThreadMessage>> {
    const { referentId, referentName, referentRole, justificationId } = input;

    const justification = await getJustificationANotifier(justificationId);

    if (!justification) {
      return { success: false, error: "Justification introuvable" };
    }

    const refus = refusDeEvaluation({
      type: justification.etape.type,
      aLeDroit: await estEvaluateur(referentId, referentRole, justification),
      peutTraiterCeChef: peutTraiterDossierDe(
        referentRole,
        referentId,
        justification.chefId,
      ),
    });

    if (refus) {
      return { success: false, error: refus };
    }

    if (justification.statut === "VALIDEE") {
      return {
        success: false,
        error: `Cette ${LIBELLE_TYPE_OBJECTIF[justification.objectif.type]} est déjà validée`,
      };
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await this.addMessage(tx, {
        justificationId,
        auteurId: referentId,
        contenu: `✓ ${TITRE_VALIDATION[justification.objectif.type]}`,
        type: "SYSTEM",
      });

      await tx.justification.update({
        where: { id: justificationId },
        data: {
          statut: "VALIDEE",
          valideeAt: new Date(),
          valideeParId: referentId,
        },
      });

      return created;
    });

    await marquerTraiteePourEvaluateurs(justificationId, justification.chefId);
    await prevenir({ nom: "OBJECTIF_VALIDE", justification, referentName });
    await prevenirSiDossierAValider(justification);

    return { success: true, data: message };
  }

  static async annulerValidation(input: {
    referentId: string;
    referentRole: UserRole;
    justificationId: string;
  }): Promise<ServiceResult<ThreadMessage>> {
    const { referentId, referentRole, justificationId } = input;

    const justification = await getJustificationANotifier(justificationId);

    if (!justification) {
      return { success: false, error: "Justification introuvable" };
    }

    if (!(await estEvaluateur(referentId, referentRole, justification))) {
      return {
        success: false,
        error: messageRefusEvaluation(justification.etape.type),
      };
    }

    if (!peutTraiterDossierDe(referentRole, referentId, justification.chefId)) {
      return { success: false, error: MESSAGE_AUTO_EVALUATION_ANNULER };
    }

    if (justification.statut !== "VALIDEE") {
      return {
        success: false,
        error: `Cette ${LIBELLE_TYPE_OBJECTIF[justification.objectif.type]} n'est pas validée`,
      };
    }

    if (await estValideePourChef(justification.chefId, justification.etapeId)) {
      return { success: false, error: MESSAGE_RETOUR_EN_ARRIERE_REFUSE };
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await this.addMessage(tx, {
        justificationId,
        auteurId: referentId,
        contenu: "↺ Validation annulée",
        type: "SYSTEM",
      });

      await tx.justification.update({
        where: { id: justificationId },
        data: {
          statut: "SOUMISE",
          valideeAt: null,
          valideeParId: null,
        },
      });

      return created;
    });

    return { success: true, data: message };
  }
}

function getJustificationANotifier(justificationId: string) {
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

async function prevenirApresMessageDuChef(
  justification: JustificationAnnoncee,
  message: NouveauMessage,
): Promise<void> {
  await prevenir({ nom: "MESSAGE_DU_CHEF", justification, message });
}

async function prevenirApresMessageDEvaluateur(
  justification: JustificationAnnoncee,
  message: NouveauMessage,
): Promise<void> {
  await marquerTraiteePourEvaluateurs(justification.id, justification.chefId);
  await prevenir({ nom: "MESSAGE_D_EVALUATEUR", justification, message });
}

async function prevenirSiDossierAValider(
  justification: JustificationAnnoncee & { etape: { niveau: number } },
): Promise<void> {
  if (!estEtape3(justification.etape.type)) {
    return;
  }

  const { chefId, etapeId, etape } = justification;

  await prevenirSi(
    async () =>
      estAValider(
        await getEtatDossier(chefId, { id: etapeId, niveau: etape.niveau }),
      ),
    {
      nom: "DOSSIER_A_VALIDER",
      chefId,
      chefName: justification.chef.name,
      etape: { id: etapeId, name: etape.name },
    },
  );
}

async function estEvaluateur(
  userId: string,
  role: UserRole,
  justification: { etapeId: string },
): Promise<boolean> {
  const droits = await droitsSurEtape(
    { id: userId, role },
    justification.etapeId,
  );

  return droits.peutEvaluer;
}
