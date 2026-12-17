import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import Sidebar, { type SidebarItem } from "./sidebar";

const items: SidebarItem[] = [
  {
    key: "dashboard",
    title: "Tableau de bord",
    icon: "solar:home-2-linear",
    href: "/",
  },
  {
    key: "progression",
    title: "Progression",
    icon: "solar:chart-2-linear",
    href: "/progression",
    compteur: 3,
  },
];

function afficher(isCompact: boolean) {
  return renderToStaticMarkup(
    createElement(Sidebar, {
      items,
      isCompact,
      cleActive: "dashboard",
      navItemClassNames: { base: "", title: "", icon: "" },
    }),
  );
}

function entrees(html: string) {
  return html.match(/<a [^>]*role="option".*?<\/a>/gs) ?? [];
}

describe("Sidebar — le nom accessible de chaque entrée", () => {
  it("en colonne d'icônes : chaque entrée contient son titre en texte masqué", () => {
    const balises = entrees(afficher(true));

    expect(balises).toHaveLength(items.length);
    items.forEach((item, rang) => {
      expect(balises[rang]).toContain(
        `<span class="sr-only">${item.title}</span>`,
      );
    });
  });

  it("en largeur complète : le titre est visible, sans texte masqué en double", () => {
    const html = afficher(false);

    expect(entrees(html)).toHaveLength(items.length);
    items.forEach((item) => {
      expect(html).toContain(`>${item.title}</span>`);
    });
    expect(html).not.toContain("sr-only");
  });
});
