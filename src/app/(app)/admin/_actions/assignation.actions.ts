"use server";

import { z } from "zod";

import { actionAdmin } from "./action-admin";
import { idSchema } from "./schemas";

import { AssignationService } from "@/services/assignation.service";

const assignationSchema = z.object({ referentId: idSchema, etapeId: idSchema });

export async function assignReferentToEtape(
  referentId: string,
  etapeId: string,
) {
  return actionAdmin({
    schema: assignationSchema,
    saisie: { referentId, etapeId },
    ecriture: "assignation-modifiee",
    erreur: "Échec de l'assignation du référent",
    executer: (data, acteur) =>
      AssignationService.assign(acteur, data.referentId, data.etapeId),
  });
}

export async function removeReferentFromEtape(
  referentId: string,
  etapeId: string,
) {
  return actionAdmin({
    schema: assignationSchema,
    saisie: { referentId, etapeId },
    ecriture: "assignation-modifiee",
    erreur: "Échec du retrait du référent",
    executer: (data, acteur) =>
      AssignationService.remove(acteur, data.referentId, data.etapeId),
  });
}
