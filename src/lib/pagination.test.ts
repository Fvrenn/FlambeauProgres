import { describe, it, expect } from "vitest";

import { decouperEnPages, extrairePage } from "@/lib/pagination";

describe("decouperEnPages", () => {
  it("remplit les pages dans l'ordre et laisse le reste sur la dernière", () => {
    expect(decouperEnPages([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("tient sur une seule page quand il y a moins d'éléments que la taille", () => {
    expect(decouperEnPages([1, 2], 12)).toEqual([[1, 2]]);
  });

  it("ne crée aucune page sans élément", () => {
    expect(decouperEnPages([], 12)).toEqual([]);
  });
});

describe("extrairePage", () => {
  it("renvoie la page demandée et le nombre de pages", () => {
    expect(extrairePage([1, 2, 3, 4, 5], 2, 2)).toEqual({
      lignes: [3, 4],
      pageCourante: 2,
      nombreDePages: 3,
    });
  });

  it("laisse le reste sur la dernière page", () => {
    expect(extrairePage([1, 2, 3, 4, 5], 3, 2).lignes).toEqual([5]);
  });

  it("ramène une page au-delà de la dernière sur la dernière (une recherche réduit la liste)", () => {
    expect(extrairePage([1, 2, 3], 9, 2)).toEqual({
      lignes: [3],
      pageCourante: 2,
      nombreDePages: 2,
    });
  });

  it("garde une page, vide, quand il n'y a aucun élément", () => {
    expect(extrairePage([], 1, 15)).toEqual({
      lignes: [],
      pageCourante: 1,
      nombreDePages: 1,
    });
  });
});
