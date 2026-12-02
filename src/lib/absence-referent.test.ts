import { describe, expect, it } from "vitest";

import {
  dateLimiteDAbsence,
  DELAI_ABSENCE_REFERENT_MOIS,
  moisEntiersEcoules,
} from "./absence-referent";

describe("DELAI_ABSENCE_REFERENT_MOIS", () => {
  it("ADR-0008 décision 3 : un référent est signalé après six mois sans connexion", () => {
    expect(DELAI_ABSENCE_REFERENT_MOIS).toBe(6);
  });
});

describe("dateLimiteDAbsence", () => {
  it("recule de six mois à jour égal", () => {
    expect(
      dateLimiteDAbsence(new Date("2026-12-02T10:30:00.000Z")).toISOString(),
    ).toBe("2026-06-02T10:30:00.000Z");
  });

  it("recule sur l'année précédente", () => {
    expect(
      dateLimiteDAbsence(new Date("2026-03-15T00:00:00.000Z")).toISOString(),
    ).toBe("2025-09-15T00:00:00.000Z");
  });

  it("garde le dernier jour du mois quand le mois visé est plus court", () => {
    expect(
      dateLimiteDAbsence(new Date("2026-08-31T00:00:00.000Z")).toISOString(),
    ).toBe("2026-02-28T00:00:00.000Z");
  });
});

describe("moisEntiersEcoules", () => {
  const maintenant = new Date("2026-12-02T00:00:00.000Z");

  it("compte les mois pleins écoulés", () => {
    expect(
      moisEntiersEcoules(new Date("2026-04-02T00:00:00.000Z"), maintenant),
    ).toBe(8);
  });

  it("ne compte pas le mois en cours tant que le jour n'est pas atteint", () => {
    expect(
      moisEntiersEcoules(new Date("2026-04-03T00:00:00.000Z"), maintenant),
    ).toBe(7);
  });

  it("compte six mois pile à la date limite", () => {
    expect(moisEntiersEcoules(dateLimiteDAbsence(maintenant), maintenant)).toBe(
      DELAI_ABSENCE_REFERENT_MOIS,
    );
  });

  it("traverse un changement d'année", () => {
    expect(
      moisEntiersEcoules(new Date("2025-10-20T00:00:00.000Z"), maintenant),
    ).toBe(13);
  });
});
