import "server-only";
import type { z } from "zod";
import type { Acteur, ServiceResult } from "@/types";

import { authorizeRole } from "@/lib/auth-guards";
import { revaliderApres, type Ecriture } from "@/lib/revalidation";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";

type ActionAdmin<T> = {
  schema: z.ZodType<T>;
  saisie: unknown;
  ecriture: Ecriture;
  erreur: string;
  executer: (data: T, acteur: Acteur) => Promise<void | ServiceResult>;
};

export async function actionAdmin<T>(
  action: ActionAdmin<T>,
): Promise<ServiceResult> {
  const acteur = await authorizeRole(...ROLES_GESTION_ADMIN);

  if (!acteur) return { success: false, error: "Non autorisé" };

  const parsed = action.schema.safeParse(action.saisie);

  if (!parsed.success) return { success: false, error: "Données invalides" };

  try {
    const resultat = await action.executer(parsed.data, acteur);

    if (resultat && !resultat.success) return resultat;

    revaliderApres(action.ecriture);

    return { success: true };
  } catch (error) {
    console.error(action.erreur, error);

    return { success: false, error: action.erreur };
  }
}
