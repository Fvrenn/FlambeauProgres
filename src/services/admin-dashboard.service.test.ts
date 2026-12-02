import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
    etape: { count: vi.fn(), findMany: vi.fn() },
    etapeReferent: { findMany: vi.fn() },
    objectif: { count: vi.fn() },
    formationCard: { count: vi.fn() },
    justification: { count: vi.fn() },
  },
}));

import { dateLimiteDAbsence } from "@/lib/absence-referent";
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

  function assignations(parEtape: Record<string, string[]>) {
    db.etapeReferent.findMany.mockImplementation((async (args: {
      where: { etapeId: string };
    }) =>
      (parEtape[args.where.etapeId] ?? []).map((id) => ({
        referent: { id, email: `${id}@x.fr` },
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

  it("ADR-0004 cas 6 et ADR-0006 ligne 26 : liste l'Étape 3 dont il ne reste qu'une ligne d'assignation héritée, une Étape 3 n'a pas d'assignation", async () => {
    db.user.findMany.mockResolvedValue([] as never);
    assignations({ e2a: ["ref1"], e2b: ["ref1"], e3: ["ref9"] });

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

describe("AdminDashboardService.getEmailsEnConflit (ADR-0008 ligne 16)", () => {
  const marie = {
    id: "u1",
    name: "Marie Martin",
    email: "marie@ancien.fr",
    emailPlateformeEnConflit: "marie@neuf.fr",
  };

  it("ADR-0008 ligne 16 : liste la personne, l'adresse gardée, l'adresse annoncée et le porteur de l'adresse", async () => {
    db.user.findMany.mockResolvedValue([marie] as never);
    db.user.findFirst.mockResolvedValue({ name: "Léa Weber" } as never);

    expect(await AdminDashboardService.getEmailsEnConflit()).toEqual([
      {
        id: "u1",
        name: "Marie Martin",
        emailGarde: "marie@ancien.fr",
        emailAnnonce: "marie@neuf.fr",
        porteur: "Léa Weber",
      },
    ]);
  });

  it("ADR-0008 ligne 25 : ne lit que les lignes qui portent une adresse en conflit, jamais celles à email provisoire qui ont leur propre alerte", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    await AdminDashboardService.getEmailsEnConflit();

    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          emailPlateformeEnConflit: { not: null },
          NOT: { email: { endsWith: "@email-provisoire.invalid" } },
        },
      }),
    );
  });

  it("ADR-0008 ligne 16 : aucune alerte quand aucune ligne ne porte d'adresse en conflit, sans chercher de porteur", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    expect(await AdminDashboardService.getEmailsEnConflit()).toEqual([]);
    expect(db.user.findFirst).not.toHaveBeenCalled();
  });

  it("cherche le porteur par l'adresse annoncée, parmi les autres lignes que la personne elle-même", async () => {
    db.user.findMany.mockResolvedValue([marie] as never);
    db.user.findFirst.mockResolvedValue({ name: "Léa Weber" } as never);

    await AdminDashboardService.getEmailsEnConflit();

    expect(db.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: "marie@neuf.fr", id: { not: "u1" } },
      }),
    );
  });

  it("ne liste plus un conflit dont l'adresse a été libérée depuis", async () => {
    db.user.findMany.mockResolvedValue([marie] as never);
    db.user.findFirst.mockResolvedValue(null);

    expect(await AdminDashboardService.getEmailsEnConflit()).toEqual([]);
  });
});

describe("AdminDashboardService.getRattachementsEnAttente (ADR-0008 ligne 24)", () => {
  const romane = {
    id: "u9",
    name: "Romane Petit",
    email: "attente-20@email-provisoire.invalid",
    emailPlateformeEnConflit: "marie@neuf.fr",
  };

  it("ADR-0008 ligne 24 : liste la personne, l'adresse annoncée, l'encadrant qui la porte et son rôle", async () => {
    db.user.findMany.mockResolvedValue([romane] as never);
    db.user.findFirst.mockResolvedValue({
      name: "Quentin Bruneau",
      role: "ADMIN",
    } as never);

    expect(await AdminDashboardService.getRattachementsEnAttente()).toEqual([
      {
        id: "u9",
        name: "Romane Petit",
        emailAnnonce: "marie@neuf.fr",
        porteur: "Quentin Bruneau",
        rolePorteur: "ADMIN",
      },
    ]);
  });

  it("ADR-0008 ligne 24 : ne lit que les lignes à email provisoire qui portent une adresse en conflit", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    await AdminDashboardService.getRattachementsEnAttente();

    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          emailPlateformeEnConflit: { not: null },
          email: { endsWith: "@email-provisoire.invalid" },
        },
      }),
    );
  });

  it("ADR-0008 ligne 24 : aucune alerte quand aucune ligne n'attend de rattachement, sans chercher de porteur", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    expect(await AdminDashboardService.getRattachementsEnAttente()).toEqual([]);
    expect(db.user.findFirst).not.toHaveBeenCalled();
  });

  it("ne liste plus un rattachement dont l'adresse a été libérée depuis", async () => {
    db.user.findMany.mockResolvedValue([romane] as never);
    db.user.findFirst.mockResolvedValue(null);

    expect(await AdminDashboardService.getRattachementsEnAttente()).toEqual([]);
  });
});

describe("AdminDashboardService.getReferentsAbsents (ADR-0008 lignes 17 et 18)", () => {
  const maintenant = new Date("2026-12-02T00:00:00.000Z");

  it("ADR-0008 ligne 17 : liste le référent assigné avec ses étapes et les mois écoulés, ou aucune connexion enregistrée", async () => {
    db.user.findMany.mockResolvedValue([
      {
        id: "r1",
        name: "Marc Roth",
        derniereConnexionAt: new Date("2026-04-02T00:00:00.000Z"),
        assigneEtapes: [
          { etape: { name: "Cuisine" } },
          { etape: { name: "Nature" } },
        ],
      },
      {
        id: "r2",
        name: "Zoé Lamy",
        derniereConnexionAt: null,
        assigneEtapes: [{ etape: { name: "Jardin" } }],
      },
    ] as never);

    expect(await AdminDashboardService.getReferentsAbsents(maintenant)).toEqual(
      [
        {
          id: "r1",
          name: "Marc Roth",
          etapes: ["Cuisine", "Nature"],
          moisSansConnexion: 8,
        },
        {
          id: "r2",
          name: "Zoé Lamy",
          etapes: ["Jardin"],
          moisSansConnexion: null,
        },
      ],
    );
  });

  it("ADR-0008 ligne 18 : ne demande que les personnes qui ont des assignations (jamais le rôle) et dont la dernière connexion est vide ou antérieure à six mois", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    await AdminDashboardService.getReferentsAbsents(maintenant);

    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          assigneEtapes: { some: {} },
          OR: [
            { derniereConnexionAt: null },
            { derniereConnexionAt: { lt: dateLimiteDAbsence(maintenant) } },
          ],
        },
      }),
    );
  });

  it("ADR-0008 ligne 18 : aucune alerte quand personne n'est absent", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    expect(await AdminDashboardService.getReferentsAbsents(maintenant)).toEqual(
      [],
    );
  });
});
