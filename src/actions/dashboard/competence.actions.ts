"use server";

import { autoriserSoumission } from "./soumission";

import { revaliderApres } from "@/lib/revalidation";
import { JustificationService } from "@/services/justification.service";

export async function submitCompetence(objectifId: string, contenu: string) {
  try {
    const demande = await autoriserSoumission(objectifId, contenu);

    if (!demande.success) {
      return demande;
    }

    const { user, saisie } = demande;
    const result = await JustificationService.submitCompetence({
      chefId: user.id,
      chefName: user.name,
      ...saisie,
    });

    if (!result.success) {
      return result;
    }

    revaliderApres("justification-soumise");

    return { success: true };
  } catch (error) {
    console.error("Erreur lors de la soumission de la compétence:", error);

    return {
      success: false,
      error: "Une erreur est survenue lors de la soumission",
    };
  }
}
