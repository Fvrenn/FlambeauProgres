import type { ReactElement } from "react";

import { describe, expect, it } from "vitest";

import { sectionsDuMenu } from "./sections-du-menu";

const espace = {
  vue: "admin",
  titre: "Interface Admin",
  description: "Administrer la plateforme",
  href: "/admin/dashboard",
} as const;

const etape = { id: "e1", name: "Étape 1", image_src: null };

function cles(sections: ReactElement[]) {
  return sections.map((section) => section.key);
}

describe("sectionsDuMenu", () => {
  it("sans espace ni étape à proposer : seulement « Compte » (Profil, Déconnexion)", () => {
    expect(cles(sectionsDuMenu([], []))).toEqual(["account"]);
  });

  it("propose « Changer de vue » seulement quand un espace est à proposer", () => {
    expect(cles(sectionsDuMenu([espace], []))).toEqual(["views", "account"]);
  });

  it("propose « Étapes suivies » seulement quand une étape est à proposer", () => {
    expect(cles(sectionsDuMenu([], [etape]))).toEqual(["etapes", "account"]);
  });

  it("garde l'ordre : espaces, étapes, puis compte", () => {
    expect(cles(sectionsDuMenu([espace], [etape]))).toEqual([
      "views",
      "etapes",
      "account",
    ]);
  });
});
