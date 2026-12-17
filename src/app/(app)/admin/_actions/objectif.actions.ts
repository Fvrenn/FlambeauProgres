"use server";

import { z } from "zod";

import { actionAdmin } from "./action-admin";
import { idSchema } from "./schemas";

import { objectifSchema, type ObjectifInput } from "@/lib/schemas-admin";
import { ObjectifService } from "@/services/objectif.service";

const saisieObjectif = z.object({ id: idSchema, data: objectifSchema });

export async function createObjectif(etapeId: string, data: ObjectifInput) {
  return actionAdmin({
    schema: saisieObjectif,
    saisie: { id: etapeId, data },
    ecriture: "objectif-modifie",
    erreur: "Échec de la création de l'objectif",
    executer: async (objectif) => {
      await ObjectifService.create(objectif.id, objectif.data);
    },
  });
}

export async function updateObjectif(id: string, data: ObjectifInput) {
  return actionAdmin({
    schema: saisieObjectif,
    saisie: { id, data },
    ecriture: "objectif-modifie",
    erreur: "Échec de la mise à jour de l'objectif",
    executer: async (objectif) => {
      await ObjectifService.update(objectif.id, objectif.data);
    },
  });
}

export async function deleteObjectif(id: string) {
  return actionAdmin({
    schema: idSchema,
    saisie: id,
    ecriture: "objectif-modifie",
    erreur: "Échec de la suppression de l'objectif",
    executer: (objectifId) => ObjectifService.remove(objectifId),
  });
}
