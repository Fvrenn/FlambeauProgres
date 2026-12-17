import type { TypeEtape } from "@prisma/client";

import { lienDiscussion, lienDossier } from "@/lib/espaces-suivi";
import { origineApplication } from "@/lib/public-url";
import { estEtape3 } from "@/lib/roles";

export function chefThreadUrl(justificationId: string): string {
  const params = new URLSearchParams({ justification: justificationId });

  return `${origineApplication()}/?${params.toString()}`;
}

export function etapeChefUrl(etapeId: string): string {
  const params = new URLSearchParams({ etape: etapeId });

  return `${origineApplication()}/?${params.toString()}`;
}

export function cheminEvaluateurThread(
  etape: { id: string; type: TypeEtape },
  justificationId: string,
): string {
  const espace = estEtape3(etape.type) ? "commission" : "referent";

  return lienDiscussion(espace, etape.id, justificationId);
}

export function evaluateurThreadUrl(
  etape: { id: string; type: TypeEtape },
  justificationId: string,
): string {
  return `${origineApplication()}${cheminEvaluateurThread(etape, justificationId)}`;
}

export function cheminDossierAValider(chefId: string, etapeId: string): string {
  return lienDossier("coordination", chefId, etapeId);
}

export function dossierAValiderUrl(chefId: string, etapeId: string): string {
  return `${origineApplication()}${cheminDossierAValider(chefId, etapeId)}`;
}
