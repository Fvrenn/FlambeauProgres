import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EcranMessage } from "./ecran-message";

function rendre(props: Partial<Parameters<typeof EcranMessage>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(EcranMessage, {
      titre: "Page introuvable",
      description: "Elle a été déplacée.",
      action: createElement("a", { href: "/" }, "Retour"),
      ...props,
    }),
  );
}

describe("EcranMessage", () => {
  it("écrit le titre dans un seul <h1>, puis l'explication et l'action", () => {
    const html = rendre();

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Page introuvable</h1>");
    expect(html).toContain("Elle a été déplacée.");
    expect(html).toContain('<a href="/">Retour</a>');
  });

  it("dans une page de l'app, n'ouvre pas de <main> : AppClientLayout en pose déjà un", () => {
    const html = rendre();

    expect(html).not.toContain("<main");
    expect(html).toContain("h-full min-h-64");
  });

  it("en plein écran, est la balise <main> de la page et couvre l'écran", () => {
    const html = rendre({ gabarit: "ecran" });

    expect(html.match(/<main[ >]/g)).toHaveLength(1);
    expect(html).toContain("bg-dashboard h-screen");
  });

  it("n'écrit le code que si on le donne", () => {
    expect(rendre()).not.toContain("404");
    expect(rendre({ code: "404" })).toContain("404</p>");
  });
});
