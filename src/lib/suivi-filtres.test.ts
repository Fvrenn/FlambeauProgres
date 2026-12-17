import type { LigneAttente } from "@/lib/suivi";

import { describe, expect, it } from "vitest";

import {
  filtrerARemettre,
  filtrerEnAttente,
  listerGroupes,
  TOUS,
  type FiltresEnAttente,
} from "@/lib/suivi-filtres";
import { SANS_GROUPE } from "@/lib/suivi";

const AUCUN_FILTRE: FiltresEnAttente = {
  statut: TOUS,
  etapeId: TOUS,
  groupe: TOUS,
  recherche: "",
};

function ligne(
  id: string,
  surcharge: Partial<Omit<LigneAttente, "id">> & {
    chefName?: string;
    groupe?: string | null;
    etapeId?: string;
    etapeName?: string;
  } = {},
): LigneAttente {
  const { chefName, groupe, etapeId, etapeName, ...reste } = surcharge;

  return {
    id,
    type: "a-evaluer",
    chef: {
      id: `chef-${id}`,
      name: chefName ?? "Camille",
      email: "camille@exemple.fr",
      image: null,
      groupe: groupe === undefined ? "BARR" : groupe,
    },
    etape: {
      id: etapeId ?? "e1",
      name: etapeName ?? "Cuisine",
      niveau: 2,
      type: "ETAPE2",
    },
    objet: "H8 - Gérer la cuisine",
    jours: 3,
    lien: "/referent/dashboard",
    ...reste,
  };
}

describe("listerGroupes", () => {
  it("liste chaque groupe une fois, « Sans groupe » en dernier", () => {
    const lignes = [
      ligne("1", { groupe: null }),
      ligne("2", { groupe: "COLMAR" }),
      ligne("3", { groupe: "BARR" }),
      ligne("4", { groupe: "COLMAR" }),
    ];

    expect(listerGroupes(lignes)).toEqual(["BARR", "COLMAR", SANS_GROUPE]);
  });
});

describe("filtrerEnAttente", () => {
  it("sans filtre : garde toutes les lignes, les plus anciennes d'abord, celles sans durée en dernier", () => {
    const lignes = [
      ligne("recent", { jours: 1 }),
      ligne("sans-duree", { jours: null }),
      ligne("ancien", { jours: 40 }),
    ];

    expect(filtrerEnAttente(lignes, AUCUN_FILTRE).map(({ id }) => id)).toEqual([
      "ancien",
      "recent",
      "sans-duree",
    ]);
  });

  it("filtre sur le statut", () => {
    const lignes = [
      ligne("a", { type: "a-evaluer" }),
      ligne("b", { type: "attente-chef" }),
    ];

    expect(
      filtrerEnAttente(lignes, { ...AUCUN_FILTRE, statut: "attente-chef" }).map(
        ({ id }) => id,
      ),
    ).toEqual(["b"]);
  });

  it("filtre sur l'étape", () => {
    const lignes = [
      ligne("a", { etapeId: "e1" }),
      ligne("b", { etapeId: "e2" }),
    ];

    expect(
      filtrerEnAttente(lignes, { ...AUCUN_FILTRE, etapeId: "e2" }).map(
        ({ id }) => id,
      ),
    ).toEqual(["b"]);
  });

  it("filtre sur le groupe, « Sans groupe » comprenant les chefs sans groupe", () => {
    const lignes = [
      ligne("a", { groupe: "BARR" }),
      ligne("b", { groupe: null }),
    ];

    expect(
      filtrerEnAttente(lignes, { ...AUCUN_FILTRE, groupe: SANS_GROUPE }).map(
        ({ id }) => id,
      ),
    ).toEqual(["b"]);
  });

  it("la recherche porte sur le chef, l'étape et l'objectif, sans tenir compte de la casse ni des espaces autour", () => {
    const lignes = [
      ligne("chef", { chefName: "Alice" }),
      ligne("etape", { etapeName: "Nature" }),
      ligne("objectif", { objet: "N3 - Reconnaître des arbres" }),
      ligne("aucun"),
    ];
    const ids = (recherche: string) =>
      filtrerEnAttente(lignes, { ...AUCUN_FILTRE, recherche }).map(
        ({ id }) => id,
      );

    expect(ids("  ALICE ")).toEqual(["chef"]);
    expect(ids("nature")).toEqual(["etape"]);
    expect(ids("arbres")).toEqual(["objectif"]);
  });

  it("la recherche ne regarde pas l'adresse du chef", () => {
    expect(
      filtrerEnAttente([ligne("a")], { ...AUCUN_FILTRE, recherche: "exemple" }),
    ).toEqual([]);
  });

  it("combine les filtres", () => {
    const lignes = [
      ligne("a", { groupe: "BARR", type: "a-evaluer" }),
      ligne("b", { groupe: "BARR", type: "a-valider" }),
      ligne("c", { groupe: "COLMAR", type: "a-valider" }),
    ];

    expect(
      filtrerEnAttente(lignes, {
        ...AUCUN_FILTRE,
        statut: "a-valider",
        groupe: "BARR",
      }).map(({ id }) => id),
    ).toEqual(["b"]);
  });
});

describe("filtrerARemettre", () => {
  const ecusson = (
    id: string,
    chef: { name: string; groupe: string | null },
    etapeName = "Cuisine",
  ) => ({ id, chef, etape: { name: etapeName } });

  it("trie par groupe (« Sans groupe » en dernier) puis par nom de chef", () => {
    const ecussons = [
      ecusson("1", { name: "Zoé", groupe: null }),
      ecusson("2", { name: "Bastien", groupe: "COLMAR" }),
      ecusson("3", { name: "Alice", groupe: "COLMAR" }),
      ecusson("4", { name: "Yann", groupe: "BARR" }),
    ];

    expect(
      filtrerARemettre(ecussons, { groupe: TOUS, recherche: "" }).map(
        ({ id }) => id,
      ),
    ).toEqual(["4", "3", "2", "1"]);
  });

  it("filtre sur le groupe", () => {
    const ecussons = [
      ecusson("1", { name: "Alice", groupe: "BARR" }),
      ecusson("2", { name: "Bob", groupe: "COLMAR" }),
    ];

    expect(
      filtrerARemettre(ecussons, { groupe: "COLMAR", recherche: "" }).map(
        ({ id }) => id,
      ),
    ).toEqual(["2"]);
  });

  it("la recherche porte sur le chef et l'écusson", () => {
    const ecussons = [
      ecusson("1", { name: "Alice", groupe: "BARR" }, "Nature"),
      ecusson("2", { name: "Bob", groupe: "BARR" }, "Cuisine"),
    ];
    const ids = (recherche: string) =>
      filtrerARemettre(ecussons, { groupe: TOUS, recherche }).map(
        ({ id }) => id,
      );

    expect(ids("alice")).toEqual(["1"]);
    expect(ids("cuis")).toEqual(["2"]);
    expect(ids("zzz")).toEqual([]);
  });
});
