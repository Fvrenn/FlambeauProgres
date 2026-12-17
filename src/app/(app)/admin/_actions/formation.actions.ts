"use server";

import { z } from "zod";

import { actionAdmin } from "./action-admin";
import { idSchema } from "./schemas";

import { formationSchema, type FormationInput } from "@/lib/schemas-admin";
import { FormationService } from "@/services/formation.service";

export async function createFormation(data: FormationInput) {
  return actionAdmin({
    schema: formationSchema,
    saisie: data,
    ecriture: "formation-modifiee",
    erreur: "Échec de la création de la carte",
    executer: async (formation) => {
      await FormationService.create(formation);
    },
  });
}

export async function updateFormation(id: string, data: FormationInput) {
  return actionAdmin({
    schema: z.object({ id: idSchema, data: formationSchema }),
    saisie: { id, data },
    ecriture: "formation-modifiee",
    erreur: "Échec de la mise à jour de la carte",
    executer: async (formation) => {
      await FormationService.update(formation.id, formation.data);
    },
  });
}

export async function deleteFormation(id: string) {
  return actionAdmin({
    schema: idSchema,
    saisie: id,
    ecriture: "formation-modifiee",
    erreur: "Échec de la suppression de la carte",
    executer: async (formationId) => {
      await FormationService.remove(formationId);
    },
  });
}
