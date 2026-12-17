import type { RattachementEnAttente } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";

import { AlerteRattachementsEnAttente } from "./AlerteRattachementsEnAttente";

const romane: RattachementEnAttente = {
  id: "u9",
  name: "Romane Petit",
  emailAnnonce: "marie@neuf.fr",
  porteur: "Quentin Bruneau",
  rolePorteur: "ADMIN",
};

const lucas: RattachementEnAttente = {
  id: "u10",
  name: "Lucas Henry",
  emailAnnonce: "paul@neuf.fr",
  porteur: "Jean Petit",
  rolePorteur: "REFERENT",
};

function afficher(props: {
  personnes: RattachementEnAttente[];
  peutGererUtilisateurs: boolean;
}) {
  return renderToStaticMarkup(
    createElement(AlerteRattachementsEnAttente, props),
  );
}

describe("AlerteRattachementsEnAttente", () => {
  it("ADR-0008 ligne 24 : n'affiche rien quand aucune ligne n'attend de rattachement", () => {
    expect(afficher({ personnes: [], peutGererUtilisateurs: true })).toBe("");
  });

  it("ADR-0008 ligne 24 : liste la personne, l'adresse annoncée, l'encadrant qui la porte et son rôle", () => {
    const html = afficher({ personnes: [romane], peutGererUtilisateurs: true });

    expect(html).toContain("Romane Petit");
    expect(html).toContain("marie@neuf.fr");
    expect(html).toContain("Quentin Bruneau");
    expect(html).toContain("Administrateur");
  });

  it("ADR-0008 ligne 24 : nomme la procédure de rattachement à la main", () => {
    const html = afficher({ personnes: [romane], peutGererUtilisateurs: true });

    expect(html).toContain("docs/conflit-email-compte.md");
    expect(html).toContain("Rattacher à la main");
  });

  it("ADR-0008 ligne 24 : ne montre l'adresse qu'à qui gère l'administration, les autres voient les noms", () => {
    const html = afficher({
      personnes: [romane],
      peutGererUtilisateurs: false,
    });

    expect(html).toContain("Romane Petit");
    expect(html).toContain("Quentin Bruneau");
    expect(html).not.toContain("marie@neuf.fr");
    expect(html).not.toContain("/admin/users");
  });

  it("titre au singulier pour une personne, avec le nombre pour plusieurs", () => {
    expect(
      afficher({ personnes: [romane], peutGererUtilisateurs: true }),
    ).toContain(
      "Une personne porte l&#x27;adresse d&#x27;un encadrant déjà lié à un autre compte",
    );
    expect(
      afficher({ personnes: [romane, lucas], peutGererUtilisateurs: true }),
    ).toContain(
      "2 personnes portent l&#x27;adresse d&#x27;un encadrant déjà lié à un autre compte",
    );
  });

  it("mène vers /admin/users pour qui peut gérer les utilisateurs", () => {
    expect(
      afficher({ personnes: [romane], peutGererUtilisateurs: true }),
    ).toContain('href="/admin/users"');
  });
});
