import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etapeReferent: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  getCoordinateursNationaux,
  getEvaluateursEtape,
} from "@/services/destinataires.service";

const db = vi.mocked(prisma, true);

const etape2 = { id: "e2", type: "ETAPE2" } as const;
const etape3 = { id: "e3", type: "ETAPE3" } as const;
const SELECT_DESTINATAIRE = { id: true, email: true };

beforeEach(() => {
  vi.resetAllMocks();
  db.etapeReferent.findMany.mockResolvedValue([] as never);
  db.user.findMany.mockResolvedValue([] as never);
});

describe("getEvaluateursEtape (ADR-0001, lignes 18 à 20)", () => {
  it("ADR-0001 ligne 18 : sur une Étape 2, ne compte que les assignations réelles, jamais le rôle", async () => {
    const evaluateurs = await getEvaluateursEtape(etape2);

    expect(evaluateurs).toEqual([]);
    expect(db.etapeReferent.findMany).toHaveBeenCalledWith({
      where: { etapeId: "e2" },
      select: { referent: { select: { ...SELECT_DESTINATAIRE, role: true } } },
    });
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 19 : un admin qui a une assignation réelle est destinataire comme un référent", async () => {
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "admin1", email: "admin@x.fr", role: "ADMIN" } },
    ] as never);

    expect(await getEvaluateursEtape(etape2)).toEqual([
      { id: "admin1", email: "admin@x.fr" },
    ]);
  });

  it("ADR-0001 ligne 20 : sur une Étape 3, ajoute toute la Commission, même sans assignation", async () => {
    db.user.findMany.mockResolvedValue([
      { id: "cf1", email: "cf@x.fr" },
    ] as never);

    expect(await getEvaluateursEtape(etape3)).toEqual([
      { id: "cf1", email: "cf@x.fr" },
    ]);
    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { role: "COMMISSION_FORMATION" },
      select: SELECT_DESTINATAIRE,
    });
  });

  it("ne compte pas deux fois un membre de la Commission déjà assigné à l'Étape 3", async () => {
    const membre = { id: "cf1", email: "cf@x.fr" };

    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { ...membre, role: "COMMISSION_FORMATION" } },
    ] as never);
    db.user.findMany.mockResolvedValue([membre] as never);

    expect(await getEvaluateursEtape(etape3)).toEqual([membre]);
  });

  it("garde les référents assignés avant la Commission", async () => {
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "a1", email: "a1@x.fr", role: "ADMIN" } },
    ] as never);
    db.user.findMany.mockResolvedValue([
      { id: "cf1", email: "cf@x.fr" },
    ] as never);

    const ids = (await getEvaluateursEtape(etape3)).map(({ id }) => id);

    expect(ids).toEqual(["a1", "cf1"]);
  });

  it("ADR-0006 ligne 26 : un référent assigné à une Étape 3 (ADR-0001 ligne 10) n'est pas destinataire, il ne peut pas l'ouvrir", async () => {
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "r1", email: "r1@x.fr", role: "REFERENT" } },
      {
        referent: {
          id: "co1",
          email: "co@x.fr",
          role: "COORDINATEUR_NATIONAL",
        },
      },
    ] as never);

    expect(await getEvaluateursEtape(etape3)).toEqual([
      { id: "co1", email: "co@x.fr" },
    ]);
  });

  it("le filtre de l'ADR-0006 ligne 26 ne touche que l'Étape 3 : une Étape 2 garde ses assignations telles quelles", async () => {
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "r1", email: "r1@x.fr", role: "REFERENT" } },
    ] as never);

    expect(await getEvaluateursEtape(etape2)).toEqual([
      { id: "r1", email: "r1@x.fr" },
    ]);
  });
});

describe("getCoordinateursNationaux", () => {
  it("cherche les comptes qui ont le rôle de Coordinateur National, et rien d'autre", async () => {
    db.user.findMany.mockResolvedValue([
      { id: "cn1", email: "cn@x.fr" },
    ] as never);

    expect(await getCoordinateursNationaux()).toEqual([
      { id: "cn1", email: "cn@x.fr" },
    ]);
    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { role: "COORDINATEUR_NATIONAL" },
      select: SELECT_DESTINATAIRE,
    });
  });
});
