import type { SessionUser } from "@/types";

import { describe, it, expect } from "vitest";

import { chefSidebarItems, referentSidebarItems } from "@/config/navigation";
import {
  cleDeLEntreeActive,
  estEspaceCourant,
  libelleContexte,
  lireVue,
  peutReplierEtapes,
  sansEspaceCourant,
  sansEtapeCourante,
  vueDepuisChemin,
} from "@/lib/vue";

const utilisateur: SessionUser = {
  id: "u1",
  name: "Test",
  email: "t@t.fr",
  role: "REFERENT",
};

describe("vueDepuisChemin", () => {
  it("reconnaît les cinq vues", () => {
    expect(vueDepuisChemin("/admin/users")).toBe("admin");
    expect(vueDepuisChemin("/referent/dashboard")).toBe("referent");
    expect(vueDepuisChemin("/commission/suivi")).toBe("commission");
    expect(vueDepuisChemin("/coordination/validations")).toBe("coordination");
    expect(vueDepuisChemin("/")).toBe("chef");
    expect(vueDepuisChemin("/progression")).toBe("chef");
    expect(vueDepuisChemin("/formation")).toBe("chef");
  });

  it("ne rattache le profil et la page de bug à aucune vue", () => {
    expect(vueDepuisChemin("/profil")).toBeNull();
    expect(vueDepuisChemin("/signaler-un-bug")).toBeNull();
  });

  it("ne confond pas une route qui commence par le même mot", () => {
    expect(vueDepuisChemin("/formations-archive")).toBeNull();
    expect(vueDepuisChemin("/administration")).toBeNull();
  });
});

describe("lireVue", () => {
  it("retombe sur la vue Chef pour une valeur absente ou inconnue", () => {
    expect(lireVue(undefined)).toBe("chef");
    expect(lireVue("superadmin")).toBe("chef");
    expect(lireVue("admin")).toBe("admin");
    expect(lireVue("commission")).toBe("commission");
    expect(lireVue("coordination")).toBe("coordination");
  });
});

describe("libelleContexte", () => {
  it("nomme l'espace de la page", () => {
    expect(libelleContexte("/admin/users")).toBe("Interface Admin");
    expect(libelleContexte("/commission/suivi")).toBe("Commission Formation");
    expect(libelleContexte("/coordination/validations")).toBe(
      "Coordination nationale",
    );
    expect(libelleContexte("/referent/suivi")).toBe("Interface Référent");
  });

  it("nomme l'étape suivie sur une page du référent", () => {
    expect(libelleContexte("/referent/dashboard", { name: "Étape 2" })).toBe(
      "Référent : Étape 2",
    );
  });

  it("ignore l'étape courante hors de l'espace du référent", () => {
    expect(libelleContexte("/progression", { name: "Étape 2" })).toBe(
      "Mon Progrès (Chef)",
    );
  });

  it("retombe sur « Mon Progrès » pour une page sans espace (profil, bug)", () => {
    expect(libelleContexte("/")).toBe("Mon Progrès (Chef)");
    expect(libelleContexte("/profil")).toBe("Mon Progrès (Chef)");
    expect(libelleContexte("/signaler-un-bug")).toBe("Mon Progrès (Chef)");
  });
});

describe("estEspaceCourant", () => {
  it("reconnaît l'espace Admin, Commission et Coordination sur toutes leurs pages", () => {
    expect(estEspaceCourant("admin", "/admin/users")).toBe(true);
    expect(estEspaceCourant("commission", "/commission/dossier")).toBe(true);
    expect(estEspaceCourant("coordination", "/coordination/suivi")).toBe(true);
  });

  it("ne confond pas un espace avec un autre", () => {
    expect(estEspaceCourant("admin", "/commission/suivi")).toBe(false);
    expect(estEspaceCourant("commission", "/admin/dashboard")).toBe(false);
    expect(estEspaceCourant("coordination", "/")).toBe(false);
  });

  it("ne tient l'espace Chef pour courant que sur l'accueil : « Mon Progrès » reste proposé sur /progression", () => {
    expect(estEspaceCourant("chef", "/")).toBe(true);
    expect(estEspaceCourant("chef", "/progression")).toBe(false);
    expect(estEspaceCourant("chef", "/formation")).toBe(false);
    expect(estEspaceCourant("chef", "/profil")).toBe(false);
  });
});

describe("sansEspaceCourant", () => {
  const espaces = [
    { vue: "chef" },
    { vue: "commission" },
    { vue: "admin" },
  ] as {
    vue: "chef" | "commission" | "admin";
  }[];

  it("retire l'espace où l'on se trouve", () => {
    expect(sansEspaceCourant(espaces, "/commission/suivi")).toEqual([
      { vue: "chef" },
      { vue: "admin" },
    ]);
  });

  it("garde tous les espaces sur une page qui n'en est aucun", () => {
    expect(sansEspaceCourant(espaces, "/profil")).toHaveLength(3);
  });

  it("ne retire l'espace Chef que sur l'accueil", () => {
    expect(sansEspaceCourant(espaces, "/")).toEqual([
      { vue: "commission" },
      { vue: "admin" },
    ]);
    expect(sansEspaceCourant(espaces, "/progression")).toHaveLength(3);
  });
});

describe("sansEtapeCourante", () => {
  const etapes = [{ id: "e1" }, { id: "e2" }];

  it("retire l'étape ouverte : elle n'est jamais proposée", () => {
    expect(sansEtapeCourante(etapes, "e1")).toEqual([{ id: "e2" }]);
  });

  it("les garde toutes quand aucune étape n'est ouverte ou qu'elle n'est pas suivie", () => {
    expect(sansEtapeCourante(etapes, null)).toEqual(etapes);
    expect(sansEtapeCourante(etapes, "e9")).toEqual(etapes);
  });
});

describe("peutReplierEtapes", () => {
  it("ne replie pas une courte liste : jusqu'à 5 étapes, toutes sont proposées", () => {
    expect(peutReplierEtapes(0)).toBe(false);
    expect(peutReplierEtapes(3)).toBe(false);
    expect(peutReplierEtapes(5)).toBe(false);
  });

  it("replie une longue liste : à partir de 6 étapes", () => {
    expect(peutReplierEtapes(6)).toBe(true);
    expect(peutReplierEtapes(13)).toBe(true);
  });
});

describe("cleDeLEntreeActive", () => {
  const referent = referentSidebarItems({
    ...utilisateur,
    etapesSuivies: [{ id: "e1", name: "Étape 1", image_src: null }],
  });

  it("choisit l'entrée dont l'adresse est celle de la page, ou en est la racine", () => {
    expect(cleDeLEntreeActive(chefSidebarItems, "/")).toBe("dashboard");
    expect(cleDeLEntreeActive(chefSidebarItems, "/progression")).toBe(
      "progression",
    );
    expect(cleDeLEntreeActive(referent, "/referent/suivi/detail")).toBe(
      "referent-suivi",
    );
  });

  it("ne prend pas l'accueil pour la racine de toutes les pages", () => {
    expect(cleDeLEntreeActive(chefSidebarItems, "/progression")).not.toBe(
      "dashboard",
    );
  });

  it("retombe sur le premier segment de l'adresse : l'entrée « referent » porte une adresse avec ?etapeId, qu'aucune page ne reproduit", () => {
    expect(cleDeLEntreeActive(referent, "/referent/dashboard")).toBe(
      "referent",
    );
    expect(cleDeLEntreeActive(referent, "/referent/revision")).toBe("referent");
  });

  it("retombe sur un segment qu'aucune entrée ne porte : rien n'est sélectionné", () => {
    expect(cleDeLEntreeActive(chefSidebarItems, "/profil")).toBe("profil");
    expect(cleDeLEntreeActive([], "/")).toBe("");
  });
});
