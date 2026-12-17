import type { StatutJustification } from "@prisma/client";

import { describe, it, expect } from "vitest";

import {
  retraitPossible,
  messageDejaValidee,
  messageNonSoumise,
  refusDeStatutDeDepart,
} from "@/lib/statut-de-depart";

describe("refusDeStatutDeDepart", () => {
  it.each<StatutJustification>(["SOUMISE", "DEMANDE_PRECISION"])(
    "ne refuse pas une justification %s : elle attend un évaluateur",
    (statut) => {
      expect(refusDeStatutDeDepart(statut, "REALISATION")).toBeNull();
      expect(refusDeStatutDeDepart(statut, "COMPETENCE")).toBeNull();
    },
  );

  it.each<StatutJustification>(["VALIDEE", "AUTO_VALIDEE"])(
    "dit qu'une justification %s est déjà validée, avec le mot du type",
    (statut) => {
      expect(refusDeStatutDeDepart(statut, "REALISATION")).toBe(
        messageDejaValidee("REALISATION"),
      );
      expect(refusDeStatutDeDepart(statut, "COMPETENCE")).toBe(
        messageDejaValidee("COMPETENCE"),
      );
    },
  );

  it("dit qu'une justification retirée par le chef n'est pas soumise", () => {
    expect(refusDeStatutDeDepart("BROUILLON", "REALISATION")).toBe(
      messageNonSoumise("REALISATION"),
    );
    expect(refusDeStatutDeDepart("BROUILLON", "COMPETENCE")).toBe(
      messageNonSoumise("COMPETENCE"),
    );
  });

  it("n'écrit pas la même phrase pour une réalisation et une compétence", () => {
    expect(messageDejaValidee("REALISATION")).not.toBe(
      messageDejaValidee("COMPETENCE"),
    );
    expect(messageNonSoumise("REALISATION")).not.toBe(
      messageNonSoumise("COMPETENCE"),
    );
  });
});

it.each([
  ["SOUMISE", "soumission"],
  ["DEMANDE_PRECISION", "soumission"],
  ["AUTO_VALIDEE", "auto-validation"],
  ["VALIDEE", null],
  ["BROUILLON", null],
  [null, null],
] as const)(
  "retrait pour le statut %s avant et après validation de l'étape",
  (statut, attendu) => {
    expect(retraitPossible(statut, false)).toBe(attendu);
    expect(retraitPossible(statut, true)).toBeNull();
  },
);
