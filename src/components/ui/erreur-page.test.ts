import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ErreurPage } from "./erreur-page";

function rendre(gabarit?: "page" | "ecran") {
  return renderToStaticMarkup(
    createElement(ErreurPage, {
      error: new Error("panne"),
      retry: () => undefined,
      gabarit,
    }),
  );
}

describe("ErreurPage", () => {
  it("écrit un seul <h1> et le bouton « Réessayer »", () => {
    const html = rendre();

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Une erreur est survenue</h1>");
    expect(html).toContain("Réessayer");
  });

  it("dans l'app (gabarit par défaut), n'ouvre pas de <main> : AppClientLayout en pose déjà un", () => {
    expect(rendre()).not.toContain("<main");
  });

  it("en plein écran (erreur du layout), est la balise <main> de la page", () => {
    expect(rendre("ecran").match(/<main[ >]/g)).toHaveLength(1);
  });
});
