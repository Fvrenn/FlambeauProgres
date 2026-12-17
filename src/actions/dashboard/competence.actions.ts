"use server";

import { soumettreJustification } from "./soumission";

import { JustificationService } from "@/services/justification.service";

export async function submitCompetence(objectifId: string, contenu: string) {
  return soumettreJustification(
    objectifId,
    contenu,
    JustificationService.submitCompetence,
  );
}
