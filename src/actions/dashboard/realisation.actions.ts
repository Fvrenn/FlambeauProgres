"use server";

import { soumettreJustification } from "./soumission";

import { JustificationService } from "@/services/justification.service";
import { avecPieceJointe } from "@/services/piece-jointe.service";

export async function submitRealisation(
  objectifId: string,
  contenu: string,
  file?: File,
) {
  return soumettreJustification(objectifId, contenu, (soumission) =>
    avecPieceJointe(file, (fichierData) =>
      JustificationService.submitRealisation({ ...soumission, fichierData }),
    ),
  );
}
