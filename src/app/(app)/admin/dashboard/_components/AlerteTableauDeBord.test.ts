import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";

import { AlerteTableauDeBord } from "./AlerteTableauDeBord";

function afficher(lien: { href: string; libelle: string } | null) {
  return renderToStaticMarkup(
    createElement(
      AlerteTableauDeBord,
      {
        icone: "solar:letter-linear",
        idTitre: "titre-test",
        titre: "Un titre",
        introduction: "Une introduction",
        lien,
      },
      createElement("li", null, "Une ligne"),
    ),
  );
}

describe("AlerteTableauDeBord", () => {
  it("affiche le titre, l'introduction et les lignes, et relie la section à son titre", () => {
    const html = afficher(null);

    expect(html).toContain("Un titre");
    expect(html).toContain("Une introduction");
    expect(html).toContain("Une ligne");
    expect(html).toContain('aria-labelledby="titre-test"');
    expect(html).toContain('id="titre-test"');
  });

  it("offre le lien quand il est donné, et aucun quand il est vide", () => {
    expect(
      afficher({ href: "/admin/users", libelle: "Gérer les utilisateurs" }),
    ).toContain('href="/admin/users"');
    expect(afficher(null)).not.toContain("<a");
  });
});
