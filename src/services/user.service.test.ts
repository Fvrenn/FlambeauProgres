import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx } = vi.hoisted(() => ({
  tx: {
    user: { findUnique: vi.fn(), update: vi.fn(), count: vi.fn() },
    etapeReferent: { deleteMany: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findMany: vi.fn() }, $transaction: vi.fn() },
}));

import { prisma } from "@/lib/prisma";
import {
  MESSAGE_REFUS_ROLE_AUCUN_DROIT,
  MESSAGE_REFUS_ROLE_DERNIER_ADMIN,
  MESSAGE_REFUS_ROLE_INCHANGE,
  MESSAGE_REFUS_ROLE_PROPRE,
  MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
} from "@/lib/changement-role";
import { ROLES_ENCADRANT } from "@/lib/roles";
import {
  MESSAGE_UTILISATEUR_INTROUVABLE,
  USER_RESUME_SELECT,
  UserService,
} from "@/services/user.service";

const db = vi.mocked(prisma, true);

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(((
    callback: (client: typeof tx) => unknown,
  ) => callback(tx)) as never);
  tx.user.count.mockResolvedValue(2);
});

describe("UserService", () => {
  it("ADR-0001 ligne 34 : n'envoie à l'admin que les champs affichés", async () => {
    db.user.findMany.mockResolvedValue([] as never);

    await UserService.listForAdmin({ id: "admin1", role: "ADMIN" });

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

  it("ADR-0005 ligne 24 : joint à chaque utilisateur les rôles que l'acteur peut lui donner", async () => {
    db.user.findMany.mockResolvedValue([
      { id: "u1", role: "CHEF" },
      { id: "u2", role: "ADMIN" },
      { id: "cf1", role: "COMMISSION_FORMATION" },
    ] as never);

    const users = await UserService.listForAdmin({
      id: "cf1",
      role: "COMMISSION_FORMATION",
    });

    expect(users.map((user) => [user.id, user.rolesDonnables])).toEqual([
      ["u1", ["REFERENT"]],
      ["u2", []],
      ["cf1", []],
    ]);
  });

  it("ADR-0005 ligne 24 : ne propose pas de retirer son rôle au dernier administrateur", async () => {
    db.user.findMany.mockResolvedValue([
      { id: "admin1", role: "ADMIN" },
      { id: "u1", role: "CHEF" },
    ] as never);

    const users = await UserService.listForAdmin({
      id: "autre-admin",
      role: "ADMIN",
    });

    expect(users[0].rolesDonnables).toEqual([]);
    expect(users[1].rolesDonnables).toContain("ADMIN");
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
    tx.user.findUnique.mockResolvedValue({ id, role } as never);
  }

  it("ADR-0005 ligne 1 : l'admin change le rôle d'un utilisateur, lu en base", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "ADMIN",
    });

    expect(result).toEqual({ success: true });
    expect(tx.user.findUnique).toHaveBeenCalledWith({
      where: { id: "u1" },
      select: { id: true, role: true },
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { role: "ADMIN" },
      select: { id: true },
    });
  });

  it("ADR-0005 ligne 2 : la commission nomme un chef référent", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "REFERENT",
    });

    expect(result).toEqual({ success: true });
    expect(tx.user.update).toHaveBeenCalled();
  });

  it("ADR-0005 ligne 3 : la commission retire le rôle de référent", async () => {
    cibleEnBase("u1", "REFERENT");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({ success: true });
    expect(tx.user.update).toHaveBeenCalled();
  });

  it.each([
    ["ADR-0005 ligne 4", "ADMIN"],
    ["ADR-0005 ligne 5", "COMMISSION_FORMATION"],
    ["ADR-0005 ligne 6", "COORDINATEUR_NATIONAL"],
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
      expect(tx.user.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["ADR-0005 ligne 7", "ADMIN"],
    ["ADR-0005 ligne 8", "COMMISSION_FORMATION"],
    ["ADR-0005 ligne 9", "COORDINATEUR_NATIONAL"],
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
      expect(tx.user.update).not.toHaveBeenCalled();
    },
  );

  it("ADR-0005 ligne 10 : refuse à la commission de modifier son propre rôle", async () => {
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
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 11 : refuse à la commission de faire d'un référent un ADMIN", async () => {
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
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 12 : refuse au coordinateur de changer le moindre rôle", async () => {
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
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it.each(["REFERENT", "CHEF"] as const)(
    "ADR-0005 ligne 13 : refuse à un %s de changer un rôle, même par une requête forgée",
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
      expect(tx.user.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["l'admin", admin],
    ["la commission", commission],
    ["le coordinateur", coordinateur],
  ] as const)(
    "ADR-0005 ligne 14 : refuse une cible inconnue, pour %s",
    async (_acteur, acteur) => {
      tx.user.findUnique.mockResolvedValue(null as never);

      const result = await UserService.updateRole({
        acteur,
        userId: "absent",
        role: "REFERENT",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_UTILISATEUR_INTROUVABLE,
      });
      expect(tx.user.update).not.toHaveBeenCalled();
    },
  );

  it("ADR-0005 ligne 19 : refuse un changement vers le même rôle, même à l'admin", async () => {
    cibleEnBase("u1", "CHEF");

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_INCHANGE,
    });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 20 : refuse à un admin de modifier son propre rôle", async () => {
    cibleEnBase("admin1", "ADMIN");

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "admin1",
      role: "CHEF",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_PROPRE,
    });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 21 : refuse un changement qui laisserait zéro administrateur", async () => {
    cibleEnBase("u1", "ADMIN");
    tx.user.count.mockResolvedValue(1 as never);

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_REFUS_ROLE_DERNIER_ADMIN,
    });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 21 : compte les administrateurs dans la même transaction, isolée au plus haut niveau", async () => {
    cibleEnBase("u1", "CHEF");

    await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "ADMIN",
    });

    expect(tx.user.count).toHaveBeenCalledWith({ where: { role: "ADMIN" } });
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
    });
  });

  it("ADR-0005 ligne 22 : retirer le rôle de référent retire aussi ses assignations, dans la même transaction", async () => {
    cibleEnBase("u1", "REFERENT");

    const result = await UserService.updateRole({
      acteur: commission,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({ success: true });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { role: "CHEF" },
      select: { id: true },
    });
    expect(tx.etapeReferent.deleteMany).toHaveBeenCalledWith({
      where: { referentId: "u1" },
    });
  });

  it("ADR-0005 ligne 22 : l'admin qui rend un référent simple chef lui retire aussi ses assignations", async () => {
    cibleEnBase("u1", "REFERENT");

    await UserService.updateRole({ acteur: admin, userId: "u1", role: "CHEF" });

    expect(tx.etapeReferent.deleteMany).toHaveBeenCalledWith({
      where: { referentId: "u1" },
    });
  });

  it("ADR-0005 ligne 22 : un refus ne retire aucune assignation", async () => {
    cibleEnBase("u1", "REFERENT");

    await UserService.updateRole({
      acteur: coordinateur,
      userId: "u1",
      role: "CHEF",
    });

    expect(tx.etapeReferent.deleteMany).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 22 : rendre simple chef un administrateur lui retire aussi ses assignations", async () => {
    cibleEnBase("u1", "ADMIN");

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "CHEF",
    });

    expect(result).toEqual({ success: true });
    expect(tx.etapeReferent.deleteMany).toHaveBeenCalledWith({
      where: { referentId: "u1" },
    });
  });

  it("ADR-0005 ligne 23 : garder un rôle d'encadrant ne retire aucune assignation", async () => {
    cibleEnBase("u1", "REFERENT");

    const result = await UserService.updateRole({
      acteur: admin,
      userId: "u1",
      role: "COMMISSION_FORMATION",
    });

    expect(result).toEqual({ success: true });
    expect(tx.etapeReferent.deleteMany).not.toHaveBeenCalled();
  });
});
