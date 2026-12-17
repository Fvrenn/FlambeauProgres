import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx } = vi.hoisted(() => ({
  tx: {
    etape: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    etapeReferent: { create: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etape: { findMany: vi.fn() },
    etapeReferent: { delete: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import { MESSAGE_REFUS_ASSIGNATION } from "@/lib/roles";
import { USER_RESUME_SELECT } from "@/services/user.service";
import {
  AssignationService,
  MESSAGE_ASSIGNE_NON_ENCADRANT,
  MESSAGE_ETAPE_SANS_ASSIGNATION,
} from "@/services/assignation.service";
import { MESSAGE_UTILISATEUR_INTROUVABLE } from "@/services/user.service";

const db = vi.mocked(prisma, true);
const admin = { id: "admin1", role: "ADMIN" as const };
const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
const coordinateur = { id: "cn1", role: "COORDINATEUR_NATIONAL" as const };

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(((
    callback: (client: typeof tx) => unknown,
  ) => callback(tx)) as never);
  tx.user.findUnique.mockResolvedValue({ role: "REFERENT" } as never);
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
    tx.etape.findUnique.mockResolvedValue({ type: "ETAPE3" } as never);

    const result = await AssignationService.assign(admin, "r1", "e3");

    expect(result).toEqual({
      success: false,
      error: MESSAGE_ETAPE_SANS_ASSIGNATION,
    });
    expect(tx.etapeReferent.create).not.toHaveBeenCalled();
  });

  it("refuse d'assigner un référent à un jalon", async () => {
    tx.etape.findUnique.mockResolvedValue({ type: "JALON" } as never);

    expect(await AssignationService.assign(admin, "r1", "af")).toEqual({
      success: false,
      error: MESSAGE_ETAPE_SANS_ASSIGNATION,
    });
  });
});

describe("AssignationService — qui assigne (ADR-0005)", () => {
  beforeEach(() => {
    tx.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
  });

  it("ADR-0005 ligne 15 : l'admin assigne un référent à une étape 2", async () => {
    expect(await AssignationService.assign(admin, "r1", "e1")).toEqual({
      success: true,
    });
    expect(tx.etapeReferent.create).toHaveBeenCalledWith({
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
    expect(tx.etapeReferent.create).toHaveBeenCalled();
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
    expect(tx.etapeReferent.create).not.toHaveBeenCalled();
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
      expect(tx.etapeReferent.create).not.toHaveBeenCalled();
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

describe("AssignationService.assign — qui peut être assigné (ADR-0005)", () => {
  beforeEach(() => {
    tx.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
  });

  it("ADR-0005 ligne 39 : refuse d'assigner un chef, sans rien écrire", async () => {
    tx.user.findUnique.mockResolvedValue({ role: "CHEF" } as never);

    expect(await AssignationService.assign(admin, "c1", "e1")).toEqual({
      success: false,
      error: MESSAGE_ASSIGNE_NON_ENCADRANT,
    });
    expect(tx.etapeReferent.create).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 39 : la commission non plus ne peut pas assigner un chef", async () => {
    tx.user.findUnique.mockResolvedValue({ role: "CHEF" } as never);

    expect(await AssignationService.assign(commission, "c1", "e1")).toEqual({
      success: false,
      error: MESSAGE_ASSIGNE_NON_ENCADRANT,
    });
    expect(tx.etapeReferent.create).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 40 : refuse d'assigner une personne inconnue, sans rien écrire", async () => {
    tx.user.findUnique.mockResolvedValue(null as never);

    expect(await AssignationService.assign(admin, "absent", "e1")).toEqual({
      success: false,
      error: MESSAGE_UTILISATEUR_INTROUVABLE,
    });
    expect(tx.etapeReferent.create).not.toHaveBeenCalled();
  });

  it.each([
    "REFERENT",
    "COMMISSION_FORMATION",
    "COORDINATEUR_NATIONAL",
    "ADMIN",
  ] as const)(
    "ADR-0005 ligne 41 : assigne une personne de rôle %s",
    async (role) => {
      tx.user.findUnique.mockResolvedValue({ role } as never);

      expect(await AssignationService.assign(admin, "r1", "e1")).toEqual({
        success: true,
      });
      expect(tx.etapeReferent.create).toHaveBeenCalledTimes(1);
    },
  );

  it("ADR-0005 ligne 39 : l'ordre des refus est le droit, puis l'étape, puis la personne", async () => {
    tx.etape.findUnique.mockResolvedValue({ type: "ETAPE3" } as never);
    tx.user.findUnique.mockResolvedValue({ role: "CHEF" } as never);

    expect(await AssignationService.assign(admin, "c1", "e3")).toEqual({
      success: false,
      error: MESSAGE_ETAPE_SANS_ASSIGNATION,
    });
    expect(tx.user.findUnique).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 39 : un acteur sans droit ne sonde ni l'étape ni la personne", async () => {
    tx.user.findUnique.mockResolvedValue({ role: "CHEF" } as never);

    expect(await AssignationService.assign(coordinateur, "c1", "e1")).toEqual({
      success: false,
      error: MESSAGE_REFUS_ASSIGNATION,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(tx.etape.findUnique).not.toHaveBeenCalled();
    expect(tx.user.findUnique).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 39 : lit le rôle et crée l'assignation dans la même transaction, isolée au plus haut niveau", async () => {
    await AssignationService.assign(admin, "r1", "e1");

    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
    });
    expect(tx.etapeReferent.create).toHaveBeenCalledTimes(1);
  });

  it("ADR-0005 ligne 39 : lit le rôle de la personne en base, pas celui que le navigateur annonce", async () => {
    await AssignationService.assign(admin, "r1", "e1");

    expect(tx.user.findUnique).toHaveBeenCalledWith({
      where: { id: "r1" },
      select: { role: true },
    });
  });
});

describe("AssignationService.assign — la Commission peut être référente (ADR-0005)", () => {
  beforeEach(() => {
    tx.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
    tx.user.findUnique.mockResolvedValue({
      role: "COMMISSION_FORMATION",
    } as never);
  });

  it("ADR-0005 ligne 43 : un membre de la commission peut s'assigner lui-même à une Étape 2", async () => {
    expect(
      await AssignationService.assign(commission, commission.id, "e1"),
    ).toEqual({ success: true });
    expect(tx.etapeReferent.create).toHaveBeenCalledWith({
      data: { referentId: commission.id, etapeId: "e1" },
    });
  });

  it("ADR-0005 ligne 43 : l'admin peut aussi assigner un membre de la commission", async () => {
    expect(await AssignationService.assign(admin, commission.id, "e1")).toEqual(
      { success: true },
    );
  });

  it("ADR-0005 ligne 43 : l'auto-assignation ne contourne pas les autres refus (Étape 3)", async () => {
    tx.etape.findUnique.mockResolvedValue({ type: "ETAPE3" } as never);

    expect(
      await AssignationService.assign(commission, commission.id, "e3"),
    ).toEqual({ success: false, error: MESSAGE_ETAPE_SANS_ASSIGNATION });
    expect(tx.etapeReferent.create).not.toHaveBeenCalled();
  });
});
