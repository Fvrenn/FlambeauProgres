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
      select: { referent: { select: SELECT_DESTINATAIRE } },
    });
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 19 : un admin qui a une assignation réelle est destinataire comme un référent", async () => {
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "admin1", email: "admin@x.fr" } },
    ] as never);

    expect(await getEvaluateursEtape(etape2)).toEqual([
      { id: "admin1", email: "admin@x.fr" },
    ]);
  });

  it("ADR-0001 ligne 20 : sur une Étape 3, la Commission est destinataire d'office, sans assignation", async () => {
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

  it("ADR-0006 ligne 26 : une Étape 3 n'a pas d'assignation, les lignes héritées de la base ne sont pas lues du tout", async () => {
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "r1", email: "r1@x.fr" } },
      { referent: { id: "co1", email: "co@x.fr" } },
    ] as never);

    expect(await getEvaluateursEtape(etape3)).toEqual([]);
    expect(db.etapeReferent.findMany).not.toHaveBeenCalled();
  });
});

describe("getCoordinateursNationaux", () => {
  it("ADR-0006 ligne 2 : le dossier prêt à valider va au Coordinateur National, qui valide, et à personne d'autre", async () => {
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
