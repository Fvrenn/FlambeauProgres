import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/annulation-justification.service", () => ({
  annulerSoumission: vi.fn(),
}));

import { verifierRevalidation } from "../../../test/ecrans-revalides";

import { annulerJustification } from "./justification.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { MESSAGE_RETOUR_EN_ARRIERE_REFUSE } from "@/lib/justification";
import { annulerSoumission } from "@/services/annulation-justification.service";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(ouvrirSession).mockResolvedValue({
    id: "c1",
    name: "Chef",
    role: "CHEF",
  } as never);
});

describe("annulerJustification", () => {
  it("passe le chef de la session au service, puis revalide", async () => {
    vi.mocked(annulerSoumission).mockResolvedValue({ success: true });

    expect(await annulerJustification("j1")).toEqual({ success: true });
    expect(annulerSoumission).toHaveBeenCalledWith({
      chefId: "c1",
      justificationId: "j1",
    });
    verifierRevalidation("justification-annulee");
  });

  it("refuse sans appeler le service quand la session manque", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await annulerJustification("j1")).toEqual({
      success: false,
      error: "Non authentifié",
    });
    expect(annulerSoumission).not.toHaveBeenCalled();
  });

  it("refuse sans appeler le service quand l'identifiant est vide", async () => {
    expect(await annulerJustification("")).toEqual({
      success: false,
      error: "Données invalides",
    });
    expect(annulerSoumission).not.toHaveBeenCalled();
  });

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(annulerSoumission).mockResolvedValue({
      success: false,
      error: MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
    });

    expect(await annulerJustification("j1")).toEqual({
      success: false,
      error: MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("répond par une erreur lisible quand le service lève", async () => {
    vi.mocked(annulerSoumission).mockRejectedValue(new Error("panne de base"));

    expect(await annulerJustification("j1")).toEqual({
      success: false,
      error: "Une erreur est survenue",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
