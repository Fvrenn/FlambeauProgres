import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const RACINE_SRC = join(process.cwd(), "src");
const BALISE_MAIN = /<main[\s>]|"main"/;

const FICHIERS_QUI_POSENT_UN_MAIN = [
  "app/(app)/AppClientLayout.tsx",
  "app/unauthorized/page.tsx",
  "components/ui/ecran-message.tsx",
];

function fichiersAvecUnMain(): string[] {
  return readdirSync(RACINE_SRC, { recursive: true, encoding: "utf8" })
    .filter((fichier) => /\.tsx$/.test(fichier))
    .map((fichier) => fichier.replaceAll("\\", "/"))
    .filter((fichier) =>
      BALISE_MAIN.test(readFileSync(join(RACINE_SRC, fichier), "utf8")),
    )
    .sort();
}

describe("une page n'a qu'une balise <main>", () => {
  it("seuls l'enveloppe de l'app, les écrans pleins et /unauthorized en posent une ; le layout racine n'en pose pas", () => {
    expect(fichiersAvecUnMain()).toEqual(FICHIERS_QUI_POSENT_UN_MAIN);
  });
});
