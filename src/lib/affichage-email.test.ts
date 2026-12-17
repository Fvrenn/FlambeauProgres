import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const RACINE_SRC = join(process.cwd(), "src");
const DONNEES_DE_RECHERCHE = /\bchefEmail:/;

function composantsDeProduction(): { chemin: string; lignes: string[] }[] {
  return readdirSync(RACINE_SRC, { recursive: true, encoding: "utf8" })
    .filter((fichier) => /\.tsx$/.test(fichier))
    .map((fichier) => ({
      chemin: fichier,
      lignes: readFileSync(join(RACINE_SRC, fichier), "utf8").split("\n"),
    }));
}

describe("l'adresse d'une personne s'affiche par libelleEmail", () => {
  it("ADR-0008 ligne 29 : aucun composant n'affiche une adresse sans passer par libelleEmail, hors données de recherche des tableaux", () => {
    const sansLibelle = composantsDeProduction().flatMap(({ chemin, lignes }) =>
      lignes
        .map((ligne, index) => ({ ligne, numero: index + 1 }))
        .filter(({ ligne }) => /\.email\b/.test(ligne))
        .filter(
          ({ ligne }) =>
            !ligne.includes("libelleEmail(") &&
            !DONNEES_DE_RECHERCHE.test(ligne),
        )
        .map(({ numero }) => `${chemin}:${numero}`),
    );

    expect(sansLibelle).toEqual([]);
  });

  it("ADR-0008 ligne 29 : la règle voit bien les composants qui lisent une adresse, elle n'est pas vide", () => {
    const lisentUneAdresse = composantsDeProduction().filter(({ lignes }) =>
      lignes.some((ligne) => ligne.includes("libelleEmail(")),
    );

    expect(lisentUneAdresse.length).toBeGreaterThanOrEqual(7);
  });
});
