import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  MESSAGE_REFUS_ROLE_AUCUN_DROIT,
  MESSAGE_REFUS_ROLE_PROPRE,
  MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
  ROLES_ENCADRANT,
} from "@/lib/roles";
import {
  MESSAGE_UTILISATEUR_INTROUVABLE,
  USER_RESUME_SELECT,
  UserService,
} from "@/services/user.service";

const db = vi.mocked(prisma, true);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("UserService", () => {
  it("n'envoie à l'admin que les champs affichés", async () => {
    await UserService.listForAdmin();

    expect(db.user.findMany).toHaveBeenCalledWith({
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        groupe: true,
      },
      orderBy: { createdAt: "desc" },
    });
  });

  it("liste les référents triés par nom", async () => {
    await UserService.listReferents();

    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { role: { in: ROLES_ENCADRANT } },
      select: USER_RESUME_SELECT,
      orderBy: { name: "asc" },
    });
  });
});

describe("UserService.updateRole — qui change quel rôle (ADR-0005)", () => {
  const admin = { id: "admin1", role: "ADMIN" as const };
  const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
  const coordinateur = { id: "cn1", role: "COORDINATEUR_NATIONAL" as const };

  function cibleEnBase(id: string, role: string) {
    db.user.findUnique.mockResolvedValue({ id, role } as never);
  }

  it("ligne 1 : l'admin change le rôle d'un utilisateur, lu en base", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "ADMIN",
    });

    expect(result).toEqual({ success: true });
    expect(db.user.findUnique).toHaveBeenCalledWith({
      where: { id: "u1" },
      select: { id: true, role: true },
    });
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { role: "ADMIN" },
      select: { id: true },
    });
  });

  it("ligne 2 : la commission nomme un chef référent", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "REFERENT",
    });

    expect(result).toEqual({ success: true });
    expect(db.user.update).toHaveBeenCalled();
  });

  it("ligne 3 : la commission retire le rôle de référent", async () => {
    cibleEnBase("u1", "REFERENT");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({ success: true });
    expect(db.user.update).toHaveBeenCalled();
  });

  it.each([
    ["ligne 4", "ADMIN"],
    ["ligne 5", "COMMISSION_FORMATION"],
    ["ligne 6", "COORDINATEUR_NATIONAL"],
  ] as const)(
    "%s : refuse à la commission de nommer un %s",
    async (_ligne, role) => {
      cibleEnBase("u1", "CHEF");

      const result = await UserService.updateRole({
        acteur: commission,
        userId: "u1",
        role,
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
      });
      expect(db.user.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["ligne 7", "ADMIN"],
    ["ligne 8", "COMMISSION_FORMATION"],
    ["ligne 9", "COORDINATEUR_NATIONAL"],
  ] as const)(
    "%s : refuse à la commission de retirer le rôle %s à quelqu'un d'autre",
    async (_ligne, actuel) => {
      cibleEnBase("u1", actuel);

      const result = await UserService.updateRole({
        acteur: commission,
        userId: "u1",
        role: "CHEF",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
      });
      expect(db.user.update).not.toHaveBeenCalled();
    },
  );

  it("ligne 10 : refuse à la commission de modifier son propre rôle", async () => {
    cibleEnBase("cf1", "COMMISSION_FORMATION");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "cf1",
      role: "REFERENT",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_PROPRE,
    });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("ligne 11 : refuse à la commission de faire d'un référent un ADMIN", async () => {
    cibleEnBase("u1", "REFERENT");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "ADMIN",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
    });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("ligne 12 : refuse au coordinateur de changer le moindre rôle", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: coordinateur,
      userId: "u1",
      role: "REFERENT",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_AUCUN_DROIT,
    });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it.each(["REFERENT", "CHEF"] as const)(
    "ligne 13 : refuse à un %s de changer un rôle, même par une requête forgée",
    async (role) => {
      cibleEnBase("u1", "CHEF");

      const result = await UserService.updateRole({
        acteur: { id: "u2", role },
        userId: "u1",
        role: "REFERENT",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_REFUS_ROLE_AUCUN_DROIT,
      });
      expect(db.user.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["l'admin", admin],
    ["la commission", commission],
    ["le coordinateur", coordinateur],
  ] as const)(
    "ligne 14 : refuse une cible inconnue, pour %s",
    async (_acteur, acteur) => {
      db.user.findUnique.mockResolvedValue(null as never);

      const result = await UserService.updateRole({
        acteur,
        userId: "absent",
        role: "REFERENT",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_UTILISATEUR_INTROUVABLE,
      });
      expect(db.user.update).not.toHaveBeenCalled();
    },
  );

  it("ligne 19 : refuse à la commission un changement vers le même rôle", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
    });
    expect(db.user.update).not.toHaveBeenCalled();
  });
});
