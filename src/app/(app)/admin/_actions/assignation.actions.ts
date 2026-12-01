"use server";

import { z } from "zod";

import { idSchema } from "./schemas";

import { authorizeRole } from "@/lib/auth-guards";
import { revaliderApres } from "@/lib/revalidation";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { AssignationService } from "@/services/assignation.service";

const assignationSchema = z.object({
  referentId: idSchema,
  etapeId: idSchema,
});

export async function assignReferentToEtape(
  referentId: string,
  etapeId: string,
) {
  const demande = await autoriserDemande(referentId, etapeId);

  if (!demande.success) {
    return demande;
  }

  try {
    const result = await AssignationService.assign(
      demande.user,
      demande.referentId,
      demande.etapeId,
    );

    if (result.success) {
      revaliderApres("assignation-modifiee");
    }

    return result;
  } catch (error) {
    console.error("Error assigning referent:", error);

    return { success: false, error: "Échec de l'assignation du référent" };
  }
}

export async function removeReferentFromEtape(
  referentId: string,
  etapeId: string,
) {
  const demande = await autoriserDemande(referentId, etapeId);

  if (!demande.success) {
    return demande;
  }

  try {
    const result = await AssignationService.remove(
      demande.user,
      demande.referentId,
      demande.etapeId,
    );

    if (result.success) {
      revaliderApres("assignation-modifiee");
    }

    return result;
  } catch (error) {
    console.error("Error removing referent:", error);

    return { success: false, error: "Échec du retrait du référent" };
  }
}

async function autoriserDemande(referentId: string, etapeId: string) {
  const user = await authorizeRole(...ROLES_GESTION_ADMIN);

  if (!user) {
    return { success: false as const, error: "Non autorisé" };
  }

  const parsed = assignationSchema.safeParse({ referentId, etapeId });

  if (!parsed.success) {
    return { success: false as const, error: "Données invalides" };
  }

  return { success: true as const, user, ...parsed.data };
}
