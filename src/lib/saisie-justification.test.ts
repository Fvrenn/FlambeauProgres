import { describe, expect, it } from "vitest";

import { creerIdTemporaire } from "@/lib/justification";
import {
  etatSaisieJustification,
  filDisponible,
  libelleSoumission,
  peutSoumettre,
} from "@/lib/saisie-justification";

type Entree = Parameters<typeof etatSaisieJustification>[0];

const NIVEAU_ETAPE_2 = 2;
const NIVEAU_ETAPE_3 = 3;

function entree(
  surcharge: {
    type?: "COMPETENCE" | "REALISATION";
    fichiersRequis?: boolean;
    texteRequis?: boolean;
    justification?: Entree["objectif"]["justifications"][number];
    niveauEtape?: number;
    etapeValidee?: boolean;
  } = {},
): Entree {
  return {
    objectif: {
      type: surcharge.type ?? "COMPETENCE",
      fichiersRequis: surcharge.fichiersRequis ?? true,
      texteRequis: surcharge.texteRequis ?? false,
      justifications: surcharge.justification ? [surcharge.justification] : [],
    },
    niveauEtape: surcharge.niveauEtape ?? NIVEAU_ETAPE_2,
    etapeValidee: surcharge.etapeValidee ?? false,
  };
}

describe("etatSaisieJustification — le destinataire", () => {
  it("une soumission d'Étape 2 va au référent", () => {
    expect(etatSaisieJustification(entree()).destinataire).toBe("au référent");
  });

  it("une soumission d'Étape 3 va à la commission", () => {
    expect(
      etatSaisieJustification(entree({ niveauEtape: NIVEAU_ETAPE_3 }))
        .destinataire,
    ).toBe("à la commission");
  });
});

describe("etatSaisieJustification — le texte", () => {
  it("une compétence d'Étape 2 n'exige pas de texte si l'objectif ne l'exige pas", () => {
    expect(etatSaisieJustification(entree()).texteObligatoire).toBe(false);
  });

  it("une compétence d'Étape 3 est soumise à évaluation et exige un texte", () => {
    const etat = etatSaisieJustification(
      entree({ niveauEtape: NIVEAU_ETAPE_3 }),
    );

    expect(etat.competenceAEvaluer).toBe(true);
    expect(etat.texteObligatoire).toBe(true);
  });

  it("une réalisation d'Étape 3 n'est pas une compétence à évaluer : seul l'objectif décide du texte", () => {
    const etat = etatSaisieJustification(
      entree({ type: "REALISATION", niveauEtape: NIVEAU_ETAPE_3 }),
    );

    expect(etat.competenceAEvaluer).toBe(false);
    expect(etat.texteObligatoire).toBe(false);
    expect(
      etatSaisieJustification(
        entree({ type: "REALISATION", texteRequis: true }),
      ).texteObligatoire,
    ).toBe(true);
  });
});

describe("etatSaisieJustification — « Annuler la validation »", () => {
  const autoValidee = { id: "j1", statut: "AUTO_VALIDEE" } as const;

  it("se propose pour une compétence auto-validée d'une étape pas encore validée", () => {
    expect(
      etatSaisieJustification(entree({ justification: autoValidee }))
        .peutAnnulerCompetence,
    ).toBe(true);
  });

  it("ne se propose plus une fois l'étape validée", () => {
    expect(
      etatSaisieJustification(
        entree({ justification: autoValidee, etapeValidee: true }),
      ).peutAnnulerCompetence,
    ).toBe(false);
  });

  it("ne se propose pas pour une réalisation", () => {
    expect(
      etatSaisieJustification(
        entree({ type: "REALISATION", justification: autoValidee }),
      ).peutAnnulerCompetence,
    ).toBe(false);
  });

  it("ne se propose pas pour une justification pas encore enregistrée (identifiant temporaire)", () => {
    expect(
      etatSaisieJustification(
        entree({
          justification: {
            id: creerIdTemporaire(1700000000000),
            statut: "AUTO_VALIDEE",
          },
        }),
      ).peutAnnulerCompetence,
    ).toBe(false);
  });

  it("ne se propose pas pour une compétence en brouillon", () => {
    expect(
      etatSaisieJustification(
        entree({ justification: { id: "j1", statut: "BROUILLON" } }),
      ).peutAnnulerCompetence,
    ).toBe(false);
  });
});

describe("etatSaisieJustification — le fil de discussion", () => {
  it.each([
    ["BROUILLON", false],
    ["AUTO_VALIDEE", false],
    ["SOUMISE", true],
    ["DEMANDE_PRECISION", true],
    ["VALIDEE", true],
    [null, false],
  ] as const)("disponibilité du fil avec le statut %s", (statut, attendu) => {
    expect(filDisponible(statut)).toBe(attendu);
  });
  const soumise = { id: "j1", statut: "SOUMISE" } as const;

  it("s'affiche pour une réalisation soumise", () => {
    expect(
      etatSaisieJustification(
        entree({ type: "REALISATION", justification: soumise }),
      ).aUnFil,
    ).toBe(true);
  });

  it("s'affiche pour une compétence soumise à évaluation (Étape 3)", () => {
    expect(
      etatSaisieJustification(
        entree({ justification: soumise, niveauEtape: NIVEAU_ETAPE_3 }),
      ).aUnFil,
    ).toBe(true);
  });

  it("ne s'affiche pas pour une compétence d'Étape 2, que personne n'évalue", () => {
    expect(
      etatSaisieJustification(entree({ justification: soumise })).aUnFil,
    ).toBe(false);
  });

  it("ne s'affiche pas sans justification, ni pour un brouillon, ni pour un identifiant temporaire", () => {
    expect(
      etatSaisieJustification(entree({ type: "REALISATION" })).aUnFil,
    ).toBe(false);
    expect(
      etatSaisieJustification(
        entree({
          type: "REALISATION",
          justification: { id: "j1", statut: "BROUILLON" },
        }),
      ).aUnFil,
    ).toBe(false);
    expect(
      etatSaisieJustification(
        entree({
          type: "REALISATION",
          justification: { id: creerIdTemporaire(1), statut: "SOUMISE" },
        }),
      ).aUnFil,
    ).toBe(false);
  });
});

describe("etatSaisieJustification — soumettre ou mettre à jour", () => {
  it("distingue une première soumission d'une modification", () => {
    expect(etatSaisieJustification(entree()).estModification).toBe(false);
    expect(
      etatSaisieJustification(
        entree({ justification: { id: "j1", statut: "BROUILLON" } }),
      ).estModification,
    ).toBe(true);
  });
});

describe("peutSoumettre", () => {
  const sansFichier = { aUnFichier: false };

  it("une compétence d'Étape 2 sans texte se soumet : le texte n'y est pas obligatoire", () => {
    const etat = etatSaisieJustification(entree());

    expect(peutSoumettre(etat, { contenu: "", ...sansFichier })).toBe(true);
  });

  it("une compétence d'Étape 3 exige un texte, que des espaces ne remplacent pas", () => {
    const etat = etatSaisieJustification(
      entree({ niveauEtape: NIVEAU_ETAPE_3 }),
    );

    expect(peutSoumettre(etat, { contenu: "   ", ...sansFichier })).toBe(false);
    expect(peutSoumettre(etat, { contenu: "Texte", ...sansFichier })).toBe(
      true,
    );
  });

  it("une réalisation sans preuve obligatoire accepte un texte ou un fichier, jamais une saisie vide", () => {
    const etat = etatSaisieJustification(
      entree({ type: "REALISATION", fichiersRequis: false }),
    );

    expect(peutSoumettre(etat, { contenu: "texte", ...sansFichier })).toBe(
      true,
    );
    expect(peutSoumettre(etat, { contenu: " ", aUnFichier: true })).toBe(true);
    expect(peutSoumettre(etat, { contenu: " ", ...sansFichier })).toBe(false);
  });

  it("une réalisation avec preuve obligatoire exige un fichier, même avec un texte", () => {
    const etat = etatSaisieJustification(
      entree({ type: "REALISATION", texteRequis: true }),
    );

    expect(peutSoumettre(etat, { contenu: "Texte", ...sansFichier })).toBe(
      false,
    );
    expect(peutSoumettre(etat, { contenu: "Texte", aUnFichier: true })).toBe(
      true,
    );
  });

  it("une réalisation au texte obligatoire exige aussi le texte", () => {
    const etat = etatSaisieJustification(
      entree({ type: "REALISATION", texteRequis: true }),
    );

    expect(peutSoumettre(etat, { contenu: "", aUnFichier: true })).toBe(false);
  });
});

describe("libelleSoumission", () => {
  const libelle = (surcharge: Parameters<typeof entree>[0]) =>
    libelleSoumission(etatSaisieJustification(entree(surcharge)));
  const brouillon = { id: "j1", statut: "BROUILLON" } as const;

  it("une compétence d'Étape 3 se soumet à la commission, neuve ou non", () => {
    expect(libelle({ niveauEtape: NIVEAU_ETAPE_3 })).toBe(
      "Soumettre à la commission",
    );
    expect(
      libelle({ niveauEtape: NIVEAU_ETAPE_3, justification: brouillon }),
    ).toBe("Soumettre à la commission");
  });

  it("une compétence d'Étape 2 se valide, puis se met à jour", () => {
    expect(libelle({})).toBe("Valider la compétence");
    expect(libelle({ justification: brouillon })).toBe("Mettre à jour");
  });

  it("une réalisation se soumet, puis se resoumet, à son destinataire", () => {
    expect(libelle({ type: "REALISATION" })).toBe("Soumettre au référent");
    expect(libelle({ type: "REALISATION", justification: brouillon })).toBe(
      "Resoumettre au référent",
    );
    expect(libelle({ type: "REALISATION", niveauEtape: NIVEAU_ETAPE_3 })).toBe(
      "Soumettre à la commission",
    );
  });
});
