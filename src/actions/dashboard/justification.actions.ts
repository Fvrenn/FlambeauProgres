"use server";

import { z } from "zod";

import { ouvrirSession } from "@/lib/auth-server";
import { revaliderApres } from "@/lib/revalidation";
import { annulerSoumission } from "@/services/annulation-justification.service";

const justificationIdSchema = z.string().min(1);

export async function annulerJustification(justificationId: string) {
  try {
    const user = await ouvrirSession();

    if (!user) {
      return { success: false, error: "Non authentifié" };
    }

    const parsed = justificationIdSchema.safeParse(justificationId);

    if (!parsed.success) {
      return { success: false, error: "Données invalides" };
    }

    const result = await annulerSoumission({
      chefId: user.id,
      justificationId: parsed.data,
    });

    if (!result.success) {
      return result;
    }

    revaliderApres("justification-annulee");

    return { success: true };
  } catch (error) {
    console.error("Erreur lors de l'annulation:", error);

    return { success: false, error: "Une erreur est survenue" };
  }
}
