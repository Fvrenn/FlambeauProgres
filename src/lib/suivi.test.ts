import { describe, it, expect } from "vitest";

import {
  comparerGroupes,
  joursDepuis,
  lignesEnAttente,
  parGroupe,
  SANS_GROUPE,
  syntheseParEtape,
  versCsvARemettre,
} from "@/lib/suivi";
import { emailProvisoire } from "@/lib/email-provisoire";

const MAINTENANT = new Date("2026-11-05T12:00:00Z");

describe("joursDepuis", () => {
  it("compte les jours entiers écoulés", () => {
    expect(
      joursDepuis(
        new Date("2026-11-01T10:00:00Z"),
        new Date("2026-11-05T09:00:00Z"),
      ),
    ).toBe(3);
  });

  it("ne renvoie jamais de durée négative", () => {
    expect(
      joursDepuis(
        new Date("2026-11-06T10:00:00Z"),
        new Date("2026-11-05T09:00:00Z"),
      ),
    ).toBe(0);
  });
});

describe("syntheseParEtape", () => {
  const etapes = [
    { id: "e1", name: "Cuisine", niveau: 2, type: "ETAPE2" as const },
    { id: "e2", name: "Nature", niveau: 2, type: "ETAPE2" as const },
    { id: "e3", name: "Formateur", niveau: 3, type: "ETAPE3" as const },
  ];

  it("compte chaque élément en attente sur son étape", () => {
    expect(
      syntheseParEtape(etapes, {
        aEvaluer: [{ etape: { id: "e1" } }, { etape: { id: "e1" } }],
        enAttenteDuChef: [{ etape: { id: "e3" } }],
        aValider: [{ etape: { id: "e1" } }],
      }),
    ).toEqual([
      { ...etapes[0], aEvaluer: 2, enAttenteDuChef: 0, aValider: 1 },
      { ...etapes[2], aEvaluer: 0, enAttenteDuChef: 1, aValider: 0 },
    ]);
  });

  it("n'affiche pas les étapes sans rien en attente", () => {
    expect(
      syntheseParEtape(etapes, {
        aEvaluer: [],
        enAttenteDuChef: [],
        aValider: [],
      }),
    ).toEqual([]);
  });
});

describe("parGroupe", () => {
  const ligne = (nom: string, groupe: string | null) => ({
    nom,
    chef: { groupe },
  });

  it("trie les groupes et place les chefs sans groupe à la fin", () => {
    const groupes = parGroupe([
      ligne("a", "COLMAR"),
      ligne("b", null),
      ligne("c", "BARR"),
      ligne("d", "COLMAR"),
      ligne("e", "  "),
    ]);

    expect(groupes.map(([groupe]) => groupe)).toEqual([
      "BARR",
      "COLMAR",
      SANS_GROUPE,
    ]);
    expect(groupes[1][1].map(({ nom }) => nom)).toEqual(["a", "d"]);
    expect(groupes[2][1].map(({ nom }) => nom)).toEqual(["b", "e"]);
  });
});

describe("versCsvARemettre", () => {
  it("ADR-0008 ligne 29 : la colonne Email d'un chef à adresse provisoire dit « Adresse en attente de vérification », jamais l'adresse inventée", () => {
    const csv = versCsvARemettre([
      {
        id: "s1",
        valideeAt: null,
        chef: { name: "Romane", email: emailProvisoire(20), groupe: "COLMAR" },
        etape: { name: "Cuisine" },
        valideePar: null,
      },
    ]);

    expect(csv).toContain("Adresse en attente de vérification");
    expect(csv).not.toContain("attente-20");
  });

  it("liste les écussons groupe par groupe, prêts pour un tableur", () => {
    const csv = versCsvARemettre([
      {
        id: "s1",
        valideeAt: new Date("2026-10-12T08:00:00Z"),
        chef: { name: "Jean", email: "jean@x.fr", groupe: "COLMAR" },
        etape: { name: "Cuisine" },
        valideePar: { name: "Martin" },
      },
      {
        id: "s2",
        valideeAt: null,
        chef: { name: "=Paul", email: "paul@x.fr", groupe: null },
        etape: { name: "Nature" },
        valideePar: null,
      },
    ]).split("\r\n");

    expect(csv[0]).toBe(
      '"Groupe";"Chef";"Email";"Écusson";"Valide le";"Valide par"',
    );
    expect(csv[1]).toBe(
      '"COLMAR";"Jean";"jean@x.fr";"Cuisine";"2026-10-12";"Martin"',
    );
    expect(csv[2]).toBe(`"${SANS_GROUPE}";"'=Paul";"paul@x.fr";"Nature";"";""`);
  });
});

describe("lignesEnAttente", () => {
  const chef = {
    id: "c1",
    name: "Jean",
    email: "jean@x.fr",
    image: null,
    groupe: "COLMAR",
  };
  const cuisine = {
    id: "e2",
    name: "Cuisine",
    niveau: 2,
    type: "ETAPE2" as const,
  };
  const formateur = {
    id: "e3",
    name: "Formateur",
    niveau: 3,
    type: "ETAPE3" as const,
  };
  const justification = (
    id: string,
    etape: typeof cuisine | typeof formateur,
  ) => ({
    id,
    soumiseAt: new Date("2026-11-01T10:00:00Z"),
    updatedAt: new Date("2026-11-03T10:00:00Z"),
    chef,
    etape,
    objectif: { code: "C1", description: "Cuisiner" },
  });
  const enAttente = {
    aEvaluer: [justification("j1", cuisine)],
    enAttenteDuChef: [justification("j2", formateur)],
    aValider: [{ chef, etape: formateur }],
  };

  it("réunit les trois listes avec leur ancienneté", () => {
    const lignes = lignesEnAttente(enAttente, "referent", MAINTENANT);

    expect(
      lignes.map(({ type, objet, jours }) => [type, objet, jours]),
    ).toEqual([
      ["a-evaluer", "C1 - Cuisiner", 4],
      ["attente-chef", "C1 - Cuisiner", 2],
      ["a-valider", "Dossier complet", null],
    ]);
  });

  it("donne au référent un lien vers chaque élément de ses étapes", () => {
    expect(lignesEnAttente(enAttente, "referent", MAINTENANT)[0].lien).toBe(
      "/referent/dashboard?etapeId=e2&justification=j1",
    );
  });

  it("ouvre une Étape 3 dans l'espace de l'encadrement, et une Étape 2 dans l'espace Référent", () => {
    const lignes = lignesEnAttente(enAttente, "coordination", MAINTENANT);

    expect(lignes.map(({ lien }) => lien)).toEqual([
      "/referent/dashboard?etapeId=e2&justification=j1",
      "/coordination/validations?justification=j2",
      "/coordination/dossier?chefId=c1&etapeId=e3",
    ]);
  });
});

describe("lignesEnAttente — ADR-0004 cas 7 : une Étape 2 vue de la Commission et de la Coordination", () => {
  const chef = {
    id: "c1",
    name: "Jean",
    email: "jean@x.fr",
    image: null,
    groupe: null,
  };
  const cuisine = {
    id: "e2",
    name: "Cuisine",
    niveau: 2,
    type: "ETAPE2" as const,
  };
  const justification = (id: string) => ({
    id,
    soumiseAt: new Date("2026-11-01T10:00:00Z"),
    updatedAt: new Date("2026-11-03T10:00:00Z"),
    chef,
    etape: cuisine,
    objectif: { code: "C1", description: "Cuisiner" },
  });
  const uneLigneDeChaqueSorte = {
    aEvaluer: [justification("j1")],
    enAttenteDuChef: [justification("j2")],
    aValider: [{ chef, etape: cuisine }],
  };

  const liensVersLEspaceReferent = [
    "/referent/dashboard?etapeId=e2&justification=j1",
    "/referent/dashboard?etapeId=e2&justification=j2",
    "/referent/revision?chefId=c1&etapeId=e2",
  ];

  it.each([
    [38, "commission"],
    [39, "coordination"],
  ] as const)(
    "ADR-0001 ligne %s : montre les trois sortes de lignes d'une Étape 2 dans l'espace %s, avec un lien vers l'espace Référent où elle s'ouvre en lecture seule",
    (_ligne, espace) => {
      const lignes = lignesEnAttente(uneLigneDeChaqueSorte, espace, MAINTENANT);

      expect(lignes.map(({ type }) => type)).toEqual([
        "a-evaluer",
        "attente-chef",
        "a-valider",
      ]);
      expect(lignes.map(({ lien }) => lien)).toEqual(liensVersLEspaceReferent);
    },
  );

  it("mène le référent de cette Étape 2 vers les mêmes pages", () => {
    const lignes = lignesEnAttente(
      uneLigneDeChaqueSorte,
      "referent",
      MAINTENANT,
    );

    expect(lignes.map(({ lien }) => lien)).toEqual(liensVersLEspaceReferent);
  });
});

describe("comparerGroupes", () => {
  it("trie par ordre alphabétique et garde « Sans groupe » en dernier", () => {
    expect(["COLMAR", SANS_GROUPE, "BARR"].sort(comparerGroupes)).toEqual([
      "BARR",
      "COLMAR",
      SANS_GROUPE,
    ]);
  });
});
