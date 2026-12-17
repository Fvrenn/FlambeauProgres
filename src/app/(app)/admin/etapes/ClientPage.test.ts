import type { AdminEtapeListItem } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./_components/EtapeModal", () => ({ default: () => null }));
vi.mock("@/components/admin/AdminDataTable", () => ({ default: () => null }));

import EtapesClientPage from "./ClientPage";

const MESSAGE_LISTE_VIDE = "Aucune étape pour le moment.";

const etape = {
  id: "e1",
  name: "Étape de test",
  description: "Une description",
  number: 1,
  image_src: null,
  _count: { objectifs: 3 },
} as unknown as AdminEtapeListItem;

function afficher(etapes: AdminEtapeListItem[]) {
  return renderToStaticMarkup(createElement(EtapesClientPage, { etapes }));
}

describe("/admin/etapes — la liste en cartes du téléphone", () => {
  it("sans étape : affiche un état vide au lieu d'une zone blanche", () => {
    expect(afficher([])).toContain(MESSAGE_LISTE_VIDE);
  });

  it("avec une étape : affiche sa carte et aucun état vide", () => {
    const html = afficher([etape]);

    expect(html).toContain("Étape de test");
    expect(html).not.toContain(MESSAGE_LISTE_VIDE);
  });
});

describe("/admin/etapes — le bouton de création", () => {
  it("« Nouvelle Étape » prend la couleur d'action du thème (tokens nav-active et nav-hover), pas le jaune d'avant la zone 7c", () => {
    const html = afficher([]);

    expect(html).toContain("Nouvelle Étape");
    expect(html).toContain("bg-nav-active");
  });
});
