import type { ValidationEvent } from "@/lib/analytics";

import { describe, it, expect } from "vitest";

import {
  agregerParEtape,
  agregerParReferent,
  calculerKpis,
  construireJournal,
  debutPeriode,
  filtrerJournal,
  parsePeriode,
  trierJournal,
  versCsv,
} from "@/lib/analytics";

function evenement(surcharge: Partial<ValidationEvent> = {}): ValidationEvent {
  return {
    id: "e1",
    type: "REALISATION",
    date: new Date("2026-07-01T10:00:00Z"),
    referentId: "ref1",
    referentName: "Martin",
    referentRole: "REFERENT",
    chefId: "c1",
    chefName: "Chef A",
    etapeId: "et1",
    etapeName: "Cuisine",
    etapeNiveau: 2,
    objet: "3.2 - Cuisiner",
    justificationId: "j1",
    ...surcharge,
  };
}

describe("parsePeriode / debutPeriode", () => {
  it("retombe sur « tout » pour une valeur inconnue", () => {
    expect(parsePeriode(undefined)).toBe("tout");
    expect(parsePeriode("nimporte")).toBe("tout");
    expect(parsePeriode("30j")).toBe("30j");
  });

  it("ne borne pas la période « tout »", () => {
    expect(debutPeriode("tout", new Date("2026-08-01T00:00:00Z"))).toBeNull();
  });

  it("recule du bon nombre de jours", () => {
    const debut = debutPeriode("30j", new Date("2026-08-01T00:00:00Z"));

    expect(debut?.toISOString()).toBe("2026-07-02T00:00:00.000Z");
  });
});

describe("construireJournal", () => {
  const lundi = new Date("2026-09-28T10:00:00Z");
  const mardi = new Date("2026-09-29T10:00:00Z");
  const validation = {
    valideeAt: lundi,
    valideeParId: "r1",
    valideePar: { name: "Référent", role: "REFERENT" as const },
    chefId: "c1",
    chef: { name: "Chef" },
    etapeId: "e1",
    etape: { name: "Cuisine", niveau: 2 },
  };

  it("range les réalisations et les étapes du plus récent au plus ancien", () => {
    const journal = construireJournal({
      realisations: [
        {
          ...validation,
          id: "j1",
          objectif: { code: "R1", description: "Un repas" },
        },
      ],
      statutsValides: [{ ...validation, id: "s1", valideeAt: mardi }],
    });

    expect(journal.map(({ id }) => id)).toEqual(["e-s1", "r-j1"]);
  });

  it("nomme l'objet d'une réalisation par son code et sa description, et rattache la justification", () => {
    const [realisation] = construireJournal({
      realisations: [
        {
          ...validation,
          id: "j1",
          objectif: { code: "R1", description: "Un repas" },
        },
      ],
      statutsValides: [],
    });

    expect(realisation).toMatchObject({
      type: "REALISATION",
      objet: "R1 - Un repas",
      justificationId: "j1",
      etapeNiveau: 2,
    });
  });

  it("n'attache aucune justification à une étape validée", () => {
    const [etape] = construireJournal({
      realisations: [],
      statutsValides: [{ ...validation, id: "s1" }],
    });

    expect(etape).toMatchObject({
      type: "ETAPE",
      objet: "Étape validée",
      justificationId: null,
    });
  });

  it("garde une validation dont le valideur est inconnu, avec une date neutre", () => {
    const [inconnue] = construireJournal({
      realisations: [],
      statutsValides: [
        {
          ...validation,
          id: "s1",
          valideeAt: null,
          valideeParId: null,
          valideePar: null,
        },
      ],
    });

    expect(inconnue).toMatchObject({
      date: new Date(0),
      referentId: "",
      referentName: "Inconnu",
      referentRole: "REFERENT",
    });
  });
});

describe("agregerParReferent", () => {
  it("compte les validations par référent, trié par volume", () => {
    const stats = agregerParReferent([
      evenement({ id: "a" }),
      evenement({ id: "b", type: "ETAPE" }),
      evenement({ id: "c", referentId: "ref2", referentName: "Claire" }),
    ]);

    expect(stats).toEqual([
      { id: "ref1", label: "Martin", total: 2 },
      { id: "ref2", label: "Claire", total: 1 },
    ]);
  });

  it("départage les ex aequo par ordre alphabétique", () => {
    const stats = agregerParReferent([
      evenement({ id: "a", referentId: "ref2", referentName: "Zoé" }),
      evenement({ id: "b", referentId: "ref1", referentName: "Alice" }),
    ]);

    expect(stats.map((stat) => stat.label)).toEqual(["Alice", "Zoé"]);
  });

  it("renvoie une liste vide sans évènement", () => {
    expect(agregerParReferent([])).toEqual([]);
  });
});

describe("agregerParEtape", () => {
  it("compte les validations par étape, trié par volume", () => {
    const stats = agregerParEtape([
      evenement({ id: "a" }),
      evenement({ id: "b", etapeId: "et2", etapeName: "Nature" }),
      evenement({ id: "c", etapeId: "et2", etapeName: "Nature" }),
    ]);

    expect(stats).toEqual([
      { id: "et2", label: "Nature", total: 2 },
      { id: "et1", label: "Cuisine", total: 1 },
    ]);
  });
});

describe("calculerKpis", () => {
  it("résume la période sans doublonner chefs, étapes ni référents", () => {
    const kpis = calculerKpis([
      evenement({ id: "a" }),
      evenement({ id: "b", chefId: "c2", chefName: "Chef B" }),
      evenement({
        id: "c",
        type: "ETAPE",
        referentId: "ref2",
        referentName: "Claire",
        etapeId: "et2",
        etapeName: "Nature",
      }),
    ]);

    expect(kpis).toEqual({
      total: 3,
      realisations: 2,
      etapesValidees: 1,
      referentsActifs: 2,
      chefsConcernes: 2,
      etapesConcernees: 2,
    });
  });

  it("renvoie des compteurs à zéro sans donnée", () => {
    expect(calculerKpis([])).toEqual({
      total: 0,
      realisations: 0,
      etapesValidees: 0,
      referentsActifs: 0,
      chefsConcernes: 0,
      etapesConcernees: 0,
    });
  });
});

describe("versCsv", () => {
  const evenement = {
    id: "r-1",
    type: "REALISATION" as const,
    date: new Date("2026-09-01T10:00:00.000Z"),
    referentId: "ref1",
    referentName: "Référent",
    referentRole: "REFERENT" as const,
    chefId: "c1",
    chefName: "Jean",
    etapeId: "e1",
    etapeName: "Cuisine",
    etapeNiveau: 2,
    objet: 'H1 - Dire "bonjour"',
    justificationId: "j1",
  };

  it("sépare par des points-virgules et double les guillemets", () => {
    const [, ligne] = versCsv([evenement]).split("\r\n");

    expect(ligne).toBe(
      '"2026-09-01T10:00:00.000Z";"REALISATION";"Référent";"REFERENT";"Jean";"Cuisine";"H1 - Dire ""bonjour"""',
    );
  });

  it("empêche Excel d'interpréter une valeur comme une formule", () => {
    const [, ligne] = versCsv([
      { ...evenement, chefName: '=HYPERLINK("http://x")' },
    ]).split("\r\n");

    expect(ligne).toContain(`"'=HYPERLINK(""http://x"")"`);
  });
});

describe("filtrerJournal", () => {
  const evenements = [
    evenement({ id: "r1", type: "REALISATION", chefName: "Alice" }),
    evenement({
      id: "e1",
      type: "ETAPE",
      chefName: "Bob",
      etapeName: "Nature",
    }),
    evenement({
      id: "r2",
      type: "REALISATION",
      objet: "N3 - Reconnaître des arbres",
    }),
  ];
  const ids = (filtre: Parameters<typeof filtrerJournal>[1]) =>
    filtrerJournal(evenements, filtre).map(({ id }) => id);

  it("sans filtre : garde tout, dans l'ordre reçu", () => {
    expect(ids({ recherche: "", type: "TOUT" })).toEqual(["r1", "e1", "r2"]);
  });

  it("filtre sur le type", () => {
    expect(ids({ recherche: "", type: "ETAPE" })).toEqual(["e1"]);
  });

  it("la recherche porte sur le référent, le chef, l'étape et l'objet, sans tenir compte de la casse", () => {
    expect(ids({ recherche: " martin ", type: "TOUT" })).toEqual([
      "r1",
      "e1",
      "r2",
    ]);
    expect(ids({ recherche: "BOB", type: "TOUT" })).toEqual(["e1"]);
    expect(ids({ recherche: "nature", type: "TOUT" })).toEqual(["e1"]);
    expect(ids({ recherche: "arbres", type: "TOUT" })).toEqual(["r2"]);
  });

  it("combine le type et la recherche", () => {
    expect(ids({ recherche: "bob", type: "REALISATION" })).toEqual([]);
  });
});

describe("trierJournal", () => {
  const evenements = [
    evenement({
      id: "b",
      date: new Date("2026-07-02T10:00:00Z"),
      chefName: "Bob",
    }),
    evenement({
      id: "a",
      date: new Date("2026-07-01T10:00:00Z"),
      chefName: "Alice",
    }),
    evenement({
      id: "c",
      date: new Date("2026-07-03T10:00:00Z"),
      chefName: "Chloé",
    }),
  ];

  it("trie sur la date, du plus ancien au plus récent puis l'inverse", () => {
    expect(
      trierJournal(evenements, "date", "ascending").map(({ id }) => id),
    ).toEqual(["a", "b", "c"]);
    expect(
      trierJournal(evenements, "date", "descending").map(({ id }) => id),
    ).toEqual(["c", "b", "a"]);
  });

  it("trie un texte selon l'ordre alphabétique", () => {
    expect(
      trierJournal(evenements, "chefName", "ascending").map(({ id }) => id),
    ).toEqual(["a", "b", "c"]);
  });

  it("ne modifie pas la liste d'origine", () => {
    trierJournal(evenements, "date", "ascending");

    expect(evenements.map(({ id }) => id)).toEqual(["b", "a", "c"]);
  });
});
