import { z } from "zod";

import { ouvrirSession } from "@/lib/auth-server";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";

const soumissionSchema = z.object({
  objectifId: z.string().min(1),
  contenu: z.string().max(LONGUEUR_MAX_CONTENU),
});

export async function autoriserSoumission(objectifId: string, contenu: string) {
  const user = await ouvrirSession();

  if (!user) {
    return { success: false as const, error: "Non authentifié" };
  }

  const parsed = soumissionSchema.safeParse({ objectifId, contenu });

  if (!parsed.success) {
    return { success: false as const, error: "Données invalides" };
  }

  return { success: true as const, user, saisie: parsed.data };
}
