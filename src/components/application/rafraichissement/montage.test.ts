import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const RACINE_SRC = join(process.cwd(), "src");
const LAYOUT_DE_L_APP = join("app", "(app)", "AppClientLayout.tsx");
const COMPOSANT = join(
  "components",
  "application",
  "rafraichissement",
  "RafraichirALaNavigation.tsx",
);

function sourcesDeProduction(): { chemin: string; texte: string }[] {
  return readdirSync(RACINE_SRC, { recursive: true, encoding: "utf8" })
    .filter(
      (fichier) => /\.tsx?$/.test(fichier) && !/\.test\.tsx?$/.test(fichier),
    )
    .map((fichier) => ({
      chemin: fichier,
      texte: readFileSync(join(RACINE_SRC, fichier), "utf8"),
    }));
}

function fichiersQuiMentionnent(motif: string): string[] {
  return sourcesDeProduction()
    .filter(({ texte }) => texte.includes(motif))
    .map(({ chemin }) => chemin);
}

describe("le rafraîchissement d'un écran déjà affiché appartient au socle", () => {
  it("ADR-0007 cas 21 : seul le layout client de l'app monte le mécanisme", () => {
    expect(fichiersQuiMentionnent("<RafraichirALaNavigation").sort()).toEqual([
      LAYOUT_DE_L_APP,
    ]);
  });

  it("ADR-0007 cas 21 : aucun fichier hors du composant et du layout ne l'importe", () => {
    expect(
      fichiersQuiMentionnent("rafraichissement/RafraichirALaNavigation").sort(),
    ).toEqual([LAYOUT_DE_L_APP]);
    expect(fichiersQuiMentionnent("RafraichirALaNavigation").sort()).toEqual(
      [COMPOSANT, LAYOUT_DE_L_APP].sort(),
    );
  });

  it("ADR-0007 cas 21 : le layout des pages rend le layout client qui monte le mécanisme", () => {
    const layout = sourcesDeProduction().find(
      ({ chemin }) => chemin === join("app", "(app)", "layout.tsx"),
    );

    expect(layout?.texte).toContain("<AppClientLayout");
  });

  it("ADR-0007 décision 2 : plus aucune sonde de notification", () => {
    expect(fichiersQuiMentionnent("RafraichissementSurNotification")).toEqual(
      [],
    );
    expect(fichiersQuiMentionnent("RafraichissementArrierePlan")).toEqual([]);
  });

  it("ADR-0007 décision 2 : le seul rechargement périodique de données est celui du fil de discussion", () => {
    const rechargements = sourcesDeProduction()
      .filter(({ texte }) => texte.includes("setInterval("))
      .filter(
        ({ texte }) =>
          texte.includes("router.refresh(") || texte.includes("@/actions/"),
      )
      .map(({ chemin }) => chemin);

    expect(rechargements).toEqual([
      join("components", "discussion", "useDiscussionThread.ts"),
    ]);
  });
});
