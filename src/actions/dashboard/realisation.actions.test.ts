import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/storage.service", () => ({
  StorageService: { uploadFile: vi.fn(), deleteFile: vi.fn() },
}));
vi.mock("@/services/justification.service", () => ({
  JustificationService: { submitRealisation: vi.fn() },
}));

import { session } from "../../../test/session";

import { submitRealisation } from "./realisation.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { JustificationService } from "@/services/justification.service";
import { StorageService } from "@/services/storage.service";

const CHEMIN_STOCKE = "justifications/piece-1.pdf";
const pieceJointe = () =>
  new File(["contenu"], "piece.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  session("CHEF", { id: "c1", name: "Chef" });
  vi.mocked(StorageService.uploadFile).mockResolvedValue({
    fileName: "piece-1.pdf",
    storedPath: CHEMIN_STOCKE,
  });
});

describe("submitRealisation : la pièce jointe stockée", () => {
  it("reste en place quand la réalisation est enregistrée", async () => {
    vi.mocked(JustificationService.submitRealisation).mockResolvedValue({
      success: true,
    });

    expect(await submitRealisation("o1", "texte", pieceJointe())).toEqual({
      success: true,
    });
    expect(StorageService.deleteFile).not.toHaveBeenCalled();
  });

  it("est supprimée quand le service refuse la réalisation", async () => {
    vi.mocked(JustificationService.submitRealisation).mockResolvedValue({
      success: false,
      error: "Refusé",
    });

    expect(await submitRealisation("o1", "texte", pieceJointe())).toEqual({
      success: false,
      error: "Refusé",
    });
    expect(StorageService.deleteFile).toHaveBeenCalledWith(CHEMIN_STOCKE);
  });

  it("est supprimée quand le service lève, et l'erreur reste une réponse d'échec", async () => {
    vi.mocked(JustificationService.submitRealisation).mockRejectedValue(
      new Error("panne de base"),
    );

    expect(await submitRealisation("o1", "texte", pieceJointe())).toEqual({
      success: false,
      error: "Une erreur est survenue lors de la soumission",
    });
    expect(StorageService.deleteFile).toHaveBeenCalledWith(CHEMIN_STOCKE);
  });

  it("reste en place quand c'est la revalidation qui échoue, la réalisation étant enregistrée", async () => {
    vi.mocked(JustificationService.submitRealisation).mockResolvedValue({
      success: true,
    });
    vi.mocked(revalidatePath).mockImplementationOnce(() => {
      throw new Error("revalidation impossible");
    });

    const resultat = await submitRealisation("o1", "texte", pieceJointe());

    expect(resultat.success).toBe(true);

    expect(StorageService.deleteFile).not.toHaveBeenCalled();
  });

  it("n'est jamais stockée quand la session manque ou que les données sont invalides", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(undefined);

    expect(await submitRealisation("o1", "texte", pieceJointe())).toEqual({
      success: false,
      error: "Non authentifié",
    });

    session("CHEF", { id: "c1", name: "Chef" });

    expect(await submitRealisation("", "texte", pieceJointe())).toEqual({
      success: false,
      error: "Données invalides",
    });
    expect(StorageService.uploadFile).not.toHaveBeenCalled();
  });

  it("n'appelle pas le stockage sans fichier", async () => {
    vi.mocked(JustificationService.submitRealisation).mockResolvedValue({
      success: true,
    });

    await submitRealisation("o1", "texte");

    expect(StorageService.uploadFile).not.toHaveBeenCalled();
    expect(StorageService.deleteFile).not.toHaveBeenCalled();
  });
});
