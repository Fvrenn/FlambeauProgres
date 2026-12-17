import "server-only";

import type { ServiceResult } from "@/types";
import type { StatutJustification } from "@prisma/client";

import {
  LIBELLE_TYPE_OBJECTIF,
  MESSAGE_JUSTIFICATION_INTROUVABLE,
  MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
} from "@/lib/justification";
import { retraitPossible } from "@/lib/statut-de-depart";
import { prisma } from "@/lib/prisma";
import {
  CONFLIT_JUSTIFICATION,
  DiscussionService,
} from "@/services/discussion.service";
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

  const { statut, etapeId, objectif } = justification;
  const libelle = LIBELLE_TYPE_OBJECTIF[objectif.type];

  if (statut === "VALIDEE") {
    return {
      success: false,
      error: `Cette ${libelle} a déjà été validée par ton évaluateur`,
    };
  }

  const etapeValidee = await estValideePourChef(chefId, etapeId);
  const retrait = retraitPossible(statut, etapeValidee);

  if (!retrait) {
    return {
      success: false,
      error:
        statut === "BROUILLON"
          ? `Cette ${libelle} n'est pas envoyée`
          : MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
    };
  }
  if (retrait === "soumission") {
    return retirerSoumissionEnAttente(chefId, justificationId, statut);
  }

  const { count } = await prisma.justification.updateMany({
    where: { id: justificationId, statut },
    data: STATUT_BROUILLON,
  });

  return count ? { success: true } : CONFLIT_JUSTIFICATION;
}

function lireJustification(justificationId: string) {
  return prisma.justification.findUnique({
    where: { id: justificationId },
    include: { objectif: { select: { type: true } } },
  });
}

async function retirerSoumissionEnAttente(
  chefId: string,
  justificationId: string,
  statutLu: StatutJustification,
): Promise<ServiceResult> {
  const resultat = await DiscussionService.ajouterMessageEtChangerStatut({
    statutLu,
    message: {
      justificationId,
      auteurId: chefId,
      contenu: "↺ Soumission retirée par le chef",
      type: "SYSTEM",
    },
    miseAJour: STATUT_BROUILLON,
  });

  if (!resultat.success) return resultat;

  await supprimerPourEvaluateurs(justificationId, chefId);

  return { success: true };
}
