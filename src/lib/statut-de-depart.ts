import type { StatutJustification, TypeObjectif } from "@prisma/client";

import {
  LIBELLE_TYPE_OBJECTIF,
  STATUTS_EN_ATTENTE,
  estJustificationValidee,
} from "@/lib/justification";

export function messageDejaValidee(type: TypeObjectif): string {
  return `Cette ${LIBELLE_TYPE_OBJECTIF[type]} est déjà validée`;
}

export function messageNonSoumise(type: TypeObjectif): string {
  return `Cette ${LIBELLE_TYPE_OBJECTIF[type]} n'est pas soumise`;
}

function estEnAttente(statut: StatutJustification | null) {
  return statut !== null && STATUTS_EN_ATTENTE.includes(statut);
}

export function retraitPossible(
  statut: StatutJustification | null,
  etapeValidee: boolean,
) {
  if (etapeValidee) return null;
  if (statut === "AUTO_VALIDEE") return "auto-validation";

  return estEnAttente(statut) ? "soumission" : null;
}

export function refusDeStatutDeDepart(
  statut: StatutJustification,
  type: TypeObjectif,
): string | null {
  if (estEnAttente(statut)) {
    return null;
  }

  return estJustificationValidee(statut)
    ? messageDejaValidee(type)
    : messageNonSoumise(type);
}
