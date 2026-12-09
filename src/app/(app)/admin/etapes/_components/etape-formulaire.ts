import type { FieldErrors } from "react-hook-form";
import type { AdminEtapeListItem } from "@/types";

import { TypeObjectif } from "@prisma/client";
import { z } from "zod";

export const etapeSchema = z.object({
  number: z.string().min(1, "Le numéro est requis"),
  name: z.string().min(1, "Le nom est requis"),
  description: z.string().min(1, "La description est requise"),
  ordre: z.number().min(1, "L'ordre doit être positif"),
  wpValue: z.string(),
  objectifs: z.array(
    z.object({
      code: z.string().min(1, "Code requis"),
      description: z.string().min(1, "Description requise"),
      type: z.nativeEnum(TypeObjectif),
      fichiersRequis: z.boolean(),
      texteRequis: z.boolean(),
    }),
  ),
});

export type EtapeFormData = z.infer<typeof etapeSchema>;

export type Onglet = "infos" | "objectifs";

const CHAMPS_INFOS = [
  "number",
  "name",
  "description",
  "ordre",
  "wpValue",
] as const;

export const MESSAGE_ONGLET: Record<Onglet, string> = {
  infos: "Des champs obligatoires sont vides dans l’onglet « Informations ».",
  objectifs:
    "Chaque objectif doit avoir un code et une description : complétez-les dans l’onglet « Objectifs », ou supprimez ceux qui ne servent pas.",
};

export const OBJECTIF_VIDE: EtapeFormData["objectifs"][number] = {
  code: "",
  description: "",
  type: TypeObjectif.COMPETENCE,
  fichiersRequis: false,
  texteRequis: true,
};

export const VALEURS_NOUVELLE_ETAPE: EtapeFormData = {
  number: "",
  name: "",
  description: "",
  ordre: 1,
  wpValue: "",
  objectifs: [{ ...OBJECTIF_VIDE }],
};

export function valeursDe(etape: AdminEtapeListItem): EtapeFormData {
  return {
    number: etape.number,
    name: etape.name,
    description: etape.description,
    ordre: etape.ordre,
    wpValue: etape.wpValue ?? "",
    objectifs: [],
  };
}

export function infosEnErreur(erreurs: FieldErrors<EtapeFormData>): boolean {
  return CHAMPS_INFOS.some((champ) => erreurs[champ]);
}

export function ongletEnErreur(erreurs: FieldErrors<EtapeFormData>): Onglet {
  return infosEnErreur(erreurs) ? "infos" : "objectifs";
}
