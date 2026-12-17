import "server-only";

import type { ServiceResult } from "@/types";

import { REGLES_JUSTIFICATION } from "@/lib/fichiers";
import { StorageService } from "@/services/storage.service";

export type FichierData = {
  nomOriginal: string;
  nomStockage: string;
  cheminFichier: string;
  type: "IMAGE" | "DOCUMENT";
  mimeType: string;
  taille: number;
};

export async function stockerPieceJointe(
  file: File | undefined,
): Promise<ServiceResult<FichierData | null>> {
  if (!file) {
    return { success: true, data: null };
  }

  try {
    const stocke = await StorageService.uploadFile(
      file,
      "justifications",
      REGLES_JUSTIFICATION,
    );

    return { success: true, data: decrireFichier(file, stocke) };
  } catch (error) {
    console.error("Erreur d'upload:", error);

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors du téléchargement du fichier",
    };
  }
}

export async function avecPieceJointe<T>(
  file: File | undefined,
  ecrire: (fichierData: FichierData | null) => Promise<ServiceResult<T>>,
): Promise<ServiceResult<T>> {
  const pieceJointe = await stockerPieceJointe(file);

  if (!pieceJointe.success) {
    return pieceJointe;
  }

  const fichierData = pieceJointe.data;

  try {
    const resultat = await ecrire(fichierData);

    if (!resultat.success) {
      await supprimerPieceJointe(fichierData);
    }

    return resultat;
  } catch (erreur) {
    await supprimerPieceJointe(fichierData);

    throw erreur;
  }
}

async function supprimerPieceJointe(
  fichierData: FichierData | null,
): Promise<void> {
  if (fichierData) {
    await StorageService.deleteFile(fichierData.cheminFichier);
  }
}

function decrireFichier(
  file: File,
  stocke: { fileName: string; storedPath: string },
): FichierData {
  return {
    nomOriginal: file.name,
    nomStockage: stocke.fileName,
    cheminFichier: stocke.storedPath,
    type: file.type.startsWith("image/") ? "IMAGE" : "DOCUMENT",
    mimeType: file.type || "application/octet-stream",
    taille: file.size,
  };
}
