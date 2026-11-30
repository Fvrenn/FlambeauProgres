import { describe, it, expect } from "vitest";

import { estEtapeAObtenir } from "@/lib/parcours";
import { FILTRE_ETAPES_A_OBTENIR } from "@/services/etape-filtres.service";

describe("FILTRE_ETAPES_A_OBTENIR", () => {
  it("couvre les étapes 2 et 3, pas les jalons", () => {
    expect(FILTRE_ETAPES_A_OBTENIR).toEqual({
      type: { in: ["ETAPE2", "ETAPE3"] },
    });
  });

  it("retient les mêmes types que le prédicat estEtapeAObtenir", () => {
    for (const type of ["JALON", "ETAPE2", "ETAPE3"] as const) {
      expect(FILTRE_ETAPES_A_OBTENIR.type.in.includes(type)).toBe(
        estEtapeAObtenir({ type }),
      );
    }
  });
});
