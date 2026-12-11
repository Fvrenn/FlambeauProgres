import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/storage.service", () => ({
  StorageService: { uploadFile: vi.fn(), deleteFile: vi.fn() },
}));
vi.mock("@/services/discussion.service", () => ({
  DiscussionService: { postMessage: vi.fn() },
}));
vi.mock("@/services/fil-discussion.service", () => ({ getFil: vi.fn() }));
vi.mock("@/services/validation-justification.service", () => ({
  validerJustification: vi.fn(),
  annulerValidation: vi.fn(),
}));

import {
  annulerValidationRealisation,
  getThread,
  postMessage,
  validerRealisation,
} from "./discussion.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { type Ecriture, revaliderApres } from "@/lib/revalidation";
import { DiscussionService } from "@/services/discussion.service";
import { getFil } from "@/services/fil-discussion.service";
import { StorageService } from "@/services/storage.service";
import {
  annulerValidation,
  validerJustification,
} from "@/services/validation-justification.service";

const CHEMIN_STOCKE = "justifications/piece.pdf";
const pieceJointe = () =>
  new File(["contenu"], "piece.pdf", { type: "application/pdf" });

const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };

function session(role: "REFERENT" | "CHEF") {
  vi.mocked(ouvrirSession).mockResolvedValue({
    id: "u1",
    name: "Alex",
    email: "alex@exemple.fr",
    role,
  } as never);
}

function ecransRevalides() {
  return vi
    .mocked(revalidatePath)
    .mock.calls.map(([chemin, type]) => (type ? `${chemin} (${type})` : chemin))
    .sort();
}

function ecransDe(ecriture: Ecriture) {
  vi.mocked(revalidatePath).mockClear();
  revaliderApres(ecriture);

  const ecrans = ecransRevalides();

  vi.mocked(revalidatePath).mockClear();

  return ecrans;
}

describe("discussion.actions : les écrans revalidés après une écriture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session("REFERENT");
    vi.mocked(StorageService.uploadFile).mockResolvedValue({
      fileName: "piece.pdf",
      storedPath: CHEMIN_STOCKE,
    });
  });

  it("ADR-0007 ligne 3 ou 4 : un message envoyé revalide les écrans d'une justification", async () => {
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: true,
      data: {} as never,
    });

    await postMessage("j1", "Bonjour");

    const revalides = ecransRevalides();

    expect(revalides).toEqual(ecransDe("message-envoye"));
    expect(revalides.length).toBeGreaterThan(0);
  });

  it("passe l'auteur de la session au service comme acteur", async () => {
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: true,
      data: {} as never,
    });

    await postMessage("j1", "Bonjour");

    expect(DiscussionService.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        acteur: expect.objectContaining({ id: "u1", role: "REFERENT" }),
        authorName: "Alex",
        justificationId: "j1",
      }),
    );
  });

  it("ADR-0007 ligne 3 ou 4 : un message refusé ne revalide rien", async () => {
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: false,
      error: "Accès refusé",
    });

    await postMessage("j1", "Bonjour");

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("une revalidation qui échoue ne supprime pas la pièce jointe d'un message enregistré", async () => {
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: true,
      data: {} as never,
    });
    vi.mocked(revalidatePath).mockImplementationOnce(() => {
      throw new Error("revalidation impossible");
    });

    await postMessage("j1", "Bonjour", pieceJointe());

    expect(StorageService.deleteFile).not.toHaveBeenCalled();
  });

  it("un message refusé par le service supprime la pièce jointe qui venait d'être stockée", async () => {
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: false,
      error: "Accès refusé",
    });

    await postMessage("j1", "Bonjour", pieceJointe());

    expect(StorageService.deleteFile).toHaveBeenCalledWith(CHEMIN_STOCKE);
  });

  it("un service qui lève supprime la pièce jointe qui venait d'être stockée", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(DiscussionService.postMessage).mockRejectedValue(
      new Error("panne de base"),
    );

    expect(await postMessage("j1", "Bonjour", pieceJointe())).toEqual({
      success: false,
      error: "Erreur serveur",
    });
    expect(StorageService.deleteFile).toHaveBeenCalledWith(CHEMIN_STOCKE);
  });
});

describe("getThread", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session("CHEF");
  });

  it("passe l'auteur de la session au service comme acteur", async () => {
    vi.mocked(getFil).mockResolvedValue({ success: false, error: "Refusé" });

    await getThread("j1");

    expect(getFil).toHaveBeenCalledWith(
      expect.objectContaining({ id: "u1", role: "CHEF" }),
      "j1",
    );
  });

  it("refuse une session absente ou un identifiant vide sans appeler le service", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await getThread("j1")).toEqual({
      success: false,
      error: "Non authentifié",
    });

    session("CHEF");

    expect(await getThread("")).toEqual(REFUS_DE_DONNEES);
    expect(getFil).not.toHaveBeenCalled();
  });
});

describe.each([
  ["validerRealisation", validerRealisation, validerJustification],
  [
    "annulerValidationRealisation",
    annulerValidationRealisation,
    annulerValidation,
  ],
] as const)("%s", (_nom, action, serviceDeLAction) => {
  beforeEach(() => {
    vi.clearAllMocks();
    session("REFERENT");
  });

  it("ADR-0007 ligne 5 : revalide les écrans d'une justification et /progression", async () => {
    vi.mocked(serviceDeLAction).mockResolvedValue({
      success: true,
      data: {} as never,
    });

    await action("j1");

    const revalides = ecransRevalides();

    expect(revalides).toEqual(ecransDe("objectif-valide"));
    expect(revalides.length).toBeGreaterThan(0);
  });

  it("ADR-0007 ligne 5 : un refus du service ne revalide rien", async () => {
    vi.mocked(serviceDeLAction).mockResolvedValue({
      success: false,
      error: "Refusé",
    });

    await action("j1");

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("passe l'auteur de la session au service comme acteur", async () => {
    vi.mocked(serviceDeLAction).mockResolvedValue({
      success: true,
      data: {} as never,
    });

    await action("j1");

    expect(serviceDeLAction).toHaveBeenCalledWith(
      expect.objectContaining({
        acteur: expect.objectContaining({ id: "u1", role: "REFERENT" }),
        justificationId: "j1",
      }),
    );
  });

  it("refuse un chef : ni service, ni revalidation", async () => {
    session("CHEF");

    expect(await action("j1")).toEqual(REFUS_DE_ROLE);
    expect(serviceDeLAction).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuse un identifiant vide : ni service, ni revalidation", async () => {
    expect(await action("")).toEqual(REFUS_DE_DONNEES);
    expect(serviceDeLAction).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
