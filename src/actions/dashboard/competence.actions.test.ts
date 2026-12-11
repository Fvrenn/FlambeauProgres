import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/justification.service", () => ({
  JustificationService: { submitCompetence: vi.fn() },
}));

import { submitCompetence } from "./competence.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { JustificationService } from "@/services/justification.service";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(ouvrirSession).mockResolvedValue({
    id: "c1",
    name: "Chef",
  } as never);
});

describe("submitCompetence", () => {
  it("passe le chef de la session et la saisie au service, puis revalide", async () => {
    vi.mocked(JustificationService.submitCompetence).mockResolvedValue({
      success: true,
    });

    expect(await submitCompetence("o1", "ma compétence")).toEqual({
      success: true,
    });
    expect(JustificationService.submitCompetence).toHaveBeenCalledWith({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "ma compétence",
    });
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(JustificationService.submitCompetence).mockResolvedValue({
      success: false,
      error: "Refusé",
    });

    expect(await submitCompetence("o1", "texte")).toEqual({
      success: false,
      error: "Refusé",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuse sans appeler le service quand la session manque", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await submitCompetence("o1", "texte")).toEqual({
      success: false,
      error: "Non authentifié",
    });
    expect(JustificationService.submitCompetence).not.toHaveBeenCalled();
  });

  it("refuse sans appeler le service quand les données sont invalides", async () => {
    expect(await submitCompetence("", "texte")).toEqual({
      success: false,
      error: "Données invalides",
    });
    expect(JustificationService.submitCompetence).not.toHaveBeenCalled();
  });

  it("répond par une erreur lisible quand le service lève", async () => {
    vi.mocked(JustificationService.submitCompetence).mockRejectedValue(
      new Error("panne de base"),
    );

    expect(await submitCompetence("o1", "texte")).toEqual({
      success: false,
      error: "Une erreur est survenue lors de la soumission",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
