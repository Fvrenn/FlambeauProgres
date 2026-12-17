import { expect, it } from "vitest";

import {
  lireNiveauVu,
  niveauAvantCelebration,
  passantACelebrer,
} from "@/lib/celebration-passant";

it("ignore une mémoire absente ou corrompue et reconnaît le niveau zéro", () => {
  for (const texte of [null, "", "null", "-1", "4", "[1]", "1.5"]) {
    expect(lireNiveauVu(texte)).toBeNull();
  }
  for (const niveau of [0, 1, 2, 3])
    expect(lireNiveauVu(String(niveau))).toBe(niveau);
});
it("ne rejoue rien au premier affichage, après un retrait ou à niveau constant", () => {
  expect(passantACelebrer(3, null, false)).toBeNull();
  expect(passantACelebrer(1, 2, false)).toBeNull();
  expect(passantACelebrer(0, 0, false)).toBeNull();
  expect(passantACelebrer(2, 2, false)).toBeNull();
});
it("célèbre le niveau le plus élevé si plusieurs ont été franchis", () => {
  expect(passantACelebrer(3, 0, false)).toBe(3);
});
it.each([1, 2, 3] as const)(
  "prépare l’aperçu précédant le passant %i et respecte la réduction des animations",
  (niveau) => {
    const avant = niveauAvantCelebration(niveau);

    expect(avant).toBe(niveau - 1);
    expect(passantACelebrer(niveau, avant, false)).toBe(niveau);
    expect(passantACelebrer(niveau, avant, true)).toBeNull();
  },
);
