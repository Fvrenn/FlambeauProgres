import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etape: { findMany: vi.fn() },
    chefEtapeStatut: { findMany: vi.fn() },
    user: { update: vi.fn() },
  },
}));

vi.mock("@/lib/wordpress-auth", () => ({
  fetchWpProgression: vi.fn(),
}));

vi.mock("@/lib/wordpress-progression-client", () => ({
  ecritureProgressionActive: vi.fn(),
  pousserProgressionVersWp: vi.fn(),
}));

vi.mock("@/services/wp-progression.service", () => ({
  WpProgressionService: { appliquerEtapesDeclarees: vi.fn() },
}));

import { prisma } from "@/lib/prisma";
import { fetchWpProgression } from "@/lib/wordpress-auth";
import {
  ecritureProgressionActive,
  pousserProgressionVersWp,
} from "@/lib/wordpress-progression-client";
import {
  declarerSurPlateforme,
  getEtatProgressionPlateforme,
  MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE,
} from "@/services/progression-plateforme.service";
import { WpProgressionService } from "@/services/wp-progression.service";

const db = vi.mocked(prisma, true);
const lireProgressionPlateforme = vi.mocked(fetchWpProgression);
const ecritureActive = vi.mocked(ecritureProgressionActive);
const pousser = vi.mocked(pousserProgressionVersWp);
const appliquer = vi.mocked(WpProgressionService.appliquerEtapesDeclarees);

const etapes = [
  { id: "e101", name: "Découvrir", wpValue: "101" },
  { id: "e207", name: "Construction", wpValue: "207" },
  { id: "e3", name: "Servir", wpValue: null },
];

beforeEach(() => {
  vi.resetAllMocks();
  ecritureActive.mockReturnValue(true);
  pousser.mockResolvedValue({ success: true });
  appliquer.mockResolvedValue({ importees: 0, retirees: 0 });
});

describe("declarerSurPlateforme", () => {
  it("renvoie un refus dont le message est toujours une chaîne", async () => {
    db.etape.findMany.mockResolvedValue([] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);
    lireProgressionPlateforme.mockResolvedValue(null);

    const resultat = await declarerSurPlateforme("c1", []);

    if (resultat.success) {
      throw new Error("Le refus attendu n'a pas eu lieu.");
    }

    const message: string = resultat.error;

    expect(message).toBe(MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE);
    expect(pousser).not.toHaveBeenCalled();
  });

  describe("quand la plateforme répond", () => {
    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      db.etape.findMany.mockResolvedValue(etapes as never);
      db.chefEtapeStatut.findMany.mockResolvedValue([
        { etapeId: "e207" },
      ] as never);
      lireProgressionPlateforme.mockResolvedValue([
        { value: "101", label: "--- Découvrir" },
        { value: "999", label: "--- Inconnue" },
      ]);
    });

    it("envoie les étapes déclarées et celles déjà validées dans l'app, en gardant ce que l'app ne connaît pas", async () => {
      const resultat = await declarerSurPlateforme("c1", ["e101", "e3"]);

      expect(resultat).toEqual({ success: true });
      expect(pousser).toHaveBeenCalledWith(["999", "101", "207"]);
    });

    it("n'enregistre rien dans l'app quand la plateforme refuse", async () => {
      pousser.mockResolvedValue({ success: false, error: "403" });

      const resultat = await declarerSurPlateforme("c1", ["e101"]);

      expect(resultat).toEqual({ success: false, error: "403" });
      expect(appliquer).not.toHaveBeenCalled();
      expect(db.user.update).not.toHaveBeenCalled();
    });

    it("enregistre les étapes cibles dans l'app et note la synchronisation", async () => {
      await declarerSurPlateforme("c1", ["e101"]);

      expect(appliquer).toHaveBeenCalledWith("c1", ["e101", "e207"]);
      expect(db.user.update).toHaveBeenCalledWith({
        where: { id: "c1" },
        data: { wpProgressionSyncAt: expect.any(Date) },
      });
    });

    it("signale les étapes sans équivalent sur la plateforme sans les transmettre", async () => {
      await declarerSurPlateforme("c1", ["e3"]);

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining("sans équivalent"),
        ["e3"],
      );
      expect(pousser).toHaveBeenCalledWith(["999", "207"]);
    });
  });
});

describe("getEtatProgressionPlateforme", () => {
  it("marque les étapes déjà validées avec leur origine et dit si l'écriture est active", async () => {
    db.etape.findMany.mockResolvedValue([
      { id: "e101", wpValue: "101" },
      { id: "e207", wpValue: "207" },
    ] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "e101", origine: "PLATEFORME" },
    ] as never);

    const etat = await getEtatProgressionPlateforme("c1");

    expect(etat.ecritureActive).toBe(true);
    expect(etat.etapes).toEqual([
      { id: "e101", wpValue: "101", declaree: true, origine: "PLATEFORME" },
      { id: "e207", wpValue: "207", declaree: false, origine: null },
    ]);
    expect(db.chefEtapeStatut.findMany).toHaveBeenCalledWith({
      where: { chefId: "c1", statut: "VALIDE" },
      select: { etapeId: true, origine: true },
    });
  });
});
