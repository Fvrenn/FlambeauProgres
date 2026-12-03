import "server-only";

import type { ServiceResult } from "@/types";
import type { StatutJustification, TypeObjectif } from "@prisma/client";

import {
  LIBELLE_TYPE_OBJECTIF,
  MESSAGE_JUSTIFICATION_INTROUVABLE,
  MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
  STATUTS_EN_ATTENTE,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { DiscussionService } from "@/services/discussion.service";
import { estValideePourChef } from "@/services/dossier.service";
import { supprimerPourEvaluateurs } from "@/services/prevenir.service";

const STATUT_BROUILLON = {
  statut: "BROUILLON",
  soumiseAt: null,
  valideeAt: null,
} as const;

export async function annulerSoumission(input: {
  chefId: string;
  justificationId: string;
}): Promise<ServiceResult> {
  const { chefId, justificationId } = input;
  const justification = await lireJustification(justificationId);

  if (!justification || justification.chefId !== chefId) {
    return { success: false, error: MESSAGE_JUSTIFICATION_INTROUVABLE };
  }

  const refus = await refusDAnnulation(chefId, justification);

  if (refus) {
    return { success: false, error: refus };
  }

  if (STATUTS_EN_ATTENTE.includes(justification.statut)) {
    await retirerSoumissionEnAttente(chefId, justificationId);
  } else {
    await prisma.justification.update({
      where: { id: justificationId },
      data: STATUT_BROUILLON,
    });
  }

  return { success: true };
}

function lireJustification(justificationId: string) {
  return prisma.justification.findUnique({
    where: { id: justificationId },
    include: { objectif: { select: { type: true } } },
  });
}

async function refusDAnnulation(
  chefId: string,
  justification: {
    statut: StatutJustification;
    etapeId: string;
    objectif: { type: TypeObjectif };
  },
): Promise<string | null> {
  const libelle = LIBELLE_TYPE_OBJECTIF[justification.objectif.type];

  if (justification.statut === "VALIDEE") {
    return `Cette ${libelle} a déjà été validée par ton évaluateur`;
  }

  if (
    justification.statut !== "AUTO_VALIDEE" &&
    !STATUTS_EN_ATTENTE.includes(justification.statut)
  ) {
    return `Cette ${libelle} n'est pas envoyée`;
  }

  return (await estValideePourChef(chefId, justification.etapeId))
    ? MESSAGE_RETOUR_EN_ARRIERE_REFUSE
    : null;
}

async function retirerSoumissionEnAttente(
  chefId: string,
  justificationId: string,
): Promise<void> {
  await DiscussionService.ajouterMessageEtChangerStatut({
    message: {
      justificationId,
      auteurId: chefId,
      contenu: "↺ Soumission retirée par le chef",
      type: "SYSTEM",
    },
    miseAJour: STATUT_BROUILLON,
  });

  await supprimerPourEvaluateurs(justificationId, chefId);
}
