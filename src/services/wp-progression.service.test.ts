import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    $transaction: vi.fn(),
    chefEtapeStatut: {
      findMany: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    etape: { findMany: vi.fn() },
    user: { update: vi.fn() },
  };

  return { prisma };
});

vi.mock("@/lib/wordpress-auth", () => ({
  fetchWpProgression: vi.fn(),
}));

vi.mock("@/lib/wordpress-progression-client", () => ({
  ecritureProgressionActive: vi.fn(),
  pousserProgressionVersWp: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import {
  ecritureProgressionActive,
  pousserProgressionVersWp,
} from "@/lib/wordpress-progression-client";
import { fetchWpProgression } from "@/lib/wordpress-auth";
import {
  MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE,
  WpProgressionService,
} from "@/services/wp-progression.service";

const db = vi.mocked(prisma, true);
const ecritureActive = vi.mocked(ecritureProgressionActive);
const pousser = vi.mocked(pousserProgressionVersWp);
const lireProgressionPlateforme = vi.mocked(fetchWpProgression);

const etapes = [
  { id: "e101", name: "Découvrir", wpValue: "101" },
  { id: "e207", name: "Construction", wpValue: "207" },
  { id: "e3", name: "Servir", wpValue: null },
];

const entreesPlateforme = [
  { value: "101", label: "--- Découvrir" },
  { value: "999", label: "--- Inconnue" },
];

beforeEach(() => {
  vi.resetAllMocks();
  ecritureActive.mockReturnValue(true);
  pousser.mockResolvedValue({ success: true });
});

describe("WpProgressionService.envoyerValidationsManquantes", () => {
  it("ADR-0008 ligne 12 : renvoie à la plateforme une étape validée dans l'app qu'elle n'a pas, en gardant les entrées existantes", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "e101" },
      { etapeId: "e207" },
    ] as never);

    const envoyees = await WpProgressionService.envoyerValidationsManquantes({
      chefId: "c1",
      entries: entreesPlateforme,
      etapeIdsSurPlateforme: ["e101"],
      etapes,
    });

    expect(envoyees).toBe(1);
    expect(pousser).toHaveBeenCalledWith(["101", "999", "207"]);
    expect(db.chefEtapeStatut.findMany).toHaveBeenCalledWith({
      where: { chefId: "c1", statut: "VALIDE", origine: "APP" },
      select: { etapeId: true },
    });
  });

  it("n'envoie rien quand la plateforme est déjà à jour", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "e101" },
    ] as never);

    const envoyees = await WpProgressionService.envoyerValidationsManquantes({
      chefId: "c1",
      entries: entreesPlateforme,
      etapeIdsSurPlateforme: ["e101"],
      etapes,
    });

    expect(envoyees).toBe(0);
    expect(pousser).not.toHaveBeenCalled();
  });

  it("ignore les étapes sans équivalent sur la plateforme", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([{ etapeId: "e3" }] as never);

    const envoyees = await WpProgressionService.envoyerValidationsManquantes({
      chefId: "c1",
      entries: entreesPlateforme,
      etapeIdsSurPlateforme: ["e101"],
      etapes,
    });

    expect(envoyees).toBe(0);
    expect(pousser).not.toHaveBeenCalled();
  });

  it("ne fait rien quand l'écriture est désactivée", async () => {
    ecritureActive.mockReturnValue(false);

    const envoyees = await WpProgressionService.envoyerValidationsManquantes({
      chefId: "c1",
      entries: entreesPlateforme,
      etapeIdsSurPlateforme: [],
      etapes,
    });

    expect(envoyees).toBe(0);
    expect(db.chefEtapeStatut.findMany).not.toHaveBeenCalled();
    expect(pousser).not.toHaveBeenCalled();
  });

  it("renvoie 0 sans planter si la plateforme refuse", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "e207" },
    ] as never);
    pousser.mockResolvedValue({ success: false, error: "403" });

    const envoyees = await WpProgressionService.envoyerValidationsManquantes({
      chefId: "c1",
      entries: entreesPlateforme,
      etapeIdsSurPlateforme: ["e101"],
      etapes,
    });

    expect(envoyees).toBe(0);
  });
});

describe("WpProgressionService.synchroniser", () => {
  it("redéclare les lignes PLATEFORME des étapes sans équivalent sur la plateforme, hors Jalon, en les demandant par leur origine", async () => {
    db.etape.findMany.mockResolvedValue(etapes as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([{ etapeId: "e3" }] as never);
    const appliquer = vi
      .spyOn(WpProgressionService, "appliquerEtapesDeclarees")
      .mockResolvedValue({ importees: 0, retirees: 0 });

    vi.spyOn(
      WpProgressionService,
      "envoyerValidationsManquantes",
    ).mockResolvedValue(0);

    await WpProgressionService.synchroniser("c1", entreesPlateforme);

    expect(appliquer).toHaveBeenCalledWith("c1", ["e101", "e3"]);
    expect(db.chefEtapeStatut.findMany).toHaveBeenCalledWith({
      where: {
        chefId: "c1",
        statut: "VALIDE",
        origine: "PLATEFORME",
        etape: { wpValue: null, type: { not: "JALON" } },
      },
      select: { etapeId: true },
    });
  });
});

describe("WpProgressionService - ce que retire une case décochée (ADR-0008, décision 2)", () => {
  const catalogue = [
    { id: "e101", name: "Découvrir", wpValue: "101", niveau: 1, type: "JALON" },
    {
      id: "e207",
      name: "Construction",
      wpValue: "207",
      niveau: 2,
      type: "ETAPE2",
    },
    { id: "e208", name: "Nature", wpValue: "208", niveau: 2, type: "ETAPE2" },
    { id: "e3", name: "Servir", wpValue: null, niveau: 3, type: "ETAPE3" },
  ];

  const lignePlateforme = {
    id: "s1",
    etapeId: "e207",
    statut: "VALIDE",
    origine: "PLATEFORME",
  };
  const ligneApp = {
    id: "s2",
    etapeId: "e208",
    statut: "VALIDE",
    origine: "APP",
    remiseId: null,
  };
  const ligneAppRemise = { ...ligneApp, id: "s3", remiseId: "r1" };

  function statutsEnBase(...lignes: object[]) {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue(lignes as never);
  }

  it("ADR-0008 ligne 9 : supprime la ligne PLATEFORME d'une étape décochée sur la plateforme", async () => {
    statutsEnBase(lignePlateforme);

    const compteurs = await WpProgressionService.appliquerEtapesDeclarees(
      "c1",
      [],
    );

    expect(db.chefEtapeStatut.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["s1"] } },
    });
    expect(compteurs).toEqual({ importees: 0, retirees: 1 });
  });

  it("ADR-0008 ligne 10 : ne supprime jamais une ligne APP décochée, remise ou non", async () => {
    statutsEnBase(ligneApp, ligneAppRemise);

    const compteurs = await WpProgressionService.appliquerEtapesDeclarees(
      "c1",
      [],
    );

    expect(db.chefEtapeStatut.deleteMany).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(compteurs).toEqual({ importees: 0, retirees: 0 });
  });

  it("ADR-0008 ligne 10 : parmi des lignes mêlées, le deleteMany ne reçoit que l'identifiant de la ligne PLATEFORME", async () => {
    statutsEnBase(ligneApp, lignePlateforme, ligneAppRemise);

    await WpProgressionService.appliquerEtapesDeclarees("c1", []);

    expect(db.chefEtapeStatut.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["s1"] } },
    });
  });

  it("ADR-0008 ligne 11 : conserve la ligne PLATEFORME d'une étape sans wpValue hors Jalon, que la plateforme ne peut pas porter", async () => {
    ecritureActive.mockReturnValue(false);
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { id: "s9", etapeId: "e3", statut: "VALIDE", origine: "PLATEFORME" },
    ] as never);

    await WpProgressionService.synchroniser("c1", []);

    expect(db.chefEtapeStatut.deleteMany).not.toHaveBeenCalled();
  });
});

describe("WpProgressionService.declarerSurPlateforme", () => {
  it("renvoie un refus dont le message est toujours une chaîne", async () => {
    db.etape.findMany.mockResolvedValue([] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);
    lireProgressionPlateforme.mockResolvedValue(null);

    const resultat = await WpProgressionService.declarerSurPlateforme("c1", []);

    if (resultat.success) {
      throw new Error("Le refus attendu n'a pas eu lieu.");
    }

    const message: string = resultat.error;

    expect(message).toBe(MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE);
  });
});
