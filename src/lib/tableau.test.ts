import { describe, expect, it } from "vitest";

import { filtrerParTexte, trierParColonne } from "@/lib/tableau";

describe("filtrerParTexte", () => {
  const lignes = [
    { id: "cmw3v53va", name: "Branche Flambeaux", _count: { objectifs: 9 } },
    { id: "etape_3a_2b", name: "Expert Nature", _count: { objectifs: 5 } },
  ];

  it("sans terme : garde toutes les lignes", () => {
    expect(filtrerParTexte(lignes, "")).toEqual(lignes);
  });

  it("ne tient pas compte de la casse", () => {
    expect(filtrerParTexte(lignes, "NATURE")).toEqual([lignes[1]]);
  });

  it("cherche aussi dans les champs que l'écran n'affiche pas, comme l'écran d'origine (identifiant interne)", () => {
    expect(filtrerParTexte(lignes, "etape_3a")).toEqual([lignes[1]]);
  });

  it("ne trouve rien quand aucune valeur ne contient le terme", () => {
    expect(filtrerParTexte(lignes, "zzzz")).toEqual([]);
  });
});

describe("trierParColonne", () => {
  const lignes = [
    { id: "b", code: "B2" },
    { id: "a", code: "B10" },
    { id: "c", code: "B1" },
  ];

  it("trie en ordre croissant sans modifier la liste d'origine", () => {
    expect(
      trierParColonne(lignes, "id", "ascending").map(({ id }) => id),
    ).toEqual(["a", "b", "c"]);
    expect(lignes.map(({ id }) => id)).toEqual(["b", "a", "c"]);
  });

  it("trie en ordre décroissant", () => {
    expect(
      trierParColonne(lignes, "id", "descending").map(({ id }) => id),
    ).toEqual(["c", "b", "a"]);
  });

  it("compare les textes caractère par caractère (B10 avant B2), comme l'écran d'origine", () => {
    expect(
      trierParColonne(lignes, "code", "ascending").map(({ code }) => code),
    ).toEqual(["B1", "B10", "B2"]);
  });

  it("ne trie rien sur une colonne qui n'est pas un champ de la ligne, comme l'écran d'origine", () => {
    expect(
      trierParColonne(lignes, "utilisateur", "ascending").map(({ id }) => id),
    ).toEqual(["b", "a", "c"]);
  });
});
