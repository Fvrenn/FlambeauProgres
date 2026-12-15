import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { update: vi.fn() } },
}));

vi.mock("@/lib/wordpress-auth", () => ({
  fetchWpChoix: vi.fn(),
}));

vi.mock("@/lib/wordpress-progression-client", () => ({
  ecritureProgressionActive: vi.fn(),
  pousserGroupeVersWp: vi.fn(),
}));

vi.mock("@/services/progression-plateforme.service", () => ({
  getEtatProgressionPlateforme: vi.fn(),
  declarerSurPlateforme: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { fetchWpChoix } from "@/lib/wordpress-auth";
import {
  ecritureProgressionActive,
  pousserGroupeVersWp,
} from "@/lib/wordpress-progression-client";
import {
  AccueilService,
  MESSAGE_GROUPE_INCONNU,
} from "@/services/accueil.service";
import {
  declarerSurPlateforme,
  getEtatProgressionPlateforme,
} from "@/services/progression-plateforme.service";

const db = vi.mocked(prisma, true);
const choix = vi.mocked(fetchWpChoix);
const ecriture = vi.mocked(ecritureProgressionActive);
const pousserGroupe = vi.mocked(pousserGroupeVersWp);
const declarer = vi.mocked(declarerSurPlateforme);
const lireEtat = vi.mocked(getEtatProgressionPlateforme);

const etape = (
  id: string,
  wpValue: string | null,
  type: "ETAPE2" | "JALON" = "ETAPE2",
) => ({
  id,
  number: id,
  name: id,
  image_src: null,
  couleur: null,
  niveau: 2,
  type,
  wpValue,
  declaree: false,
  origine: null,
});

beforeEach(() => {
  vi.resetAllMocks();
  ecriture.mockReturnValue(true);
  choix.mockResolvedValue({
    groupe: [
      { value: "1", label: "BARR" },
      { value: "7", label: "<b>COLMAR</b>" },
    ],
    progression: [],
  });
  pousserGroupe.mockResolvedValue({ success: true });
  declarer.mockResolvedValue({ success: true });
});

describe("AccueilService.getEtat", () => {
  it("propose les étapes à déclarer, hors jalons, et les groupes nettoyés", async () => {
    lireEtat.mockResolvedValue({
      etapes: [
        etape("2b", "202"),
        etape("3a", null),
        etape("0", null, "JALON"),
      ],
      ecritureActive: true,
    });

    const etat = await AccueilService.getEtat("u1", "7");

    expect(etat).toEqual({
      etapes: [etape("2b", "202"), etape("3a", null)],
      groupes: [
        { value: "1", label: "BARR" },
        { value: "7", label: "COLMAR" },
      ],
      groupeActuel: "7",
    });
  });

  it("ne propose rien quand l'écriture vers la plateforme est coupée", async () => {
    ecriture.mockReturnValue(false);

    expect(await AccueilService.getEtat("u1", null)).toBeNull();
  });

  it("ne propose rien quand la liste des groupes est illisible", async () => {
    lireEtat.mockResolvedValue({ etapes: [], ecritureActive: true });
    choix.mockResolvedValue(null);

    expect(await AccueilService.getEtat("u1", null)).toBeNull();
  });
});

describe("AccueilService.terminer", () => {
  it("envoie le groupe et les étapes puis marque l'accueil terminé", async () => {
    const result = await AccueilService.terminer("u1", {
      etapeIds: ["e1"],
      groupe: "7",
    });

    expect(result).toEqual({ success: true });
    expect(pousserGroupe).toHaveBeenCalledWith("7");
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { groupe: "COLMAR" },
    });
    expect(declarer).toHaveBeenCalledWith("u1", ["e1"]);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { accueilTermineAt: expect.any(Date) },
    });
  });

  it("n'envoie que ce qui a changé", async () => {
    await AccueilService.terminer("u1", { etapeIds: null, groupe: null });

    expect(pousserGroupe).not.toHaveBeenCalled();
    expect(declarer).not.toHaveBeenCalled();
    expect(db.user.update).toHaveBeenCalledTimes(1);
  });

  it("refuse un groupe inconnu de la plateforme", async () => {
    const result = await AccueilService.terminer("u1", {
      etapeIds: null,
      groupe: "999",
    });

    expect(result).toEqual({ success: false, error: MESSAGE_GROUPE_INCONNU });
    expect(pousserGroupe).not.toHaveBeenCalled();
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("laisse l'accueil ouvert si la plateforme refuse les étapes", async () => {
    declarer.mockResolvedValue({
      success: false,
      error: "Refus",
    });

    const result = await AccueilService.terminer("u1", {
      etapeIds: ["e1"],
      groupe: null,
    });

    expect(result).toEqual({ success: false, error: "Refus" });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("renvoie un refus dont le message est toujours une chaîne", async () => {
    declarer.mockResolvedValue({
      success: false,
      error: "Refus",
    });

    const result = await AccueilService.terminer("u1", {
      etapeIds: ["e1"],
      groupe: null,
    });

    if (result.success) {
      throw new Error("Le refus attendu n'a pas eu lieu.");
    }

    const message: string = result.error;

    expect(message).toBe("Refus");
  });
});
