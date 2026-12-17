import { describe, it, expect } from "vitest";

import { cibleDuLien } from "@/lib/lien-profond";

const etapes = [
  { id: "e1", objectifs: [{ id: "o1", justifications: [{ id: "j1" }] }] },
  {
    id: "e2",
    objectifs: [
      { id: "o2", justifications: [] },
      { id: "o3", justifications: [{ id: "j3" }] },
    ],
  },
];

describe("cibleDuLien", () => {
  it("ouvre l'étape demandée par ?etape= (email de l'étape validée, page Progression)", () => {
    expect(cibleDuLien(etapes, { etape: "e2" })).toEqual({
      etapeId: "e2",
      objectifId: null,
      justificationId: null,
    });
  });

  it("ouvre l'objectif et l'étape de la justification demandée par ?justification=", () => {
    expect(cibleDuLien(etapes, { justification: "j3" })).toEqual({
      etapeId: "e2",
      objectifId: "o3",
      justificationId: "j3",
    });
  });

  it("préfère la justification à l'étape quand les deux sont demandées", () => {
    expect(cibleDuLien(etapes, { etape: "e1", justification: "j3" })).toEqual({
      etapeId: "e2",
      objectifId: "o3",
      justificationId: "j3",
    });
  });

  it("n'ouvre rien quand l'étape est inconnue du chef", () => {
    expect(cibleDuLien(etapes, { etape: "absente" })).toEqual({
      etapeId: null,
      objectifId: null,
      justificationId: null,
    });
  });

  it("n'ouvre rien pour une justification inconnue, mais garde l'étape demandée avec elle", () => {
    expect(
      cibleDuLien(etapes, { etape: "e1", justification: "inconnue" }),
    ).toEqual({ etapeId: "e1", objectifId: null, justificationId: null });
  });

  it("n'ouvre rien sans paramètre", () => {
    expect(cibleDuLien(etapes, {})).toEqual({
      etapeId: null,
      objectifId: null,
      justificationId: null,
    });
  });
});
