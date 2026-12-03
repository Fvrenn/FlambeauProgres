import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    etape: { findMany: vi.fn(), findUnique: vi.fn() },
    chefEtapeStatut: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    justification: { groupBy: vi.fn(), findMany: vi.fn() },
    objectif: { groupBy: vi.fn() },
    user: { findUnique: vi.fn() },
    etapeReferent: { findFirst: vi.fn() },
    notification: {
      createMany: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  return { prisma };
});

import { STATUTS_VALIDES } from "@/lib/justification";
import { MESSAGES_REFUS_ACCES } from "@/lib/parcours";
import { prisma } from "@/lib/prisma";
import {
  EtapeService,
  MESSAGE_ETAPE_INTROUVABLE,
} from "@/services/etape.service";

const db = vi.mocked(prisma, true);

const etapes = [
  {
    id: "af",
    number: "0",
    name: "Allume-feu",
    image_src: null,
    couleur: null,
    niveau: 0,
    type: "JALON",
    objectifs: [],
  },
  {
    id: "e1",
    number: "1",
    name: "Découvrir",
    image_src: null,
    couleur: null,
    niveau: 1,
    type: "JALON",
    objectifs: [],
  },
  {
    id: "b1",
    number: "2b",
    name: "Branche PF",
    image_src: null,
    couleur: null,
    niveau: 2,
    type: "ETAPE2",
    objectifs: [],
  },
];

beforeEach(() => {
  vi.resetAllMocks();
  db.etape.findMany.mockResolvedValue(etapes as never);
  db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 1 } as never);
});

describe("EtapeService.getProgressForChef", () => {
  const parcours = [
    { ...etapes[0], image_src: "af.png", _count: { objectifs: 3 } },
    { ...etapes[1], _count: { objectifs: 5 } },
    { ...etapes[2], _count: { objectifs: 4 } },
  ];

  beforeEach(() => {
    db.etape.findMany.mockResolvedValue(parcours as never);
    db.justification.groupBy.mockResolvedValue([
      { etapeId: "e1", _count: { id: 2 } },
    ] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af", origine: "PLATEFORME" },
    ] as never);
  });

  it("décrit chaque étape : objectifs validés et total, validation et origine, verrouillage", async () => {
    const progression = await EtapeService.getProgressForChef("c1");

    expect(progression).toEqual([
      expect.objectContaining({
        id: "af",
        imageSrc: "af.png",
        done: 0,
        total: 3,
        isValidated: true,
        origineValidation: "PLATEFORME",
        verrouille: false,
      }),
      expect.objectContaining({
        id: "e1",
        done: 2,
        total: 5,
        isValidated: false,
        origineValidation: null,
        verrouille: false,
      }),
      expect.objectContaining({
        id: "b1",
        done: 0,
        total: 4,
        isValidated: false,
        origineValidation: null,
        verrouille: true,
      }),
    ]);
  });

  it("ne compte comme faits que les objectifs aux statuts validés du chef, et ordonne les étapes du parcours", async () => {
    await EtapeService.getProgressForChef("c1");

    expect(db.justification.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ["etapeId"],
        where: { chefId: "c1", statut: { in: STATUTS_VALIDES } },
      }),
    );
    expect(db.etape.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
      }),
    );
    expect(db.chefEtapeStatut.findMany).toHaveBeenCalledWith({
      where: { chefId: "c1", statut: "VALIDE" },
      select: { etapeId: true, origine: true },
    });
  });
});

describe("EtapeService.getDashboardEtapesForChef - déverrouillage", () => {
  it("ne débloque que l'Allume-feu pour un chef sans validation", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const byId = Object.fromEntries(result.map((e) => [e.id, e]));

    expect(byId.af.verrouille).toBe(false);
    expect(byId.e1.verrouille).toBe(true);
    expect(byId.b1.verrouille).toBe(true);
  });

  it("débloque l'Étape 1 une fois l'Allume-feu validé, mais pas les étapes 2", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([{ etapeId: "af" }] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const byId = Object.fromEntries(result.map((e) => [e.id, e]));

    expect(byId.af.verrouille).toBe(false);
    expect(byId.e1.verrouille).toBe(false);
    expect(byId.b1.verrouille).toBe(true);
  });

  it("débloque les étapes 2 une fois l'Allume-feu et l'Étape 1 validés", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const byId = Object.fromEntries(result.map((e) => [e.id, e]));

    expect(byId.b1.verrouille).toBe(false);
    expect(byId.af.isValidated).toBe(true);
  });
});

describe("EtapeService.getDashboardEtapesForChef - spécialité déclarée sur la plateforme", () => {
  it("compte une spécialité cochée sur la plateforme pour débloquer le Jalon Servir (docs/sync-progression-plateforme.md)", async () => {
    db.etape.findMany.mockResolvedValue([
      { id: "af", niveau: 0, type: "JALON", objectifs: [] },
      { id: "e1", niveau: 1, type: "JALON", objectifs: [] },
      { id: "b1", niveau: 2, type: "ETAPE2", objectifs: [] },
      { id: "servir", niveau: 3, type: "JALON", objectifs: [] },
    ] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af", origine: "APP" },
      { etapeId: "e1", origine: "APP" },
      { etapeId: "b1", origine: "PLATEFORME" },
    ] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const servir = result.find((etape) => etape.id === "servir");

    expect(servir?.verrouille).toBe(false);
  });
});

describe("EtapeService.verifierAcces", () => {
  it("refuse une étape verrouillée, avec le texte de son motif", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    expect(await EtapeService.verifierAcces("c1", "b1")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["niveau-bloque"],
    });
  });

  it("accepte une étape débloquée", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    expect(await EtapeService.verifierAcces("c1", "b1")).toEqual({
      success: true,
    });
  });

  it("refuse une étape inexistante", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    expect(await EtapeService.verifierAcces("c1", "inconnue")).toEqual({
      success: false,
      error: MESSAGE_ETAPE_INTROUVABLE,
    });
  });

  it("traduit chaque motif de refus de lib/parcours en son texte", async () => {
    const parcours = [
      { id: "af", niveau: 0, type: "JALON" },
      { id: "e1", niveau: 1, type: "JALON" },
      { id: "servir", niveau: 3, type: "JALON" },
      { id: "b1", niveau: 2, type: "ETAPE2" },
      { id: "expert", niveau: 3, type: "ETAPE3", specialiteId: "b1" },
    ];

    db.etape.findMany.mockResolvedValue(parcours as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    expect(await EtapeService.verifierAcces("c1", "servir")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["specialite-manquante"],
    });
    expect(await EtapeService.verifierAcces("c1", "expert")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["specialite-de-l-expert-manquante"],
    });

    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
      { etapeId: "b1" },
    ] as never);

    expect(await EtapeService.verifierAcces("c1", "expert")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["livret-servir-non-lu"],
    });
  });
});
