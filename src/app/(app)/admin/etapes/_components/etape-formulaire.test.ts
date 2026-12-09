import { describe, expect, it } from "vitest";

import {
  etapeSchema,
  infosEnErreur,
  MESSAGE_ONGLET,
  OBJECTIF_VIDE,
  ongletEnErreur,
  VALEURS_NOUVELLE_ETAPE,
  valeursDe,
} from "./etape-formulaire";

const ERREUR = { type: "required" };

describe("ongletEnErreur", () => {
  it("renvoie sur « Informations » dès qu'un champ de l'onglet est invalide", () => {
    expect(ongletEnErreur({ name: ERREUR })).toBe("infos");
    expect(ongletEnErreur({ wpValue: ERREUR, objectifs: [] })).toBe("infos");
  });

  it("renvoie sur « Objectifs » quand seuls les objectifs sont invalides", () => {
    expect(ongletEnErreur({ objectifs: [{ code: ERREUR }] })).toBe("objectifs");
  });

  it("préfère « Informations » quand les deux onglets ont une erreur", () => {
    expect(
      ongletEnErreur({ number: ERREUR, objectifs: [{ code: ERREUR }] }),
    ).toBe("infos");
  });

  it("a un message pour chaque onglet", () => {
    expect(MESSAGE_ONGLET.infos).toContain("« Informations »");
    expect(MESSAGE_ONGLET.objectifs).toContain("« Objectifs »");
  });
});

describe("infosEnErreur", () => {
  it("ignore les erreurs de l'onglet « Objectifs »", () => {
    expect(infosEnErreur({ objectifs: [{ code: ERREUR }] })).toBe(false);
  });

  it("repère une erreur sur n'importe quel champ de l'onglet « Informations »", () => {
    expect(infosEnErreur({ description: ERREUR })).toBe(true);
  });
});

describe("valeurs du formulaire", () => {
  it("une nouvelle étape propose un objectif vide, une compétence dont le texte est requis", () => {
    expect(VALEURS_NOUVELLE_ETAPE.objectifs).toEqual([OBJECTIF_VIDE]);
    expect(OBJECTIF_VIDE).toMatchObject({
      type: "COMPETENCE",
      fichiersRequis: false,
      texteRequis: true,
    });
  });

  it("l'objectif d'une nouvelle étape n'est pas partagé avec celui qu'on ajoute", () => {
    expect(VALEURS_NOUVELLE_ETAPE.objectifs[0]).not.toBe(OBJECTIF_VIDE);
  });

  it("valeursDe reprend l'étape sans objectif et remplace l'identifiant plateforme absent par un texte vide", () => {
    const valeurs = valeursDe({
      number: "2b",
      name: "Branche",
      description: "Une branche",
      ordre: 3,
      wpValue: null,
    } as Parameters<typeof valeursDe>[0]);

    expect(valeurs).toEqual({
      number: "2b",
      name: "Branche",
      description: "Une branche",
      ordre: 3,
      wpValue: "",
      objectifs: [],
    });
  });
});

describe("etapeSchema", () => {
  it("refuse un objectif sans code ni description, en disant lequel", () => {
    const resultat = etapeSchema.safeParse({
      ...VALEURS_NOUVELLE_ETAPE,
      number: "1",
      name: "Nom",
      description: "Description",
    });

    expect(resultat.success).toBe(false);
    expect(
      resultat.error?.issues.map(({ path, message }) => [path, message]),
    ).toEqual([
      [["objectifs", 0, "code"], "Code requis"],
      [["objectifs", 0, "description"], "Description requise"],
    ]);
  });

  it("accepte une étape sans objectif", () => {
    const resultat = etapeSchema.safeParse({
      ...VALEURS_NOUVELLE_ETAPE,
      number: "1",
      name: "Nom",
      description: "Description",
      objectifs: [],
    });

    expect(resultat.success).toBe(true);
  });
});
