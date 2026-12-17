import type { ReactElement } from "react";

import { describe, expect, it, vi } from "vitest";

import { sectionsDuMenu } from "./sections-du-menu";

const espace = {
  vue: "admin",
  titre: "Interface Admin",
  description: "Administrer la plateforme",
  href: "/admin/dashboard",
} as const;

const etape = { id: "e1", name: "Étape 1", image_src: null };

const replie = { etapesDepliees: false, onBasculerEtapes: vi.fn() };
const deplie = { etapesDepliees: true, onBasculerEtapes: vi.fn() };

type PropsEntree = {
  "aria-expanded"?: boolean;
  closeOnSelect?: boolean;
  showDivider?: boolean;
  onPress?: () => void;
};

type PropsSection = { children: ReactElement[]; title?: string };

function etapes(nombre: number) {
  return Array.from({ length: nombre }, (_, index) => ({
    id: `e${index + 1}`,
    name: `Étape ${index + 1}`,
    image_src: null,
  }));
}

function cles(elements: ReactElement[]) {
  return elements.map((element) => element.key);
}

function menuAvecEtapes(nombre: number, repli: typeof replie) {
  return sectionsDuMenu([], etapes(nombre), repli);
}

function elementDuMenu<Props>(
  menu: ReactElement[],
  cle: string,
): ReactElement<Props> {
  const element = menu.find(({ key }) => key === cle);

  if (!element) {
    throw new Error(`« ${cle} » est absent du menu`);
  }

  return element as ReactElement<Props>;
}

describe("sectionsDuMenu", () => {
  it("sans espace ni étape à proposer : seulement « Compte » (Profil, Déconnexion)", () => {
    expect(cles(sectionsDuMenu([], [], replie))).toEqual(["account"]);
  });

  it("propose « Changer de vue » seulement quand un espace est à proposer", () => {
    expect(cles(sectionsDuMenu([espace], [], replie))).toEqual([
      "views",
      "account",
    ]);
  });

  it("propose « Étapes suivies » seulement quand une étape est à proposer", () => {
    expect(cles(sectionsDuMenu([], [etape], replie))).toEqual([
      "etapes",
      "account",
    ]);
  });

  it("garde l'ordre : espaces, étapes, puis compte", () => {
    expect(cles(sectionsDuMenu([espace], [etape], replie))).toEqual([
      "views",
      "etapes",
      "account",
    ]);
  });
});

describe("sectionsDuMenu : « Étapes suivies » repliable", () => {
  it("jusqu'à 5 étapes : toutes sont listées sous le titre, sans entrée de dépliage", () => {
    const menu = menuAvecEtapes(5, replie);
    const section = elementDuMenu<PropsSection>(menu, "etapes");

    expect(cles(menu)).toEqual(["etapes", "account"]);
    expect(section.props.title).toBe("Étapes suivies");
    expect(cles(section.props.children)).toEqual([
      "etape-suivie-e1",
      "etape-suivie-e2",
      "etape-suivie-e3",
      "etape-suivie-e4",
      "etape-suivie-e5",
    ]);
  });

  it("à partir de 6 étapes, repliée : seule l'entrée « Étapes suivies » est proposée", () => {
    expect(cles(menuAvecEtapes(6, replie))).toEqual([
      "etapes-bascule",
      "account",
    ]);
    expect(cles(menuAvecEtapes(13, replie))).toEqual([
      "etapes-bascule",
      "account",
    ]);
  });

  it("à partir de 6 étapes, dépliée : l'entrée, puis les étapes dans une section sans titre", () => {
    const menu = menuAvecEtapes(6, deplie);
    const section = elementDuMenu<PropsSection>(menu, "etapes");

    expect(cles(menu)).toEqual(["etapes-bascule", "etapes", "account"]);
    expect(section.props.title).toBeUndefined();
    expect(cles(section.props.children)).toEqual([
      "etape-suivie-e1",
      "etape-suivie-e2",
      "etape-suivie-e3",
      "etape-suivie-e4",
      "etape-suivie-e5",
      "etape-suivie-e6",
    ]);
  });

  it("l'entrée est un enfant direct du menu, hors de toute section : HeroUI ne lit son closeOnSelect que parmi les enfants directs", () => {
    const menu = menuAvecEtapes(6, deplie);
    const entree = elementDuMenu<PropsEntree>(menu, "etapes-bascule");
    const dansUneSection = menu
      .filter((element) => element.key !== "etapes-bascule")
      .flatMap((element) => (element.props as PropsSection).children ?? [])
      .some(({ key }) => key === "etapes-bascule");

    expect(dansUneSection).toBe(false);
    expect(entree.props.closeOnSelect).toBe(false);
  });

  it("l'entrée dit si la liste est dépliée", () => {
    const repliee = elementDuMenu<PropsEntree>(
      menuAvecEtapes(6, replie),
      "etapes-bascule",
    );
    const depliee = elementDuMenu<PropsEntree>(
      menuAvecEtapes(6, deplie),
      "etapes-bascule",
    );

    expect(repliee.props["aria-expanded"]).toBe(false);
    expect(depliee.props["aria-expanded"]).toBe(true);
  });

  it("le séparateur n'est tracé qu'une fois : sous l'entrée repliée, sous la liste dépliée", () => {
    const repliee = elementDuMenu<PropsEntree>(
      menuAvecEtapes(6, replie),
      "etapes-bascule",
    );
    const depliee = elementDuMenu<PropsEntree>(
      menuAvecEtapes(6, deplie),
      "etapes-bascule",
    );

    expect(repliee.props.showDivider).toBe(true);
    expect(depliee.props.showDivider).toBe(false);
  });

  it("un appui sur l'entrée bascule la liste", () => {
    const onBasculerEtapes = vi.fn();
    const entree = elementDuMenu<PropsEntree>(
      menuAvecEtapes(6, { etapesDepliees: false, onBasculerEtapes }),
      "etapes-bascule",
    );

    entree.props.onPress?.();

    expect(onBasculerEtapes).toHaveBeenCalledTimes(1);
  });
});
