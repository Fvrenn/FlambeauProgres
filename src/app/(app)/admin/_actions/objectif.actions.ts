"use server";

import { z } from "zod";

import { idSchema, objectifInputSchema } from "./schemas";

import { authorizeRole } from "@/lib/auth-guards";
import { revaliderApres } from "@/lib/revalidation";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { ObjectifService } from "@/services/objectif.service";

export async function createObjectif(
  etapeId: string,
  data: z.input<typeof objectifInputSchema>,
) {
  if (!(await authorizeRole(...ROLES_GESTION_ADMIN))) {
    return { success: false, error: "Non autorisé" };
  }

  const parsedId = idSchema.safeParse(etapeId);
  const parsed = objectifInputSchema.safeParse(data);

  if (!parsedId.success || !parsed.success) {
    return { success: false, error: "Données invalides" };
  }

  try {
    await ObjectifService.create(parsedId.data, parsed.data);

    revaliderApres("objectif-modifie");

    return { success: true };
  } catch (error) {
    console.error("Error creating objectif:", error);

    return { success: false, error: "Échec de la création de l'objectif" };
  }
}

export async function updateObjectif(
  objectifId: string,
  data: z.input<typeof objectifInputSchema>,
) {
  if (!(await authorizeRole(...ROLES_GESTION_ADMIN))) {
    return { success: false, error: "Non autorisé" };
  }

  const parsedId = idSchema.safeParse(objectifId);
  const parsed = objectifInputSchema.safeParse(data);

  if (!parsedId.success || !parsed.success) {
    return { success: false, error: "Données invalides" };
  }

  try {
    await ObjectifService.update(parsedId.data, parsed.data);

    revaliderApres("objectif-modifie");

    return { success: true };
  } catch (error) {
    console.error("Error updating objectif:", error);

    return { success: false, error: "Échec de la mise à jour de l'objectif" };
  }
}

export async function deleteObjectif(objectifId: string) {
  if (!(await authorizeRole(...ROLES_GESTION_ADMIN))) {
    return { success: false, error: "Non autorisé" };
  }

  const parsed = idSchema.safeParse(objectifId);

  if (!parsed.success) {
    return { success: false, error: "Données invalides" };
  }

  try {
    const result = await ObjectifService.remove(parsed.data);

    if (result.success) {
      revaliderApres("objectif-modifie");
    }

    return result;
  } catch (error) {
    console.error("Error deleting objectif:", error);

    return { success: false, error: "Échec de la suppression de l'objectif" };
  }
}
