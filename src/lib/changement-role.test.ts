import { UserRole } from "@prisma/client";
import { describe, it, expect } from "vitest";

import {
  MESSAGE_REFUS_ROLE_AUCUN_DROIT,
  MESSAGE_REFUS_ROLE_DERNIER_ADMIN,
  MESSAGE_REFUS_ROLE_INCHANGE,
  MESSAGE_REFUS_ROLE_PROPRE,
  MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
  refusChangementRole,
  rolesDonnables,
} from "@/lib/changement-role";

describe("refusChangementRole (ADR-0005)", () => {
  const admin = { id: "admin1", role: "ADMIN" as const };
  const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
  const coordinateur = { id: "cn1", role: "COORDINATEUR_NATIONAL" as const };
  const cible = (role: UserRole) => ({ id: "cible1", role });
  const refus = (
    input: Omit<Parameters<typeof refusChangementRole>[0], "nombreAdmins"> & {
      nombreAdmins?: number;
    },
  ) => refusChangementRole({ nombreAdmins: 2, ...input });

  it.each([
    ["CHEF", "ADMIN"],
    ["CHEF", "REFERENT"],
    ["REFERENT", "COMMISSION_FORMATION"],
    ["CHEF", "COORDINATEUR_NATIONAL"],
    ["ADMIN", "CHEF"],
    ["COMMISSION_FORMATION", "REFERENT"],
  ] as const)(
    "ADR-0005 ligne 1 : laisse l'admin changer un %s en %s",
    (actuel, nouveau) => {
      expect(
        refus({
          acteur: admin,
          cible: cible(actuel),
          nouveauRole: nouveau,
        }),
      ).toBeNull();
    },
  );

  it("ADR-0005 ligne 2 : laisse la commission nommer un chef référent", () => {
    expect(
      refus({
        acteur: commission,
        cible: cible("CHEF"),
        nouveauRole: "REFERENT",
      }),
    ).toBeNull();
  });

  it("ADR-0005 ligne 3 : laisse la commission retirer le rôle de référent", () => {
    expect(
      refus({
        acteur: commission,
        cible: cible("REFERENT"),
        nouveauRole: "CHEF",
      }),
    ).toBeNull();
  });

  it.each([
    ["ADR-0005 ligne 4", "CHEF", "ADMIN"],
    ["ADR-0005 ligne 5", "CHEF", "COMMISSION_FORMATION"],
    ["ADR-0005 ligne 6", "CHEF", "COORDINATEUR_NATIONAL"],
    ["ADR-0005 ligne 7", "ADMIN", "CHEF"],
    ["ADR-0005 ligne 7", "ADMIN", "REFERENT"],
    ["ADR-0005 ligne 8", "COMMISSION_FORMATION", "CHEF"],
    ["ADR-0005 ligne 9", "COORDINATEUR_NATIONAL", "CHEF"],
    ["ADR-0005 ligne 11", "REFERENT", "ADMIN"],
  ] as const)(
    "%s : refuse à la commission de changer un %s en %s, réservé à l'admin",
    (_ligne, actuel, nouveau) => {
      expect(
        refus({
          acteur: commission,
          cible: cible(actuel),
          nouveauRole: nouveau,
        }),
      ).toBe(MESSAGE_REFUS_ROLE_RESERVE_ADMIN);
    },
  );

  it.each([
    ["l'admin", admin],
    ["la commission", commission],
  ] as const)(
    "ADR-0005 ligne 19 : refuse à %s un changement vers le même rôle",
    (_acteur, acteur) => {
      expect(refus({ acteur, cible: cible("CHEF"), nouveauRole: "CHEF" })).toBe(
        MESSAGE_REFUS_ROLE_INCHANGE,
      );
    },
  );

  it("ADR-0005 ligne 10 : refuse à la commission de modifier son propre rôle, même vers un rôle permis", () => {
    expect(
      refus({
        acteur: commission,
        cible: commission,
        nouveauRole: "REFERENT",
      }),
    ).toBe(MESSAGE_REFUS_ROLE_PROPRE);
  });

  it.each(["CHEF", "REFERENT", "ADMIN"] as const)(
    "ADR-0005 ligne 12 : refuse au coordinateur de changer un %s : il ne change aucun rôle",
    (actuel) => {
      expect(
        refus({
          acteur: coordinateur,
          cible: cible(actuel),
          nouveauRole: "REFERENT",
        }),
      ).toBe(MESSAGE_REFUS_ROLE_AUCUN_DROIT);
    },
  );

  it.each(["CHEF", "REFERENT"] as const)(
    "ADR-0005 ligne 13 : refuse à un %s de changer un rôle, même par une requête forgée",
    (role) => {
      expect(
        refus({
          acteur: { id: "u1", role },
          cible: cible("CHEF"),
          nouveauRole: "REFERENT",
        }),
      ).toBe(MESSAGE_REFUS_ROLE_AUCUN_DROIT);
    },
  );

  it("ADR-0005 ligne 20 : refuse à un admin de modifier son propre rôle", () => {
    expect(refus({ acteur: admin, cible: admin, nouveauRole: "CHEF" })).toBe(
      MESSAGE_REFUS_ROLE_PROPRE,
    );
  });

  it("ADR-0005 ligne 21 : refuse un changement qui laisserait zéro administrateur", () => {
    expect(
      refus({
        acteur: admin,
        cible: cible("ADMIN"),
        nouveauRole: "CHEF",
        nombreAdmins: 1,
      }),
    ).toBe(MESSAGE_REFUS_ROLE_DERNIER_ADMIN);
  });

  it("ADR-0005 ligne 21 : laisse retirer le rôle d'un administrateur quand il en reste un autre", () => {
    expect(
      refus({
        acteur: admin,
        cible: cible("ADMIN"),
        nouveauRole: "CHEF",
        nombreAdmins: 2,
      }),
    ).toBeNull();
  });
});

describe("rolesDonnables (ADR-0005, ligne 24)", () => {
  const admin = { id: "admin1", role: "ADMIN" as const };
  const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
  const coordinateur = { id: "cn1", role: "COORDINATEUR_NATIONAL" as const };
  const cible = (role: UserRole) => ({ id: "cible1", role });

  it("ADR-0005 ligne 24 : l'admin peut donner tous les rôles sauf celui que la cible a déjà", () => {
    expect(
      rolesDonnables({ acteur: admin, cible: cible("CHEF"), nombreAdmins: 2 }),
    ).toEqual([
      "REFERENT",
      "ADMIN",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
    ]);
  });

  it("ADR-0005 ligne 24 : la commission ne peut proposer que l'autre rôle de la paire chef et référent", () => {
    expect(
      rolesDonnables({
        acteur: commission,
        cible: cible("CHEF"),
        nombreAdmins: 2,
      }),
    ).toEqual(["REFERENT"]);
    expect(
      rolesDonnables({
        acteur: commission,
        cible: cible("REFERENT"),
        nombreAdmins: 2,
      }),
    ).toEqual(["CHEF"]);
  });

  it("ADR-0005 ligne 24 : la commission n'a rien à proposer pour un administrateur, un coordinateur, un autre membre ou elle-même", () => {
    for (const role of [
      "ADMIN",
      "COORDINATEUR_NATIONAL",
      "COMMISSION_FORMATION",
    ] as const) {
      expect(
        rolesDonnables({
          acteur: commission,
          cible: cible(role),
          nombreAdmins: 2,
        }),
      ).toEqual([]);
    }

    expect(
      rolesDonnables({
        acteur: commission,
        cible: commission,
        nombreAdmins: 2,
      }),
    ).toEqual([]);
  });

  it("ADR-0005 ligne 24 : le coordinateur n'a aucun rôle à proposer", () => {
    expect(
      rolesDonnables({
        acteur: coordinateur,
        cible: cible("CHEF"),
        nombreAdmins: 2,
      }),
    ).toEqual([]);
  });

  it("ADR-0005 ligne 24 : l'admin n'a rien à proposer pour lui-même ni pour le dernier administrateur", () => {
    expect(
      rolesDonnables({ acteur: admin, cible: admin, nombreAdmins: 2 }),
    ).toEqual([]);
    expect(
      rolesDonnables({ acteur: admin, cible: cible("ADMIN"), nombreAdmins: 1 }),
    ).toEqual([]);
  });
});

describe("rolesDonnables et refusChangementRole disent la même chose (ADR-0005)", () => {
  const ROLES = Object.values(UserRole);

  const cas = ROLES.flatMap((roleActeur) =>
    ROLES.flatMap((roleCible) =>
      ROLES.flatMap((nouveauRole) =>
        [1, 2].map((nombreAdmins) => ({
          acteur: { id: "acteur", role: roleActeur },
          cible: { id: "cible", role: roleCible },
          nouveauRole,
          nombreAdmins,
        })),
      ),
    ),
  );

  it("ADR-0005 ligne 24 : un rôle est proposé exactement quand le serveur l'accepterait", () => {
    for (const { nouveauRole, ...situation } of cas) {
      const propose = rolesDonnables(situation).includes(nouveauRole);
      const accepte =
        refusChangementRole({ ...situation, nouveauRole }) === null;

      expect(propose, JSON.stringify({ ...situation, nouveauRole })).toBe(
        accepte,
      );
    }
  });
});
