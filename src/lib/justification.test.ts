import type { StatutJustification } from "@prisma/client";

import { describe, it, expect } from "vitest";

import {
  aCommenceAValider,
  buildJustificationAvecDroits,
  chefsAyantToutValide,
  creerIdTemporaire,
  estAValider,
  estIdTemporaire,
  MESSAGE_AUTO_EVALUATION_VALIDER,
  MESSAGE_AUTO_VALIDATION,
  MESSAGE_DOSSIER_INCOMPLET,
  MESSAGE_REVALIDATION_REFUSEE,
  peutEcrireDansLeFil,
  refusDeEvaluation,
  refusDeValidation,
  estJustificationValidante,
  estJustificationValidee,
  justificationALaSoumission,
  statutValidant,
  suiviReferent,
} from "@/lib/justification";
import {
  MESSAGE_PAS_REFERENT_ETAPE_2,
  messageRefusEvaluation,
  messageRefusValidation,
} from "@/lib/roles";

const total = { competences: 2, realisations: 1 };

describe("estJustificationValidee", () => {
  it("considère validées les justifications validées ou auto-validées", () => {
    expect(estJustificationValidee("VALIDEE")).toBe(true);
    expect(estJustificationValidee("AUTO_VALIDEE")).toBe(true);
  });

  it("ne considère pas validée une justification en cours", () => {
    expect(estJustificationValidee("SOUMISE")).toBe(false);
    expect(estJustificationValidee("DEMANDE_PRECISION")).toBe(false);
  });
});

describe("aCommenceAValider", () => {
  const objectif = (...statuts: StatutJustification[]) => ({
    justifications: statuts.map((statut) => ({ statut })),
  });

  it("est vrai dès qu'une justification est validée", () => {
    expect(
      aCommenceAValider([objectif(), objectif("SOUMISE", "VALIDEE")]),
    ).toBe(true);
    expect(aCommenceAValider([objectif("AUTO_VALIDEE")])).toBe(true);
  });

  it("est faux tant qu'aucune justification n'est validée", () => {
    expect(aCommenceAValider([])).toBe(false);
    expect(
      aCommenceAValider([
        objectif("BROUILLON", "SOUMISE", "DEMANDE_PRECISION"),
      ]),
    ).toBe(false);
  });
});

describe("chefsAyantToutValide", () => {
  it("retient le chef qui a validé toutes les compétences et réalisations", () => {
    expect(
      chefsAyantToutValide(
        [
          { chefId: "c1", type: "COMPETENCE" },
          { chefId: "c1", type: "COMPETENCE" },
          { chefId: "c1", type: "REALISATION" },
        ],
        total,
      ),
    ).toEqual(["c1"]);
  });

  it("écarte un chef à qui il manque une réalisation", () => {
    expect(
      chefsAyantToutValide(
        [
          { chefId: "c2", type: "COMPETENCE" },
          { chefId: "c2", type: "COMPETENCE" },
        ],
        total,
      ),
    ).toEqual([]);
  });

  it("compte chaque chef séparément", () => {
    expect(
      chefsAyantToutValide(
        [
          { chefId: "c1", type: "REALISATION" },
          { chefId: "c2", type: "REALISATION" },
        ],
        { competences: 0, realisations: 1 },
      ),
    ).toEqual(["c1", "c2"]);
  });
});

describe("statutValidant", () => {
  it("compte une compétence d'étape 2 dès que le chef l'a remplie", () => {
    expect(statutValidant("COMPETENCE", 2)).toBe("AUTO_VALIDEE");
  });

  it("exige l'évaluation de la commission pour une compétence d'étape 3", () => {
    expect(statutValidant("COMPETENCE", 3)).toBe("VALIDEE");
  });

  it("exige toujours l'évaluation d'une réalisation", () => {
    expect(statutValidant("REALISATION", 2)).toBe("VALIDEE");
    expect(statutValidant("REALISATION", 3)).toBe("VALIDEE");
  });
});

describe("justificationALaSoumission", () => {
  const maintenant = new Date("2026-12-01T10:00:00Z");

  it("valide d'office une compétence sous le niveau 3", () => {
    expect(justificationALaSoumission("COMPETENCE", 2, maintenant)).toEqual({
      statut: "AUTO_VALIDEE",
      valideeAt: maintenant,
      soumiseAt: null,
    });
  });

  it("soumet à évaluation une compétence du niveau 3", () => {
    expect(justificationALaSoumission("COMPETENCE", 3, maintenant)).toEqual({
      statut: "SOUMISE",
      valideeAt: null,
      soumiseAt: maintenant,
    });
  });

  it("soumet toujours une réalisation à évaluation, à tous les niveaux", () => {
    expect(justificationALaSoumission("REALISATION", 2, maintenant)).toEqual({
      statut: "SOUMISE",
      valideeAt: null,
      soumiseAt: maintenant,
    });
  });

  it("donne au serveur et à l'écran le même statut que celui qui compte pour valider le dossier", () => {
    for (const niveau of [2, 3]) {
      for (const type of ["COMPETENCE", "REALISATION"] as const) {
        const { statut } = justificationALaSoumission(type, niveau, maintenant);

        expect(statut === "AUTO_VALIDEE").toBe(
          statutValidant(type, niveau) === "AUTO_VALIDEE",
        );
      }
    }
  });
});

describe("identifiant temporaire d'une justification", () => {
  it("reconnaît un identifiant créé pour l'affichage optimiste, pas un identifiant enregistré", () => {
    expect(estIdTemporaire(creerIdTemporaire(1764583200000))).toBe(true);
    expect(estIdTemporaire("clx9j2k3l0000abc")).toBe(false);
  });
});

describe("estJustificationValidante", () => {
  it("n'accepte que des compétences évaluées (VALIDEE) sur l'étape 3", () => {
    expect(
      estJustificationValidante({ statut: "VALIDEE", type: "COMPETENCE" }, 3),
    ).toBe(true);
    expect(
      estJustificationValidante(
        { statut: "AUTO_VALIDEE", type: "COMPETENCE" },
        3,
      ),
    ).toBe(false);
  });

  it("n'accepte que des compétences auto-validées sous le niveau 3", () => {
    expect(
      estJustificationValidante(
        { statut: "AUTO_VALIDEE", type: "COMPETENCE" },
        2,
      ),
    ).toBe(true);
    expect(
      estJustificationValidante({ statut: "VALIDEE", type: "COMPETENCE" }, 2),
    ).toBe(false);
  });

  it("n'accepte une réalisation que évaluée, à tous les niveaux", () => {
    expect(
      estJustificationValidante({ statut: "VALIDEE", type: "REALISATION" }, 2),
    ).toBe(true);
    expect(
      estJustificationValidante(
        { statut: "AUTO_VALIDEE", type: "REALISATION" },
        2,
      ),
    ).toBe(false);
  });

  it("ne compte jamais une justification qui n'est pas validée", () => {
    expect(
      estJustificationValidante({ statut: "SOUMISE", type: "COMPETENCE" }, 2),
    ).toBe(false);
  });
});

describe("estAValider", () => {
  it("est vrai pour un dossier complet pas encore validé", () => {
    expect(estAValider({ estComplet: true, estValidee: false })).toBe(true);
  });

  it("est faux pour un dossier déjà validé, même complet", () => {
    expect(estAValider({ estComplet: true, estValidee: true })).toBe(false);
  });

  it("est faux pour un dossier incomplet, validé ou non (objectif ajouté après la validation)", () => {
    expect(estAValider({ estComplet: false, estValidee: false })).toBe(false);
    expect(estAValider({ estComplet: false, estValidee: true })).toBe(false);
  });
});

describe("refusDeValidation", () => {
  const peutTout = {
    type: "ETAPE2" as const,
    aLeDroit: true,
    peutTraiterCeChef: true,
  };
  const etats = [
    { estComplet: true, estValidee: false },
    { estComplet: true, estValidee: true },
    { estComplet: false, estValidee: true },
    { estComplet: false, estValidee: false },
  ];

  it("ne refuse rien exactement quand le dossier est à valider", () => {
    for (const etat of etats) {
      expect(refusDeValidation({ ...peutTout, etat }) === null).toBe(
        estAValider(etat),
      );
    }
  });

  it("dit que l'étape est déjà validée, même quand le dossier est devenu incomplet", () => {
    expect(refusDeValidation({ ...peutTout, etat: etats[1] })).toBe(
      MESSAGE_REVALIDATION_REFUSEE,
    );
    expect(refusDeValidation({ ...peutTout, etat: etats[2] })).toBe(
      MESSAGE_REVALIDATION_REFUSEE,
    );
  });

  it("dit que le dossier est incomplet quand l'étape n'est pas validée", () => {
    expect(refusDeValidation({ ...peutTout, etat: etats[3] })).toBe(
      MESSAGE_DOSSIER_INCOMPLET,
    );
  });

  it("priorité : le droit d'abord, même sur une étape déjà validée", () => {
    expect(
      refusDeValidation({ ...peutTout, aLeDroit: false, etat: etats[1] }),
    ).toBe(messageRefusValidation("ETAPE2"));
  });

  it("priorité : puis son propre dossier, avant l'état du dossier", () => {
    expect(
      refusDeValidation({
        ...peutTout,
        peutTraiterCeChef: false,
        etat: etats[1],
      }),
    ).toBe(MESSAGE_AUTO_VALIDATION);
  });
});

describe("textes qui disent pourquoi on ne peut pas valider (ADR-0001, lignes 43 à 45)", () => {
  const peutTout = {
    type: "ETAPE2" as const,
    aLeDroit: true,
    peutTraiterCeChef: true,
  };
  const dossierAValider = { estComplet: true, estValidee: false };

  it("ADR-0001 ligne 43 : son propre travail, le texte dit qu'un autre encadrant doit valider, au fil comme au refus du serveur", () => {
    expect(MESSAGE_AUTO_EVALUATION_VALIDER).toBe(
      "Vous ne pouvez pas valider votre propre travail : un autre encadrant doit le faire à votre place.",
    );
    expect(refusDeEvaluation({ ...peutTout, peutTraiterCeChef: false })).toBe(
      MESSAGE_AUTO_EVALUATION_VALIDER,
    );
  });

  it("ADR-0001 ligne 44 : sa propre étape, le texte dit qu'un autre encadrant doit valider, sur la page du dossier comme au refus du serveur", () => {
    expect(MESSAGE_AUTO_VALIDATION).toBe(
      "Vous ne pouvez pas valider votre propre étape : un autre encadrant doit le faire à votre place.",
    );
    expect(
      refusDeValidation({
        ...peutTout,
        peutTraiterCeChef: false,
        etat: dossierAValider,
      }),
    ).toBe(MESSAGE_AUTO_VALIDATION);
  });

  it("ADR-0001 ligne 45 : une Étape 2 dont on n'est pas le référent, le même texte pour le fil et pour le dossier", () => {
    expect(refusDeEvaluation({ ...peutTout, aLeDroit: false })).toBe(
      MESSAGE_PAS_REFERENT_ETAPE_2,
    );
    expect(
      refusDeValidation({
        ...peutTout,
        aLeDroit: false,
        etat: dossierAValider,
      }),
    ).toBe(MESSAGE_PAS_REFERENT_ETAPE_2);
  });
});

describe("refusDeEvaluation", () => {
  const peutTout = {
    type: "ETAPE3" as const,
    aLeDroit: true,
    peutTraiterCeChef: true,
  };

  it("ne refuse rien à qui peut évaluer le travail d'un autre", () => {
    expect(refusDeEvaluation(peutTout)).toBeNull();
  });

  it("dit d'abord que l'acteur n'a pas le droit d'évaluer cette étape, avec le texte du serveur", () => {
    expect(
      refusDeEvaluation({
        ...peutTout,
        aLeDroit: false,
        peutTraiterCeChef: false,
      }),
    ).toBe(messageRefusEvaluation("ETAPE3"));
  });
});

describe("peutEcrireDansLeFil", () => {
  it.each([
    [true, true, true],
    [true, false, true],
    [false, true, true],
    [false, false, false],
  ])(
    "propriétaire : %s, droit d'évaluer : %s, écrit : %s",
    (estProprietaire, aLeDroit, attendu) => {
      expect(peutEcrireDansLeFil({ estProprietaire, aLeDroit })).toBe(attendu);
    },
  );
});

describe("buildJustificationAvecDroits", () => {
  const acteur = { id: "u1", role: "COMMISSION_FORMATION" as const };
  const contexte = { acteur, type: "ETAPE3" as const, aLeDroit: true };

  it("garde la justification telle quelle et lui ajoute ce que l'acteur peut en faire", () => {
    const justification = { id: "j1", chefId: "c1", statut: "SOUMISE" };

    expect(buildJustificationAvecDroits(justification, contexte)).toEqual({
      ...justification,
      peutEcrire: true,
      peutValider: true,
      refusEvaluation: "",
    });
  });

  it("ADR-0001 ligne 43 : sur son propre travail, le champ de message reste disponible mais la validation est expliquée", () => {
    expect(
      buildJustificationAvecDroits({ chefId: "u1" }, contexte),
    ).toMatchObject({
      peutEcrire: true,
      peutValider: false,
      refusEvaluation: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
  });

  it("ADR-0001 ligne 16 : un admin sur son propre travail peut le valider, aucun refus à lui montrer", () => {
    expect(
      buildJustificationAvecDroits(
        { chefId: "u1" },
        { ...contexte, acteur: { id: "u1", role: "ADMIN" } },
      ),
    ).toMatchObject({
      peutEcrire: true,
      peutValider: true,
      refusEvaluation: "",
    });
  });

  it("ADR-0001 ligne 45 : sans droit d'évaluer une Étape 2, le fil est en lecture seule et dit pourquoi", () => {
    expect(
      buildJustificationAvecDroits(
        { chefId: "c1" },
        { ...contexte, type: "ETAPE2", aLeDroit: false },
      ),
    ).toMatchObject({
      peutEcrire: false,
      peutValider: false,
      refusEvaluation: MESSAGE_PAS_REFERENT_ETAPE_2,
    });
  });

  it("laisse écrire le chef propriétaire même sans droit d'évaluer, comme le service du fil", () => {
    expect(
      buildJustificationAvecDroits(
        { chefId: "u1" },
        { ...contexte, type: "ETAPE2", aLeDroit: false },
      ),
    ).toMatchObject({
      peutEcrire: true,
      peutValider: false,
      refusEvaluation: MESSAGE_PAS_REFERENT_ETAPE_2,
    });
  });

  it("dit à la Coordination, qui lit l'Étape 3 sans l'évaluer, le texte du refus du serveur", () => {
    expect(
      buildJustificationAvecDroits(
        { chefId: "c1" },
        {
          acteur: { id: "cn1", role: "COORDINATEUR_NATIONAL" },
          type: "ETAPE3",
          aLeDroit: false,
        },
      ),
    ).toMatchObject({
      peutEcrire: false,
      peutValider: false,
      refusEvaluation: messageRefusEvaluation("ETAPE3"),
    });
  });
});

describe("suiviReferent", () => {
  const chefId = "c1";

  it("signale une réalisation jamais commentée par un référent", () => {
    expect(
      suiviReferent({
        statut: "SOUMISE",
        chefId,
        messages: [{ auteurId: chefId }],
      }),
    ).toBe("nouveau");
  });

  it("signale la réponse du chef après une question d'un référent", () => {
    expect(
      suiviReferent({
        statut: "SOUMISE",
        chefId,
        messages: [
          { auteurId: chefId },
          { auteurId: "r1" },
          { auteurId: chefId },
        ],
      }),
    ).toBe("reponse-du-chef");
  });

  it("met en attente du chef une précision demandée", () => {
    expect(
      suiviReferent({
        statut: "DEMANDE_PRECISION",
        chefId,
        messages: [{ auteurId: chefId }, { auteurId: "r1" }],
      }),
    ).toBe("attente-du-chef");
  });
});
