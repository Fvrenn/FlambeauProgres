import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CelluleUtilisateur } from "./CelluleUtilisateur";

import { emailProvisoire } from "@/lib/email-provisoire";

function afficher(email: string) {
  return renderToStaticMarkup(
    createElement(CelluleUtilisateur, {
      utilisateur: { name: "Romane Petit", email },
    }),
  );
}

describe("CelluleUtilisateur", () => {
  it("affiche le nom et l'adresse d'une personne", () => {
    const html = afficher("romane@neuf.fr");

    expect(html).toContain("Romane Petit");
    expect(html).toContain("romane@neuf.fr");
  });

  it("ADR-0008 ligne 29 : affiche « Adresse en attente de vérification » à la place de l'adresse provisoire", () => {
    const html = afficher(emailProvisoire(20));

    expect(html).toContain("Adresse en attente de vérification");
    expect(html).not.toContain("attente-20");
    expect(html).not.toContain("email-provisoire.invalid");
  });
});
