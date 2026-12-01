import type { TypeEtape } from "@prisma/client";

import { lienDiscussion, lienDossier } from "@/lib/espaces-suivi";
import { origineApplication } from "@/lib/public-url";
import { estEtape3 } from "@/lib/roles";

export function chefThreadUrl(justificationId: string): string {
  const params = new URLSearchParams({ justification: justificationId });

  return `${origineApplication()}/?${params.toString()}`;
}

export function accueilChefUrl(): string {
  return `${origineApplication()}/`;
}

export function evaluateurThreadUrl(
  etape: { id: string; type: TypeEtape },
  justificationId: string,
): string {
  const espace = estEtape3(etape.type) ? "commission" : "referent";

  return `${origineApplication()}${lienDiscussion(espace, etape.id, justificationId)}`;
}

export function dossierAValiderUrl(chefId: string, etapeId: string): string {
  return `${origineApplication()}${lienDossier("coordination", chefId, etapeId)}`;
}
