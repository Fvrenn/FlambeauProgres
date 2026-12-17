import type { ObjectifRevise } from "./CarteObjectifRevise";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CarteObjectifRevise } from "./CarteObjectifRevise";

function objectif(
  justification: { id: string; statut: string; contenu: string | null } | null,
): ObjectifRevise {
  return {
    id: "o1",
    code: "B2",
    description: "Se repérer dans le carnet",
    justifications: justification ? [justification] : [],
  } as unknown as ObjectifRevise;
}

function rendre(
  objectifRevise: ObjectifRevise,
  espace: "referent" | "commission" = "referent",
) {
  return renderToStaticMarkup(
    createElement(CarteObjectifRevise, {
      objectif: objectifRevise,
      etapeId: "e1",
      espace,
    }),
  );
}

describe("CarteObjectifRevise", () => {
  it("sans justification : écrit « Aucun contenu textuel. » et ne propose pas la discussion", () => {
    const html = rendre(objectif(null));

    expect(html).toContain("Aucun contenu textuel.");
    expect(html).not.toContain("Ouvrir la discussion");
  });

  it("une justification soumise : montre son texte et ouvre le fil dans l'espace du lecteur", () => {
    const html = rendre(
      objectif({ id: "j1", statut: "SOUMISE", contenu: "Mon texte" }),
    );

    expect(html).toContain("Mon texte");
    expect(html).toContain("Ouvrir la discussion");
    expect(html).toContain(
      'href="/referent/dashboard?etapeId=e1&amp;justification=j1"',
    );
  });

  it("le lien du fil suit l'espace du lecteur : la Commission ouvre son propre espace", () => {
    const html = rendre(
      objectif({ id: "j1", statut: "SOUMISE", contenu: "Mon texte" }),
      "commission",
    );

    expect(html).toContain('href="/commission/evaluations?justification=j1"');
    expect(html).not.toContain("/referent/dashboard");
  });

  it("une compétence auto-validée n'a pas de fil à ouvrir", () => {
    const html = rendre(
      objectif({ id: "j1", statut: "AUTO_VALIDEE", contenu: "Mon texte" }),
    );

    expect(html).toContain("Mon texte");
    expect(html).not.toContain("Ouvrir la discussion");
  });
});
