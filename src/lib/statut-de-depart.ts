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

export function refusDeStatutDeDepart(
  statut: StatutJustification,
  type: TypeObjectif,
): string | null {
  if (STATUTS_EN_ATTENTE.includes(statut)) {
    return null;
  }

  return estJustificationValidee(statut)
    ? messageDejaValidee(type)
    : messageNonSoumise(type);
}
