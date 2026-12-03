"use server";

import { autoriserSoumission } from "./soumission";

import { revaliderApres } from "@/lib/revalidation";
import { JustificationService } from "@/services/justification.service";
import { avecPieceJointe } from "@/services/piece-jointe.service";

export async function submitRealisation(
  objectifId: string,
  contenu: string,
  file?: File,
) {
  try {
    const demande = await autoriserSoumission(objectifId, contenu);

    if (!demande.success) {
      return demande;
    }

    const { user, saisie } = demande;
    const result = await avecPieceJointe(file, (fichierData) =>
      JustificationService.submitRealisation({
        chefId: user.id,
        chefName: user.name,
        ...saisie,
        fichierData,
      }),
    );

    if (!result.success) {
      return result;
    }

    revaliderApres("justification-soumise");

    return { success: true };
  } catch (error) {
    console.error("Erreur lors de la soumission de la réalisation:", error);

    return {
      success: false,
      error: "Une erreur est survenue lors de la soumission",
    };
  }
}
