import { existsSync } from "node:fs";

import { describe, it, expect } from "vitest";

import { cheminApercuChemise } from "@/lib/apercu-chemise";

describe("cheminApercuChemise", () => {
  it("nomme l’aperçu d’après le format, la branche et le niveau", () => {
    expect(cheminApercuChemise("telephone", "PF")).toBe(
      "/chemise/apercu-telephone-pf.webp",
    );
    expect(cheminApercuChemise("ordinateur", null)).toBe(
      "/chemise/apercu-ordinateur-sans-branche.webp",
    );
    expect(cheminApercuChemise("ordinateur", "F", 1)).toBe(
      "/chemise/apercu-ordinateur-f-etape1.webp",
    );
    expect(cheminApercuChemise("telephone", null, 2)).toBe(
      "/chemise/apercu-telephone-sans-branche-etape2.webp",
    );
    expect(cheminApercuChemise("telephone", "PF", 3)).toBe(
      "/chemise/apercu-telephone-pf-etape3.webp",
    );
  });
  it("dispose des 24 aperçus attendus", () => {
    for (const format of ["telephone", "ordinateur"] as const) {
      for (const branche of ["F", "PF", null] as const) {
        for (const niveau of [0, 1, 2, 3] as const) {
          const chemin = cheminApercuChemise(format, branche, niveau);

          expect(existsSync("public" + chemin), chemin).toBe(true);
        }
      }
    }
  });
});
