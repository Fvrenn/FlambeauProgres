"use server";

import { z } from "zod";

import { getUser } from "@/lib/auth-server";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";
import { revaliderApres } from "@/lib/revalidation";
import { JustificationService } from "@/services/justification.service";

const submitCompetenceSchema = z.object({
  objectifId: z.string().min(1),
  contenu: z.string().max(LONGUEUR_MAX_CONTENU),
});

export async function submitCompetence(objectifId: string, contenu: string) {
  try {
    const user = await getUser();

    if (!user) {
      return { success: false, error: "Non authentifié" };
    }

    const parsed = submitCompetenceSchema.safeParse({ objectifId, contenu });

    if (!parsed.success) {
      return { success: false, error: "Données invalides" };
    }

    const result = await JustificationService.submitCompetence({
      chefId: user.id,
      chefName: user.name,
      objectifId: parsed.data.objectifId,
      contenu: parsed.data.contenu,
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
