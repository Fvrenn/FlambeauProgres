"use server";

import { z } from "zod";

import { actionAdmin } from "./action-admin";
import { iconeEtapeSchema, idSchema } from "./schemas";

import { etapeSchema } from "@/lib/schemas-admin";
import { EtapeAdminService } from "@/services/etape-admin.service";
import { EtapeIconeService } from "@/services/etape-icone.service";

const creation = etapeSchema.extend({
  wpValue: etapeSchema.shape.wpValue
    .nullish()
    .transform((valeur) => valeur?.trim() || null),
});
const modification = creation.omit({ objectifs: true });
const ecusson = z.object({
  etapeId: idSchema,
  couleur: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable(),
  icone: iconeEtapeSchema,
});

export async function createEtape(
  data: z.input<typeof creation>,
  icone?: File,
) {
  return actionAdmin({
    schema: z.object({ data: creation, icone: iconeEtapeSchema }),
    saisie: { data, icone },
    ecriture: "etape-modifiee",
    erreur: "Échec de la création de l'étape",
    executer: async (saisie) => {
      const { objectifs, ...infos } = saisie.data;
      const etape = await EtapeAdminService.create(infos, objectifs);

      if (saisie.icone) await EtapeIconeService.replace(etape.id, saisie.icone);
    },
  });
}

export async function updateEtape(
  id: string,
  data: z.input<typeof modification>,
  icone?: File,
) {
  return actionAdmin({
    schema: z.object({
      id: idSchema,
      data: modification,
      icone: iconeEtapeSchema,
    }),
    saisie: { id, data, icone },
    ecriture: "etape-modifiee",
    erreur: "Échec de la mise à jour de l'étape",
    executer: async (saisie) => {
      await EtapeAdminService.update(saisie.id, saisie.data);
      if (saisie.icone)
        await EtapeIconeService.replace(saisie.id, saisie.icone);
    },
  });
}

export async function updateEtapeEcusson(
  etapeId: string,
  couleur: string | null,
  icone?: File,
) {
  return actionAdmin({
    schema: ecusson,
    saisie: { etapeId, couleur, icone },
    ecriture: "etape-modifiee",
    erreur: "Échec de la mise à jour de l'écusson",
    executer: async (saisie) => {
      await EtapeAdminService.updateCouleur(saisie.etapeId, saisie.couleur);
      if (saisie.icone)
        await EtapeIconeService.replace(saisie.etapeId, saisie.icone);
    },
  });
}
