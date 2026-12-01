import type { UserRole } from "@prisma/client";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { count: vi.fn(), findMany: vi.fn() },
    etape: { count: vi.fn(), findMany: vi.fn() },
    etapeReferent: { findMany: vi.fn() },
    objectif: { count: vi.fn() },
    formationCard: { count: vi.fn() },
    justification: { count: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import { AdminDashboardService } from "@/services/admin-dashboard.service";

const db = vi.mocked(prisma, true);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("AdminDashboardService.getStats", () => {
  it("regroupe les compteurs de la plateforme", async () => {
    db.user.count
      .mockResolvedValueOnce(40)
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(2);
    db.etape.count.mockResolvedValueOnce(14);
    db.objectif.count.mockResolvedValue(111);
    db.formationCard.count.mockResolvedValue(5);
    db.justification.count.mockResolvedValue(3);

    expect(await AdminDashboardService.getStats()).toEqual({
      chefs: 40,
      referents: 6,
      admins: 2,
      etapes: 14,
      objectifs: 111,
      formations: 5,
      justificationsEnAttente: 3,
    });
  });

  it("compte toutes les étapes à obtenir, étapes 2 et 3", async () => {
    await AdminDashboardService.getStats();

    expect(db.etape.count).toHaveBeenNthCalledWith(1, {
      where: { type: { in: ["ETAPE2", "ETAPE3"] } },
    });
  });

  it("ne compte plus les étapes sans référent : l'alerte des étapes sans destinataire les remplace", async () => {
    await AdminDashboardService.getStats();

    expect(db.etape.count).toHaveBeenCalledTimes(1);
  });
});

describe("AdminDashboardService.getEtapesSansDestinataire (ADR-0004, cas 4 à 6)", () => {
  const cuisine = { id: "e2a", name: "Cuisine", type: "ETAPE2" } as const;
  const jardin = { id: "e2b", name: "Jardin", type: "ETAPE2" } as const;
  const leader = { id: "e3", name: "Leader", type: "ETAPE3" } as const;

  function assignations(
    parEtape: Record<string, string[]>,
    role: UserRole = "REFERENT",
  ) {
    db.etapeReferent.findMany.mockImplementation((async (args: {
      where: { etapeId: string };
    }) =>
      (parEtape[args.where.etapeId] ?? []).map((id) => ({
        referent: { id, email: `${id}@x.fr`, role },
      }))) as never);
  }

  beforeEach(() => {
    db.etape.findMany.mockResolvedValue([cuisine, jardin, leader] as never);
    db.user.findMany.mockResolvedValue([
      { id: "cf1", email: "cf@x.fr" },
    ] as never);
    assignations({ e2a: ["ref1"], e2b: ["ref1"] });
  });

  it("ADR-0004 cas 4 : liste l'Étape 2 qui n'a aucun référent assigné", async () => {
    assignations({ e2a: ["ref1"] });

    expect(await AdminDashboardService.getEtapesSansDestinataire()).toEqual([
      jardin,
    ]);
  });

  it("ADR-0004 cas 4 : liste l'Étape 3 quand la Commission n'a aucun membre", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    expect(await AdminDashboardService.getEtapesSansDestinataire()).toEqual([
      leader,
    ]);
  });

  it("ADR-0004 cas 6 et ADR-0006 ligne 26 : liste l'Étape 3 dont seul un REFERENT est assigné, il ne peut pas l'ouvrir donc il ne compte pas", async () => {
    db.user.findMany.mockResolvedValue([] as never);
    assignations({ e2a: ["ref1"], e2b: ["ref1"], e3: ["ref9"] }, "REFERENT");

    expect(await AdminDashboardService.getEtapesSansDestinataire()).toEqual([
      leader,
    ]);
  });

  it("ADR-0004 cas 5 : ne liste rien quand toutes les étapes sont pourvues", async () => {
    expect(await AdminDashboardService.getEtapesSansDestinataire()).toEqual([]);
  });

  it("ne regarde que les étapes à obtenir et actives, jamais les Jalons", async () => {
    await AdminDashboardService.getEtapesSansDestinataire();

    expect(db.etape.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: { in: ["ETAPE2", "ETAPE3"] }, actif: true },
      }),
    );
  });

  it("ADR-0004 : interroge les assignations de chaque étape, comme l'envoi, et jamais le rôle", async () => {
    assignations({ e2a: ["ref1"] });

    const sansDestinataire =
      await AdminDashboardService.getEtapesSansDestinataire();

    expect(sansDestinataire.map(({ id }) => id)).toEqual(["e2b"]);
    expect(db.etapeReferent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { etapeId: "e2b" } }),
    );
  });
});
