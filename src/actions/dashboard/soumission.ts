import type { ServiceResult } from "@/types";

import { z } from "zod";

import { revaliderApres } from "@/lib/revalidation";
import { ouvrirSession } from "@/lib/auth-server";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";

const soumissionSchema = z.object({
  objectifId: z.string().min(1),
  contenu: z.string().max(LONGUEUR_MAX_CONTENU),
});

type Soumission = z.infer<typeof soumissionSchema> & {
  chefId: string;
  chefName: string;
};

export async function soumettreJustification(
  objectifId: string,
  contenu: string,
  enregistrer: (soumission: Soumission) => Promise<ServiceResult>,
): Promise<ServiceResult> {
  try {
    const user = await ouvrirSession();

    if (!user) return { success: false, error: "Non authentifié" };

    const saisie = soumissionSchema.safeParse({ objectifId, contenu });

    if (!saisie.success) return { success: false, error: "Données invalides" };

    const resultat = await enregistrer({
      chefId: user.id,
      chefName: user.name,
      ...saisie.data,
    });

    if (resultat.success) revaliderApres("justification-soumise");

    return resultat;
  } catch (error) {
    console.error("Erreur lors de la soumission", error);

    return {
      success: false,
      error: "Une erreur est survenue lors de la soumission",
    };
  }
}
