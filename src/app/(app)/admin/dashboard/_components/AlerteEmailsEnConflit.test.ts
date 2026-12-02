import type { EmailEnConflit } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";

import { AlerteEmailsEnConflit } from "./AlerteEmailsEnConflit";

const marie: EmailEnConflit = {
  id: "u1",
  name: "Marie Martin",
  emailGarde: "marie@ancien.fr",
  emailAnnonce: "marie@neuf.fr",
  porteur: "Léa Weber",
};

const paul: EmailEnConflit = {
  id: "u3",
  name: "Paul Henry",
  emailGarde: "paul@ancien.fr",
  emailAnnonce: "paul@neuf.fr",
  porteur: "Jean Petit",
};

function afficher(props: {
  personnes: EmailEnConflit[];
  peutGererUtilisateurs: boolean;
}) {
  return renderToStaticMarkup(createElement(AlerteEmailsEnConflit, props));
}

describe("AlerteEmailsEnConflit", () => {
  it("ADR-0008 ligne 16 : n'affiche rien quand aucune ligne ne porte d'adresse en conflit", () => {
    expect(afficher({ personnes: [], peutGererUtilisateurs: true })).toBe("");
  });

  it("ADR-0008 ligne 16 : liste la personne, l'adresse gardée, l'adresse annoncée et le porteur de l'adresse", () => {
    const html = afficher({ personnes: [marie], peutGererUtilisateurs: true });

    expect(html).toContain("Marie Martin");
    expect(html).toContain("marie@ancien.fr");
    expect(html).toContain("marie@neuf.fr");
    expect(html).toContain("Léa Weber");
  });

  it("ADR-0008 ligne 16 : nomme la procédure de l'administrateur", () => {
    const html = afficher({ personnes: [marie], peutGererUtilisateurs: true });

    expect(html).toContain("docs/conflit-email-compte.md");
  });

  it("ADR-0008 ligne 16 : ne montre les adresses qu'à qui gère l'administration, les autres voient les noms", () => {
    const html = afficher({ personnes: [marie], peutGererUtilisateurs: false });

    expect(html).toContain("Marie Martin");
    expect(html).toContain("Léa Weber");
    expect(html).not.toContain("marie@ancien.fr");
    expect(html).not.toContain("marie@neuf.fr");
  });

  it("titre au singulier pour une personne, avec le nombre pour plusieurs", () => {
    expect(
      afficher({ personnes: [marie], peutGererUtilisateurs: true }),
    ).toContain(
      "L&#x27;email d&#x27;une personne n&#x27;a pas pu être mis à jour",
    );
    expect(
      afficher({ personnes: [marie, paul], peutGererUtilisateurs: true }),
    ).toContain("L&#x27;email de 2 personnes n&#x27;a pas pu être mis à jour");
  });

  it("mène vers /admin/users pour qui peut gérer les utilisateurs", () => {
    const html = afficher({ personnes: [marie], peutGererUtilisateurs: true });

    expect(html).toContain('href="/admin/users"');
  });

  it("n'offre pas le lien à qui ne peut pas ouvrir la page (le Coordinateur National lit le tableau de bord)", () => {
    const html = afficher({ personnes: [marie], peutGererUtilisateurs: false });

    expect(html).not.toContain("/admin/users");
  });
});
