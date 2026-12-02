import type { ReferentAbsent } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";

import { AlerteReferentsAbsents } from "./AlerteReferentsAbsents";

import { DELAI_ABSENCE_REFERENT_MOIS } from "@/lib/absence-referent";

const marc: ReferentAbsent = {
  id: "r1",
  name: "Marc Roth",
  etapes: ["Cuisine", "Nature"],
  moisSansConnexion: 8,
};

const zoe: ReferentAbsent = {
  id: "r2",
  name: "Zoé Lamy",
  etapes: ["Jardin"],
  moisSansConnexion: null,
};

function afficher(props: {
  referents: ReferentAbsent[];
  peutGererUtilisateurs: boolean;
}) {
  return renderToStaticMarkup(createElement(AlerteReferentsAbsents, props));
}

describe("AlerteReferentsAbsents", () => {
  it("ADR-0008 ligne 18 : n'affiche rien quand personne n'est absent", () => {
    expect(afficher({ referents: [], peutGererUtilisateurs: true })).toBe("");
  });

  it("ADR-0008 ligne 17 : liste le référent avec ses étapes et le nombre de mois", () => {
    const html = afficher({ referents: [marc], peutGererUtilisateurs: true });

    expect(html).toContain("Marc Roth");
    expect(html).toContain("Cuisine, Nature");
    expect(html).toContain("pas vu depuis 8 mois");
  });

  it("ADR-0008 ligne 17 : dit « aucune connexion enregistrée » quand la date est vide", () => {
    const html = afficher({ referents: [zoe], peutGererUtilisateurs: true });

    expect(html).toContain("Zoé Lamy");
    expect(html).toContain("aucune connexion enregistrée");
  });

  it("ADR-0008 ligne 17 : le titre porte le délai nommé, jamais « n'est plus membre »", () => {
    const html = afficher({ referents: [marc], peutGererUtilisateurs: true });

    expect(html).toContain(`depuis ${DELAI_ABSENCE_REFERENT_MOIS} mois`);
    expect(html).not.toContain("plus membre");
  });

  it("dit aux admins quoi faire : repasser la personne chef", () => {
    const html = afficher({ referents: [marc], peutGererUtilisateurs: true });

    expect(html).toContain("repassez-le chef");
  });

  it("accorde le texte au singulier pour un référent, au pluriel pour plusieurs", () => {
    expect(
      afficher({ referents: [marc], peutGererUtilisateurs: true }),
    ).toContain("Un référent assigné n&#x27;a pas été vu");
    expect(
      afficher({ referents: [marc, zoe], peutGererUtilisateurs: true }),
    ).toContain("Des référents assignés n&#x27;ont pas été vus");
  });

  it("mène vers /admin/users pour qui peut gérer les utilisateurs, pas pour les autres", () => {
    expect(
      afficher({ referents: [marc], peutGererUtilisateurs: true }),
    ).toContain('href="/admin/users"');
    expect(
      afficher({ referents: [marc], peutGererUtilisateurs: false }),
    ).not.toContain("/admin/users");
  });
});
