import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etape: { findMany: vi.fn(), findUnique: vi.fn() },
    etapeReferent: { create: vi.fn(), delete: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import { MESSAGE_REFUS_ASSIGNATION } from "@/lib/roles";
import { USER_RESUME_SELECT } from "@/services/user.service";
import {
  AssignationService,
  MESSAGE_ETAPE_SANS_ASSIGNATION,
} from "@/services/assignation.service";

const db = vi.mocked(prisma, true);
const admin = { id: "admin1", role: "ADMIN" as const };
const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
const coordinateur = { id: "cn1", role: "COORDINATEUR_NATIONAL" as const };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("AssignationService", () => {
  it("ne charge que le résumé de chaque référent assigné", async () => {
    await AssignationService.listEtapesAvecReferents();

    expect(db.etape.findMany).toHaveBeenCalledWith({
      where: { type: "ETAPE2" },
      include: {
        referents: { include: { referent: { select: USER_RESUME_SELECT } } },
      },
      orderBy: { ordre: "asc" },
    });
  });

  it("refuse d'assigner un référent à l'étape 3", async () => {
    db.etape.findUnique.mockResolvedValue({ type: "ETAPE3" } as never);

    const result = await AssignationService.assign(admin, "r1", "e3");

    expect(result).toEqual({
      success: false,
      error: MESSAGE_ETAPE_SANS_ASSIGNATION,
    });
    expect(db.etapeReferent.create).not.toHaveBeenCalled();
  });

  it("refuse d'assigner un référent à un jalon", async () => {
    db.etape.findUnique.mockResolvedValue({ type: "JALON" } as never);

    expect(await AssignationService.assign(admin, "r1", "af")).toEqual({
      success: false,
      error: MESSAGE_ETAPE_SANS_ASSIGNATION,
    });
  });
});

describe("AssignationService — qui assigne (ADR-0005)", () => {
  beforeEach(() => {
    db.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
  });

  it("ADR-0005 ligne 15 : l'admin assigne un référent à une étape 2", async () => {
    expect(await AssignationService.assign(admin, "r1", "e1")).toEqual({
      success: true,
    });
    expect(db.etapeReferent.create).toHaveBeenCalledWith({
      data: { referentId: "r1", etapeId: "e1" },
    });
  });

  it("ADR-0005 ligne 15 : l'admin retire une assignation par sa clé composite", async () => {
    expect(await AssignationService.remove(admin, "r1", "e1")).toEqual({
      success: true,
    });
    expect(db.etapeReferent.delete).toHaveBeenCalledWith({
      where: { referentId_etapeId: { referentId: "r1", etapeId: "e1" } },
    });
  });

  it("ADR-0005 ligne 16 : la commission assigne un référent à une étape 2", async () => {
    expect(await AssignationService.assign(commission, "r1", "e1")).toEqual({
      success: true,
    });
    expect(db.etapeReferent.create).toHaveBeenCalled();
  });

  it("ADR-0005 ligne 16 : la commission retire un référent d'une étape 2", async () => {
    expect(await AssignationService.remove(commission, "r1", "e1")).toEqual({
      success: true,
    });
    expect(db.etapeReferent.delete).toHaveBeenCalled();
  });

  it("ADR-0005 ligne 17 : le coordinateur n'assigne pas, rien n'est écrit", async () => {
    expect(await AssignationService.assign(coordinateur, "r1", "e1")).toEqual({
      success: false,
      error: MESSAGE_REFUS_ASSIGNATION,
    });
    expect(db.etapeReferent.create).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 17 : le coordinateur ne retire pas, rien n'est écrit", async () => {
    expect(await AssignationService.remove(coordinateur, "r1", "e1")).toEqual({
      success: false,
      error: MESSAGE_REFUS_ASSIGNATION,
    });
    expect(db.etapeReferent.delete).not.toHaveBeenCalled();
  });

  it.each(["REFERENT", "CHEF"] as const)(
    "ADR-0005 ligne 18 : un %s n'assigne pas, même par une requête forgée",
    async (role) => {
      expect(
        await AssignationService.assign({ id: "u1", role }, "u1", "e1"),
      ).toEqual({ success: false, error: MESSAGE_REFUS_ASSIGNATION });
      expect(db.etapeReferent.create).not.toHaveBeenCalled();
    },
  );

  it.each(["REFERENT", "CHEF"] as const)(
    "ADR-0005 ligne 18 : un %s ne retire pas d'assignation, même par une requête forgée",
    async (role) => {
      expect(
        await AssignationService.remove({ id: "u1", role }, "u1", "e1"),
      ).toEqual({ success: false, error: MESSAGE_REFUS_ASSIGNATION });
      expect(db.etapeReferent.delete).not.toHaveBeenCalled();
    },
  );
});
