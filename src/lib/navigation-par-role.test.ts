import type { SessionUser } from "@/types";

import { describe, it, expect } from "vitest";

import { adminSidebarItems, chefSidebarItems } from "@/config/navigation";
import {
  espacesAccessibles,
  etapesSuiviesVisibles,
  sidebarItemsPourVue,
  sidebarsParVue,
} from "@/lib/navigation-par-role";
import { LIBELLES_VUES } from "@/lib/vue";

const utilisateur = (role: SessionUser["role"]): SessionUser => ({
  id: "u1",
  name: "Test",
  email: "t@t.fr",
  role,
  etapesReferent: [],
});

describe("sidebarItemsPourVue", () => {
  it("affiche la navigation de la vue retenue quand le rôle le permet", () => {
    expect(sidebarItemsPourVue("admin", utilisateur("ADMIN"))).toBe(
      adminSidebarItems,
    );
  });

  it("ADR-0005 ligne 25 : montre toute la navigation admin à la commission", () => {
    expect(
      sidebarItemsPourVue("admin", utilisateur("COMMISSION_FORMATION")),
    ).toBe(adminSidebarItems);
  });

  it("ADR-0005 ligne 26 : ne montre au coordinateur que le tableau de bord admin", () => {
    expect(
      sidebarItemsPourVue("admin", utilisateur("COORDINATEUR_NATIONAL")).map(
        (item) => item.key,
      ),
    ).toEqual(["admin-dashboard"]);
  });

  it("ne montre jamais la navigation admin à un chef", () => {
    expect(sidebarItemsPourVue("admin", utilisateur("CHEF"))).toBe(
      chefSidebarItems,
    );
  });

  it("donne la navigation référent à un référent", () => {
    const items = sidebarItemsPourVue("referent", utilisateur("REFERENT"));

    expect(items.map((item) => item.key)).toEqual([
      "referent",
      "referent-suivi",
    ]);
  });
});

describe("sidebarItemsPourVue — vue Référent", () => {
  it("n'ajoute plus l'Étape 3 à la commission ni au Coordinateur", () => {
    for (const role of [
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
    ] as const) {
      const items = sidebarItemsPourVue("referent", utilisateur(role));

      expect(items.map((item) => item.key)).toEqual([
        "referent",
        "referent-suivi",
      ]);
    }
  });
});

describe("sidebarsParVue", () => {
  it("prépare la navigation de chaque vue, bornée au rôle", () => {
    const sidebars = sidebarsParVue(utilisateur("CHEF"));

    for (const items of Object.values(sidebars)) {
      expect(items).toBe(chefSidebarItems);
    }
  });

  it("transmet chaque compteur à son espace", () => {
    const sidebars = sidebarsParVue(utilisateur("ADMIN"), {
      evaluations: 4,
      validations: 2,
    });

    expect(sidebars.commission[0]).toMatchObject({
      key: "commission-evaluations",
      compteur: 4,
    });
    expect(sidebars.coordination[0]).toMatchObject({
      key: "coordination-validations",
      compteur: 2,
    });
  });
});

describe("espaces Commission et Coordination", () => {
  it("réserve chaque espace à son rôle, et ouvre les deux à l'admin", () => {
    const keys = (
      vue: "commission" | "coordination",
      role: SessionUser["role"],
    ) => sidebarItemsPourVue(vue, utilisateur(role)).map((item) => item.key);

    expect(keys("commission", "COMMISSION_FORMATION")).toEqual([
      "commission-evaluations",
      "commission-suivi",
    ]);
    expect(keys("coordination", "COORDINATEUR_NATIONAL")).toEqual([
      "coordination-validations",
      "coordination-suivi",
    ]);
    expect(keys("commission", "ADMIN")).toContain("commission-evaluations");
    expect(keys("coordination", "ADMIN")).toContain("coordination-validations");
  });

  it("ferme l'espace de l'autre rôle", () => {
    expect(
      sidebarItemsPourVue("commission", utilisateur("COORDINATEUR_NATIONAL")),
    ).toBe(chefSidebarItems);
    expect(
      sidebarItemsPourVue("coordination", utilisateur("COMMISSION_FORMATION")),
    ).toBe(chefSidebarItems);
  });

  it("n'ouvre aucun des deux aux référents et aux chefs", () => {
    for (const role of ["REFERENT", "CHEF"] as const) {
      expect(sidebarItemsPourVue("commission", utilisateur(role))).toBe(
        chefSidebarItems,
      );
      expect(sidebarItemsPourVue("coordination", utilisateur(role))).toBe(
        chefSidebarItems,
      );
    }
  });
});

describe("espacesAccessibles", () => {
  const vues = (role: SessionUser["role"]) =>
    espacesAccessibles(role).map((espace) => espace.vue);

  it("propose à chaque rôle les espaces qui lui sont ouverts, dans l'ordre du menu", () => {
    expect(vues("CHEF")).toEqual(["chef"]);
    expect(vues("REFERENT")).toEqual(["chef"]);
    expect(vues("COMMISSION_FORMATION")).toEqual([
      "chef",
      "commission",
      "admin",
    ]);
    expect(vues("COORDINATEUR_NATIONAL")).toEqual([
      "chef",
      "coordination",
      "admin",
    ]);
    expect(vues("ADMIN")).toEqual([
      "chef",
      "commission",
      "coordination",
      "admin",
    ]);
  });

  it("ne propose jamais l'espace Référent : on y entre par une étape suivie", () => {
    for (const role of [
      "CHEF",
      "REFERENT",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
      "ADMIN",
    ] as const) {
      expect(vues(role)).not.toContain("referent");
    }
  });

  it("nomme chaque espace comme le texte sous le nom de la personne, et donne sa page d'arrivée", () => {
    expect(espacesAccessibles("ADMIN")).toEqual([
      {
        vue: "chef",
        titre: LIBELLES_VUES.chef,
        description: "Accéder à votre progression",
        href: "/",
      },
      {
        vue: "commission",
        titre: LIBELLES_VUES.commission,
        description: "Évaluer l'Étape 3",
        href: "/commission/evaluations",
      },
      {
        vue: "coordination",
        titre: LIBELLES_VUES.coordination,
        description: "Valider l'Étape 3",
        href: "/coordination/validations",
      },
      {
        vue: "admin",
        titre: LIBELLES_VUES.admin,
        description: "Administrer la plateforme",
        href: "/admin/dashboard",
      },
    ]);
  });
});

describe("etapesSuiviesVisibles", () => {
  const etapes = [{ id: "e1", name: "Étape 1", image_src: null }];

  it("donne ses étapes à un encadrant", () => {
    for (const role of [
      "REFERENT",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
      "ADMIN",
    ] as const) {
      expect(
        etapesSuiviesVisibles({ ...utilisateur(role), etapesReferent: etapes }),
      ).toEqual(etapes);
    }
  });

  it("n'en donne aucune à un chef, même si la session en porte", () => {
    expect(
      etapesSuiviesVisibles({ ...utilisateur("CHEF"), etapesReferent: etapes }),
    ).toEqual([]);
  });

  it("donne une liste vide quand la session ne porte pas d'étapes", () => {
    expect(
      etapesSuiviesVisibles({
        ...utilisateur("REFERENT"),
        etapesReferent: undefined,
      }),
    ).toEqual([]);
  });
});
