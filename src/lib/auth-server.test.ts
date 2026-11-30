import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/wordpress-auth", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/services/acces.service", () => ({
  etapesSuivies: vi.fn(),
}));

import { getUser } from "@/lib/auth-server";
import { getCurrentUser } from "@/lib/wordpress-auth";
import { etapesSuivies } from "@/services/acces.service";

const sessionWp = vi.mocked(getCurrentUser);
const suivies = vi.mocked(etapesSuivies);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getUser", () => {
  it("ne renvoie rien sans session, et ne cherche aucune étape", async () => {
    sessionWp.mockResolvedValue(null as never);

    expect(await getUser()).toBeUndefined();
    expect(suivies).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 21 : joint au compte les étapes que l'acteur suit (ADR-0001)", async () => {
    const compte = { id: "admin1", role: "ADMIN" };
    const etape = { id: "e1", name: "Pionnier", image_src: null };

    sessionWp.mockResolvedValue(compte as never);
    suivies.mockResolvedValue([etape]);

    expect(await getUser()).toEqual({ ...compte, etapesReferent: [etape] });
    expect(suivies).toHaveBeenCalledWith(compte);
  });
});
