import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ getUser: vi.fn() }));
vi.mock("@/services/storage.service", () => ({
  StorageService: { deleteFile: vi.fn() },
}));
vi.mock("@/services/discussion.service", () => ({
  DiscussionService: {
    stockerPieceJointe: vi.fn(),
    postMessage: vi.fn(),
    validateRealisation: vi.fn(),
    annulerValidation: vi.fn(),
  },
}));

import {
  annulerValidationRealisation,
  postMessage,
  validateRealisation,
} from "./discussion.actions";

import { getUser } from "@/lib/auth-server";
import { type Ecriture, revaliderApres } from "@/lib/revalidation";
import { DiscussionService } from "@/services/discussion.service";
import { StorageService } from "@/services/storage.service";

const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };

function session(role: "REFERENT" | "CHEF") {
  vi.mocked(getUser).mockResolvedValue({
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
    vi.mocked(DiscussionService.stockerPieceJointe).mockResolvedValue({
      success: true,
      data: null,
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

  it("ADR-0007 ligne 3 ou 4 : un message refusé ne revalide rien", async () => {
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: false,
      error: "Accès refusé",
    });

    await postMessage("j1", "Bonjour");

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("une revalidation qui échoue ne supprime pas la pièce jointe d'un message enregistré", async () => {
    vi.mocked(DiscussionService.stockerPieceJointe).mockResolvedValue({
      success: true,
      data: { cheminFichier: "j1/piece.pdf" } as never,
    });
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: true,
      data: {} as never,
    });
    vi.mocked(revalidatePath).mockImplementationOnce(() => {
      throw new Error("revalidation impossible");
    });

    await postMessage("j1", "Bonjour");

    expect(StorageService.deleteFile).not.toHaveBeenCalled();
  });

  it("un message refusé par le service supprime la pièce jointe qui venait d'être stockée", async () => {
    vi.mocked(DiscussionService.stockerPieceJointe).mockResolvedValue({
      success: true,
      data: { cheminFichier: "j1/piece.pdf" } as never,
    });
    vi.mocked(DiscussionService.postMessage).mockResolvedValue({
      success: false,
      error: "Accès refusé",
    });

    await postMessage("j1", "Bonjour");

    expect(StorageService.deleteFile).toHaveBeenCalledWith("j1/piece.pdf");
  });
});

describe.each([
  ["validateRealisation", validateRealisation, "validateRealisation"],
  [
    "annulerValidationRealisation",
    annulerValidationRealisation,
    "annulerValidation",
  ],
] as const)("%s", (_nom, action, methodeDuService) => {
  beforeEach(() => {
    vi.clearAllMocks();
    session("REFERENT");
  });

  it("ADR-0007 ligne 5 : revalide les écrans d'une justification et /progression", async () => {
    vi.mocked(DiscussionService[methodeDuService]).mockResolvedValue({
      success: true,
      data: {} as never,
    });

    await action("j1");

    const revalides = ecransRevalides();

    expect(revalides).toEqual(ecransDe("objectif-valide"));
    expect(revalides.length).toBeGreaterThan(0);
  });

  it("ADR-0007 ligne 5 : un refus du service ne revalide rien", async () => {
    vi.mocked(DiscussionService[methodeDuService]).mockResolvedValue({
      success: false,
      error: "Refusé",
    });

    await action("j1");

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuse un chef : ni service, ni revalidation", async () => {
    session("CHEF");

    expect(await action("j1")).toEqual(REFUS_DE_ROLE);
    expect(DiscussionService[methodeDuService]).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuse un identifiant vide : ni service, ni revalidation", async () => {
    expect(await action("")).toEqual(REFUS_DE_DONNEES);
    expect(DiscussionService[methodeDuService]).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
