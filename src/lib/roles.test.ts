import { describe, it, expect } from "vitest";

import { CAS_DROITS_ADR_0001 } from "../../test/cas-droits-etape";

import {
  accedeEspaceCommission,
  accedeEspaceCoordination,
  competenceSoumiseAEvaluation,
  droitsSelonRole,
  estAdmin,
  estEncadrant,
  estEtape3,
  estReferentDOffice,
  etapeSeGereParAssignation,
  messageRefusEvaluation,
  messageRefusValidation,
  peutEvaluerEtape3,
  peutOuvrirEtape3,
  peutGererAdministration,
  peutGererRemises,
  peutTraiterDossierDe,
  peutValiderEtape3,
  peutTraiterSonPropreDossier,
} from "@/lib/roles";

describe("estAdmin / estEncadrant", () => {
  it("donne les droits admin à la commission et au coordinateur", () => {
    expect(estAdmin("ADMIN")).toBe(true);
    expect(estAdmin("COMMISSION_FORMATION")).toBe(true);
    expect(estAdmin("COORDINATEUR_NATIONAL")).toBe(true);
    expect(estAdmin("REFERENT")).toBe(false);
    expect(estAdmin("CHEF")).toBe(false);
    expect(estAdmin(undefined)).toBe(false);
  });

  it("englobe le référent, la commission, le coordinateur et l'admin", () => {
    expect(estEncadrant("REFERENT")).toBe(true);
    expect(estEncadrant("COMMISSION_FORMATION")).toBe(true);
    expect(estEncadrant("COORDINATEUR_NATIONAL")).toBe(true);
    expect(estEncadrant("ADMIN")).toBe(true);
    expect(estEncadrant("CHEF")).toBe(false);
    expect(estEncadrant(undefined)).toBe(false);
  });
});

describe("estReferentDOffice", () => {
  it("ne vaut que pour l'admin, pas pour la commission ni le coordinateur", () => {
    expect(estReferentDOffice("ADMIN")).toBe(true);

    for (const role of [
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
      "REFERENT",
      "CHEF",
      undefined,
    ] as const) {
      expect(estReferentDOffice(role)).toBe(false);
    }
  });
});

describe("accedeEspaceCommission / accedeEspaceCoordination", () => {
  it("sépare la commission, qui évalue, du coordinateur, qui valide", () => {
    expect(accedeEspaceCommission("COMMISSION_FORMATION")).toBe(true);
    expect(accedeEspaceCommission("COORDINATEUR_NATIONAL")).toBe(false);
    expect(accedeEspaceCoordination("COORDINATEUR_NATIONAL")).toBe(true);
    expect(accedeEspaceCoordination("COMMISSION_FORMATION")).toBe(false);
  });

  it("ouvre les deux espaces à l'admin, et aucun aux autres rôles", () => {
    expect(accedeEspaceCommission("ADMIN")).toBe(true);
    expect(accedeEspaceCoordination("ADMIN")).toBe(true);

    for (const role of ["REFERENT", "CHEF", undefined] as const) {
      expect(accedeEspaceCommission(role)).toBe(false);
      expect(accedeEspaceCoordination(role)).toBe(false);
    }
  });
});

describe("peutGererRemises", () => {
  it("réserve les remises d'écussons au Coordinateur et à l'admin", () => {
    expect(peutGererRemises("COORDINATEUR_NATIONAL")).toBe(true);
    expect(peutGererRemises("ADMIN")).toBe(true);

    for (const role of [
      "COMMISSION_FORMATION",
      "REFERENT",
      "CHEF",
      undefined,
    ] as const) {
      expect(peutGererRemises(role)).toBe(false);
    }
  });
});

describe("droitsSelonRole (ADR-0001)", () => {
  it.each(CAS_DROITS_ADR_0001)(
    "%s",
    (
      _libelle,
      { role, type, estAssigne, peutOuvrir, peutEvaluer, peutValider },
    ) => {
      expect(droitsSelonRole({ role, type, estAssigne })).toEqual({
        peutOuvrir,
        peutEvaluer,
        peutValider,
      });
    },
  );

  it("ne donne aucun droit à un utilisateur sans rôle", () => {
    expect(
      droitsSelonRole({ role: undefined, type: "ETAPE2", estAssigne: true }),
    ).toEqual({ peutOuvrir: false, peutEvaluer: false, peutValider: false });
  });
});

describe("peutOuvrirEtape3", () => {
  it("ADR-0001 lignes 10, 30 et 31 : ouvre l'Étape 3 la commission, le coordinateur et l'admin, jamais un référent, même assigné", () => {
    for (const role of [
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
      "ADMIN",
    ] as const) {
      expect(peutOuvrirEtape3(role)).toBe(true);
    }

    for (const role of ["REFERENT", "CHEF", undefined] as const) {
      expect(peutOuvrirEtape3(role)).toBe(false);
    }
  });
});

describe("peutEvaluerEtape3 / peutValiderEtape3", () => {
  it("fait évaluer l'Étape 3 par la commission et l'admin", () => {
    expect(peutEvaluerEtape3("COMMISSION_FORMATION")).toBe(true);
    expect(peutEvaluerEtape3("ADMIN")).toBe(true);

    for (const role of [
      "COORDINATEUR_NATIONAL",
      "REFERENT",
      "CHEF",
      undefined,
    ] as const) {
      expect(peutEvaluerEtape3(role)).toBe(false);
    }
  });

  it("fait valider l'Étape 3 par le coordinateur et l'admin", () => {
    expect(peutValiderEtape3("COORDINATEUR_NATIONAL")).toBe(true);
    expect(peutValiderEtape3("ADMIN")).toBe(true);

    for (const role of [
      "COMMISSION_FORMATION",
      "REFERENT",
      "CHEF",
      undefined,
    ] as const) {
      expect(peutValiderEtape3(role)).toBe(false);
    }
  });
});

describe("peutTraiterSonPropreDossier", () => {
  it("n'est permis qu'à l'admin", () => {
    expect(peutTraiterSonPropreDossier("ADMIN")).toBe(true);

    for (const role of [
      "CHEF",
      "REFERENT",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
      undefined,
    ] as const) {
      expect(peutTraiterSonPropreDossier(role)).toBe(false);
    }
  });
});

describe("peutTraiterDossierDe", () => {
  it("ADR-0001 ligne 15 : interdit d'évaluer ou de valider son propre dossier", () => {
    for (const role of [
      "CHEF",
      "REFERENT",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
    ] as const) {
      expect(peutTraiterDossierDe(role, "u1", "u1")).toBe(false);
    }
  });

  it("ADR-0001 ligne 16 : laisse un admin évaluer et valider son propre dossier, pour essayer l'app de bout en bout", () => {
    expect(peutTraiterDossierDe("ADMIN", "u1", "u1")).toBe(true);
  });

  it("autorise de valider le dossier d'un autre", () => {
    expect(peutTraiterDossierDe("REFERENT", "u1", "u2")).toBe(true);
  });
});

describe("messages de refus", () => {
  it("disent qui évalue et qui valide l'Étape 3", () => {
    expect(messageRefusEvaluation("ETAPE3")).toContain("commission Formation");
    expect(messageRefusValidation("ETAPE3")).toContain("Coordinateur National");
  });

  it("renvoient à l'assignation pour une Étape 2", () => {
    expect(messageRefusEvaluation("ETAPE2")).toBe(
      "Vous n'êtes pas référent de cette étape",
    );
    expect(messageRefusValidation("ETAPE2")).toBe(
      "Vous n'êtes pas référent de cette étape",
    );
  });
});

describe("estEtape3", () => {
  it.each([
    ["ETAPE3", true],
    ["ETAPE2", false],
    ["JALON", false],
  ] as const)("le type %s : %s", (type, attendu) => {
    expect(estEtape3(type)).toBe(attendu);
  });
});

describe("etapeSeGereParAssignation", () => {
  it("ne concerne que les étapes 2", () => {
    expect(etapeSeGereParAssignation({ type: "ETAPE2" })).toBe(true);
    expect(etapeSeGereParAssignation({ type: "ETAPE3" })).toBe(false);
  });

  it("exclut les jalons, validés par la lecture du livret", () => {
    expect(etapeSeGereParAssignation({ type: "JALON" })).toBe(false);
  });
});

describe("competenceSoumiseAEvaluation", () => {
  it("fait évaluer les compétences de l'étape 3 par la commission", () => {
    expect(competenceSoumiseAEvaluation(3)).toBe(true);
    expect(competenceSoumiseAEvaluation(2)).toBe(false);
  });
});

describe("peutGererAdministration (ADR-0005)", () => {
  it("ADR-0005 lignes 15, 16, 27, 29, 31 et 33 : laisse l'admin et la commission gérer l'administration", () => {
    expect(peutGererAdministration("ADMIN")).toBe(true);
    expect(peutGererAdministration("COMMISSION_FORMATION")).toBe(true);
  });

  it("ADR-0005 lignes 17, 18, 28, 30, 32 et 34 : refuse le coordinateur, le référent, le chef et l'absence de rôle", () => {
    for (const role of [
      "COORDINATEUR_NATIONAL",
      "REFERENT",
      "CHEF",
      undefined,
    ] as const) {
      expect(peutGererAdministration(role)).toBe(false);
    }
  });
});
