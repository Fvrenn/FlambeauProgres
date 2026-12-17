import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "./button";

describe("Button", () => {
  it("la couleur « accent » prend les tokens nav-active et nav-hover du thème, jamais une couleur écrite en dur", () => {
    const html = renderToStaticMarkup(
      createElement(Button, { color: "accent" }, "Nouvelle formation"),
    );

    expect(html).toContain("bg-nav-active");
    expect(html).toContain("hover:bg-nav-hover");
    expect(html).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});

describe("Button - type", () => {
  it("un bouton sans type est un bouton simple : dans un formulaire, « Annuler » n'envoie rien", () => {
    const html = renderToStaticMarkup(createElement(Button, {}, "Annuler"));

    expect(html).toContain('type="button"');
    expect(html).not.toContain('type="submit"');
  });

  it("garde le type demandé : « Enregistrer » reste un bouton d'envoi", () => {
    const html = renderToStaticMarkup(
      createElement(Button, { type: "submit" }, "Enregistrer"),
    );

    expect(html).toContain('type="submit"');
    expect(html).not.toContain('type="button"');
  });
});
