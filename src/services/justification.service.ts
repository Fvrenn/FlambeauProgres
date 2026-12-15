import "server-only";

import type { ServiceResult } from "@/types";
import type { Objectif, Prisma, TypeEtape, TypeObjectif } from "@prisma/client";
import type { FichierData } from "@/services/piece-jointe.service";

import {
  justificationALaSoumission,
  LIBELLE_TYPE_OBJECTIF,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { messageDejaValidee } from "@/lib/statut-de-depart";
import { DiscussionService } from "@/services/discussion.service";
import { EtapeService } from "@/services/etape.service";
import { prevenir } from "@/services/prevenir.service";

export const MESSAGE_TEXTE_OBLIGATOIRE =
  "La description est obligatoire pour cet objectif";
export const MESSAGE_COMPETENCE_A_DECRIRE =
  "Décris ta compétence avant de la soumettre";

export const MESSAGE_OBJECTIF_INTROUVABLE = "Objectif non trouvé";
export const MESSAGE_SOUMISSION_VIDE = "Ajoute une description ou un fichier";

type Soumission = {
  chefId: string;
  chefName: string;
  objectifId: string;
  contenu: string;
};

type ObjectifSoumis = Objectif & {
  etape: { niveau: number; name: string; type: TypeEtape };
};

type DonneesJustification = Omit<
  Prisma.JustificationUncheckedCreateInput,
  "objectifId" | "chefId" | "etapeId"
>;

type SoumissionPreparee = {
  chefId: string;
  chefName: string;
  objectif: ObjectifSoumis;
  contenu: string;
};

type SoumissionAEvaluer = SoumissionPreparee & {
  fichierData: FichierData | null;
};

export class JustificationService {
  static async submitCompetence(input: Soumission): Promise<ServiceResult> {
    const preparation = await preparerSoumission(input, "COMPETENCE");

    if (!preparation.success) {
      return preparation;
    }

    return soumettreOuEnregistrerCompetence({
      chefId: input.chefId,
      chefName: input.chefName,
      ...preparation.data,
    });
  }

  static async submitRealisation(
    input: Soumission & { fichierData: FichierData | null },
  ): Promise<ServiceResult> {
    const preparation = await preparerSoumission(input, "REALISATION");

    if (!preparation.success) {
      return preparation;
    }

    if (!preparation.data.contenu && !input.fichierData) {
      return refus(MESSAGE_SOUMISSION_VIDE);
    }

    return soumettreAEvaluation({ ...input, ...preparation.data });
  }
}

function refus(error: string) {
  return { success: false as const, error };
}

function lireObjectif(objectifId: string) {
  return prisma.objectif.findUnique({
    where: { id: objectifId },
    include: { etape: { select: { niveau: true, name: true, type: true } } },
  });
}

async function preparerSoumission(
  { chefId, objectifId, contenu }: Soumission,
  typeAttendu: TypeObjectif,
) {
  const objectif = await lireObjectif(objectifId);

  if (!objectif) {
    return refus(MESSAGE_OBJECTIF_INTROUVABLE);
  }

  if (objectif.type !== typeAttendu) {
    return refus(
      `Cet objectif n'est pas une ${LIBELLE_TYPE_OBJECTIF[typeAttendu]}`,
    );
  }

  const acces = await EtapeService.verifierAcces(chefId, objectif.etapeId);

  if (!acces.success) {
    return refus(acces.error);
  }

  const trimmed = contenu.trim();

  if (objectif.texteRequis && !trimmed) {
    return refus(MESSAGE_TEXTE_OBLIGATOIRE);
  }

  return { success: true as const, data: { objectif, contenu: trimmed } };
}

async function soumettreOuEnregistrerCompetence(
  input: SoumissionPreparee,
): Promise<ServiceResult> {
  const soumission = justificationALaSoumission(
    "COMPETENCE",
    input.objectif.etape.niveau,
    new Date(),
  );

  if (soumission.statut !== "SOUMISE") {
    return enregistrerSansEvaluation(input, soumission);
  }

  return input.contenu
    ? soumettreAEvaluation({ ...input, fichierData: null })
    : refus(MESSAGE_COMPETENCE_A_DECRIRE);
}

async function enregistrerSansEvaluation(
  { chefId, objectif, contenu }: SoumissionPreparee,
  soumission: ReturnType<typeof justificationALaSoumission>,
): Promise<ServiceResult> {
  const existing = await lireJustificationExistante(chefId, objectif.id);

  await ecrireJustification(prisma, {
    existingId: existing?.id,
    chefId,
    objectif,
    donnees: {
      contenu: contenu || null,
      statut: soumission.statut,
      valideeAt: soumission.valideeAt,
    },
  });

  return { success: true };
}

async function soumettreAEvaluation(
  input: SoumissionAEvaluer,
): Promise<ServiceResult> {
  const { chefId, chefName, objectif } = input;
  const existing = await lireJustificationExistante(chefId, objectif.id);

  if (existing?.statut === "VALIDEE") {
    return refus(messageDejaValidee(objectif.type));
  }

  const justificationId = await enregistrerSoumission(input, existing?.id);

  await prevenir({
    nom: "JUSTIFICATION_SOUMISE",
    justificationId,
    chefName,
    objectif,
    etape: {
      id: objectif.etapeId,
      name: objectif.etape.name,
      type: objectif.etape.type,
    },
  });

  return { success: true };
}

function enregistrerSoumission(
  input: SoumissionAEvaluer,
  existingId: string | undefined,
): Promise<string> {
  const { chefId, objectif, contenu, fichierData } = input;

  return prisma.$transaction(async (tx) => {
    const justification = await ecrireJustification(tx, {
      existingId,
      chefId,
      objectif,
      donnees: {
        contenu: contenu || null,
        statut: "SOUMISE",
        soumiseAt: new Date(),
      },
    });

    await DiscussionService.addMessage(tx, {
      justificationId: justification.id,
      auteurId: chefId,
      contenu: contenu || null,
      type: "USER",
      fichierData,
    });

    return justification.id;
  });
}

function lireJustificationExistante(chefId: string, objectifId: string) {
  return prisma.justification.findFirst({
    where: { objectifId, chefId },
    select: { id: true, statut: true },
  });
}

function ecrireJustification(
  client: Prisma.TransactionClient,
  input: {
    existingId: string | undefined;
    chefId: string;
    objectif: ObjectifSoumis;
    donnees: DonneesJustification;
  },
) {
  const { existingId, chefId, objectif, donnees } = input;

  return existingId
    ? client.justification.update({ where: { id: existingId }, data: donnees })
    : client.justification.create({
        data: {
          objectifId: objectif.id,
          chefId,
          etapeId: objectif.etapeId,
          ...donnees,
        },
      });
}
