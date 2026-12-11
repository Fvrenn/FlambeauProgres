import { describe, expect, it } from "vitest";

import {
  LIGNES_MAX,
  REQUETES_HAUTEUR,
  lignesSelonHauteur,
} from "./carrousel-ecussons";

const HAUTEUR_900 = "(min-height: 900px)";
const HAUTEUR_780 = "(min-height: 780px)";

describe("lignesSelonHauteur", () => {
  it("donne 4 lignes quand la fenêtre fait au moins 900 px de haut", () => {
    expect(lignesSelonHauteur(() => true)).toBe(LIGNES_MAX);
    expect(lignesSelonHauteur((requete) => requete === HAUTEUR_900)).toBe(
      LIGNES_MAX,
    );
  });

  it("donne 3 lignes entre 780 et 900 px", () => {
    expect(lignesSelonHauteur((requete) => requete === HAUTEUR_780)).toBe(3);
  });

  it("donne 2 lignes sous 780 px", () => {
    expect(lignesSelonHauteur(() => false)).toBe(2);
  });

  it("le premier rendu, avant de connaître la fenêtre, montre le plus de lignes", () => {
    expect(LIGNES_MAX).toBe(4);
  });
});

describe("REQUETES_HAUTEUR", () => {
  it("liste exactement les requêtes que lignesSelonHauteur interroge", () => {
    const interrogees: string[] = [];

    lignesSelonHauteur((requete) => {
      interrogees.push(requete);

      return false;
    });

    expect(interrogees).toEqual(REQUETES_HAUTEUR);
    expect(REQUETES_HAUTEUR).toEqual([HAUTEUR_900, HAUTEUR_780]);
  });
});
