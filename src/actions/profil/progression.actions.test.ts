import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/progression-plateforme.service", () => ({
  declarerSurPlateforme: vi.fn(),
}));

import { verifierRevalidation } from "../../../test/ecrans-revalides";
import {
  session,
  REFUS_DE_ROLE,
  REFUS_DE_DONNEES,
  PANNE,
  TOUS_LES_ROLES,
} from "../../../test/session";

import { declarerProgressionPlateforme } from "./progression.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { MESSAGE_PLATEFORME_INJOIGNABLE } from "@/lib/wordpress-progression-client";
import { declarerSurPlateforme } from "@/services/progression-plateforme.service";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  session("CHEF");
});

describe("declarerProgressionPlateforme", () => {
  it("refuse quand la session manque, sans appeler le service", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(undefined);

    expect(await declarerProgressionPlateforme(["e1"])).toEqual(REFUS_DE_ROLE);
    expect(declarerSurPlateforme).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["un identifiant vide", [""]],
    ["plus de 100 étapes", Array.from({ length: 101 }, (_, i) => `e${i}`)],
  ])("refuse %s", async (_cas, etapeIds) => {
    expect(await declarerProgressionPlateforme(etapeIds)).toEqual(
      REFUS_DE_DONNEES,
    );
    expect(declarerSurPlateforme).not.toHaveBeenCalled();
  });

  it.each(TOUS_LES_ROLES)(
    "laisse %s déclarer sa progression : le service reçoit l'identifiant de la session",
    async (role) => {
      session(role);
      vi.mocked(declarerSurPlateforme).mockResolvedValue({ success: true });

      expect(await declarerProgressionPlateforme(["e1", "e2"])).toEqual({
        success: true,
      });
      expect(declarerSurPlateforme).toHaveBeenCalledWith("u1", ["e1", "e2"]);
      verifierRevalidation("progression-declaree");
    },
  );

  it("accepte de déclarer aucune étape", async () => {
    vi.mocked(declarerSurPlateforme).mockResolvedValue({ success: true });

    expect(await declarerProgressionPlateforme([])).toEqual({ success: true });
    expect(declarerSurPlateforme).toHaveBeenCalledWith("u1", []);
  });

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(declarerSurPlateforme).mockResolvedValue({
      success: false,
      error: MESSAGE_PLATEFORME_INJOIGNABLE,
    });

    expect(await declarerProgressionPlateforme(["e1"])).toEqual({
      success: false,
      error: MESSAGE_PLATEFORME_INJOIGNABLE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("répond par une erreur serveur quand le service lève", async () => {
    vi.mocked(declarerSurPlateforme).mockRejectedValue(
      new Error("panne réseau"),
    );

    expect(await declarerProgressionPlateforme(["e1"])).toEqual(PANNE);
  });
});
