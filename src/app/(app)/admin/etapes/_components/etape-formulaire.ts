import type { FieldErrors } from "react-hook-form";
import type { AdminEtapeListItem } from "@/types";

import { TypeObjectif } from "@prisma/client";
import { z } from "zod";

import { etapeSchema } from "@/lib/schemas-admin";
export { etapeSchema };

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
  infos: "Vérifiez les champs signalés dans l’onglet « Informations ».",
  objectifs:
    "Vérifiez les codes et descriptions dans l’onglet « Objectifs » et limitez la liste à 100 objectifs.",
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
