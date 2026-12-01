import { describe, expect, it } from "vitest";

import {
  ETAT_MODAL_FERMEE,
  etatInitialModal,
  fermerModal,
  ouvrirModal,
} from "./ouverture-modal";

const LIGNE_A = { id: "a" };
const LIGNE_B = { id: "b" };

describe("ouverture d'une modale", () => {
  it("part fermée, sans cible", () => {
    expect(ETAT_MODAL_FERMEE).toEqual({
      cible: null,
      estOuverte: false,
      cle: 0,
    });
  });

  it("ouvrir sur une ligne la prend pour cible", () => {
    const etat = ouvrirModal(ETAT_MODAL_FERMEE, LIGNE_A);

    expect(etat.cible).toBe(LIGNE_A);
    expect(etat.estOuverte).toBe(true);
  });

  it("ouvrir sans cible est une création", () => {
    const etat = ouvrirModal(ETAT_MODAL_FERMEE, null);

    expect(etat.cible).toBeNull();
    expect(etat.estOuverte).toBe(true);
  });

  it("chaque ouverture change la clé, y compris sur la même ligne (le formulaire repart des valeurs de la ligne)", () => {
    const premiere = ouvrirModal(ETAT_MODAL_FERMEE, LIGNE_A);
    const fermee = fermerModal(premiere);
    const seconde = ouvrirModal(fermee, LIGNE_A);

    expect(seconde.cle).not.toBe(premiere.cle);
  });

  it("passer de la ligne A à la ligne B change la clé : les valeurs de A ne restent pas affichées", () => {
    const surA = ouvrirModal(ETAT_MODAL_FERMEE, LIGNE_A);
    const surB = ouvrirModal(fermerModal(surA), LIGNE_B);

    expect(surB.cible).toBe(LIGNE_B);
    expect(surB.cle).not.toBe(surA.cle);
  });

  it("fermer ne touche ni la cible ni la clé : la modale garde son titre pendant son animation de sortie", () => {
    const ouverte = ouvrirModal(ETAT_MODAL_FERMEE, LIGNE_A);
    const fermee = fermerModal(ouverte);

    expect(fermee).toEqual({ ...ouverte, estOuverte: false });
  });
});

describe("etatInitialModal", () => {
  it("part fermée quand il n'y a pas de cible", () => {
    expect(etatInitialModal(undefined)).toEqual(ETAT_MODAL_FERMEE);
  });

  it("part ouverte sur la cible, avec une clé déjà neuve (lien profond)", () => {
    expect(etatInitialModal("o1")).toEqual({
      cible: "o1",
      estOuverte: true,
      cle: 1,
    });
  });
});
