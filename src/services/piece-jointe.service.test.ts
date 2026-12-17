import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/storage.service", () => ({
  StorageService: { uploadFile: vi.fn(), deleteFile: vi.fn() },
}));

import {
  avecPieceJointe,
  stockerPieceJointe,
} from "@/services/piece-jointe.service";
import { StorageService } from "@/services/storage.service";

const storage = vi.mocked(StorageService, true);
const CHEMIN_STOCKE = "justifications/abc.png";
const photo = () => new File(["x"], "photo.png", { type: "image/png" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  storage.uploadFile.mockResolvedValue({
    fileName: "abc.png",
    storedPath: CHEMIN_STOCKE,
  });
});

describe("stockerPieceJointe", () => {
  it("ne stocke rien sans fichier", async () => {
    const result = await stockerPieceJointe(undefined);

    expect(result).toEqual({ success: true, data: null });
    expect(storage.uploadFile).not.toHaveBeenCalled();
  });

  it("décrit le fichier stocké pour l'enregistrer en base", async () => {
    const result = await stockerPieceJointe(photo());

    expect(result).toEqual({
      success: true,
      data: {
        nomOriginal: "photo.png",
        nomStockage: "abc.png",
        cheminFichier: CHEMIN_STOCKE,
        type: "IMAGE",
        mimeType: "image/png",
        taille: 1,
      },
    });
  });

  it("renvoie le message du refus quand le fichier n'est pas accepté", async () => {
    storage.uploadFile.mockRejectedValue(new Error("Fichier trop volumineux"));
    const file = new File(["x"], "doc.pdf", { type: "application/pdf" });

    const result = await stockerPieceJointe(file);

    expect(result).toEqual({
      success: false,
      error: "Fichier trop volumineux",
    });
  });
});

describe("avecPieceJointe", () => {
  it("passe la pièce décrite à l'écriture et la garde quand l'écriture réussit", async () => {
    const ecrire = vi.fn().mockResolvedValue({ success: true, data: "ok" });

    const result = await avecPieceJointe(photo(), ecrire);

    expect(result).toEqual({ success: true, data: "ok" });
    expect(ecrire).toHaveBeenCalledWith(
      expect.objectContaining({ cheminFichier: CHEMIN_STOCKE }),
    );
    expect(storage.deleteFile).not.toHaveBeenCalled();
  });

  it("supprime la pièce stockée quand l'écriture est refusée, et renvoie ce refus", async () => {
    const refus = { success: false, error: "Accès refusé" };

    const result = await avecPieceJointe(
      photo(),
      vi.fn().mockResolvedValue(refus),
    );

    expect(result).toEqual(refus);
    expect(storage.deleteFile).toHaveBeenCalledWith(CHEMIN_STOCKE);
  });

  it("supprime la pièce stockée quand l'écriture lève, puis laisse l'erreur remonter", async () => {
    const panne = new Error("panne de base");

    await expect(
      avecPieceJointe(photo(), vi.fn().mockRejectedValue(panne)),
    ).rejects.toBe(panne);
    expect(storage.deleteFile).toHaveBeenCalledWith(CHEMIN_STOCKE);
  });

  it("n'écrit rien et ne supprime rien quand le fichier est refusé au stockage", async () => {
    storage.uploadFile.mockRejectedValue(new Error("Type non autorisé"));
    const ecrire = vi.fn();

    const result = await avecPieceJointe(photo(), ecrire);

    expect(result).toEqual({ success: false, error: "Type non autorisé" });
    expect(ecrire).not.toHaveBeenCalled();
    expect(storage.deleteFile).not.toHaveBeenCalled();
  });

  it("écrit avec une pièce nulle, sans rien stocker ni supprimer, quand il n'y a pas de fichier", async () => {
    const ecrire = vi.fn().mockResolvedValue({ success: false, error: "Non" });

    await avecPieceJointe(undefined, ecrire);

    expect(ecrire).toHaveBeenCalledWith(null);
    expect(storage.uploadFile).not.toHaveBeenCalled();
    expect(storage.deleteFile).not.toHaveBeenCalled();
  });
});
