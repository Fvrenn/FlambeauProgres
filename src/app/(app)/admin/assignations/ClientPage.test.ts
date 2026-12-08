import type { AdminEtapeWithReferents } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./_components/AssignationModal", () => ({ default: () => null }));

import AssignationsClientPage from "./ClientPage";

const MESSAGE_GRILLE_VIDE = "Aucune étape à assigner pour le moment.";

const etapeSansReferent = {
  id: "e1",
  name: "Étape de test",
  number: 1,
  image_src: null,
  referents: [],
} as unknown as AdminEtapeWithReferents;

function afficher(etapes: AdminEtapeWithReferents[]) {
  return renderToStaticMarkup(
    createElement(AssignationsClientPage, { etapes, allReferents: [] }),
  );
}

describe("/admin/assignations — la grille des étapes", () => {
  it("sans étape : affiche un état vide au lieu d'une zone blanche", () => {
    expect(afficher([])).toContain(MESSAGE_GRILLE_VIDE);
  });

  it("avec une étape : affiche sa carte et aucun état vide", () => {
    const html = afficher([etapeSansReferent]);

    expect(html).toContain("Étape de test");
    expect(html).toContain("Aucun référent assigné");
    expect(html).not.toContain(MESSAGE_GRILLE_VIDE);
  });
});
