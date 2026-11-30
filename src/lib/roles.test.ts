import type { UserRole } from "@prisma/client";

import { describe, it, expect } from "vitest";

import { CAS_DROITS_ADR_0001 } from "../../test/cas-droits-etape";

import {
  accedeEspaceCommission,
  accedeEspaceCoordination,
  competenceSoumiseAEvaluation,
  droitsSelonRole,
  estAdmin,
  estEncadrant,
  estReferentDOffice,
  etapeSeGereParAssignation,
  MESSAGE_REFUS_ROLE_AUCUN_DROIT,
  MESSAGE_REFUS_ROLE_PROPRE,
  MESSAGE_REFUS_ROLE_RESERVE_ADMIN,
  messageRefusEvaluation,
  messageRefusValidation,
  peutEvaluerEtape3,
  peutGererAssignations,
  peutGererRemises,
  peutTraiterDossierDe,
  peutValiderEtape3,
  peutTraiterSonPropreDossier,
  refusChangementRole,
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
  it("ligne 15 : interdit d'évaluer ou de valider son propre dossier", () => {
    for (const role of [
      "CHEF",
      "REFERENT",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
    ] as const) {
      expect(peutTraiterDossierDe(role, "u1", "u1")).toBe(false);
    }
  });

  it("ligne 16 : laisse un admin évaluer et valider son propre dossier, pour essayer l'app de bout en bout", () => {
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

describe("refusChangementRole (ADR-0005)", () => {
  const admin = { id: "admin1", role: "ADMIN" as const };
  const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
  const coordinateur = { id: "cn1", role: "COORDINATEUR_NATIONAL" as const };
  const cible = (role: UserRole) => ({ id: "cible1", role });

  it.each([
    ["CHEF", "ADMIN"],
    ["CHEF", "REFERENT"],
    ["REFERENT", "COMMISSION_FORMATION"],
    ["CHEF", "COORDINATEUR_NATIONAL"],
    ["ADMIN", "CHEF"],
    ["COMMISSION_FORMATION", "REFERENT"],
  ] as const)(
    "ligne 1 : laisse l'admin changer un %s en %s",
    (actuel, nouveau) => {
      expect(
        refusChangementRole({
          acteur: admin,
          cible: cible(actuel),
          nouveauRole: nouveau,
        }),
      ).toBeNull();
    },
  );

  it("ligne 2 : laisse la commission nommer un chef référent", () => {
    expect(
      refusChangementRole({
        acteur: commission,
        cible: cible("CHEF"),
        nouveauRole: "REFERENT",
      }),
    ).toBeNull();
  });

  it("ligne 3 : laisse la commission retirer le rôle de référent", () => {
    expect(
      refusChangementRole({
        acteur: commission,
        cible: cible("REFERENT"),
        nouveauRole: "CHEF",
      }),
    ).toBeNull();
  });

  it.each([
    ["ligne 4", "CHEF", "ADMIN"],
    ["ligne 5", "CHEF", "COMMISSION_FORMATION"],
    ["ligne 6", "CHEF", "COORDINATEUR_NATIONAL"],
    ["ligne 7", "ADMIN", "CHEF"],
    ["ligne 7", "ADMIN", "REFERENT"],
    ["ligne 8", "COMMISSION_FORMATION", "CHEF"],
    ["ligne 9", "COORDINATEUR_NATIONAL", "CHEF"],
    ["ligne 11", "REFERENT", "ADMIN"],
    ["ligne 19", "CHEF", "CHEF"],
  ] as const)(
    "%s : refuse à la commission de changer un %s en %s, réservé à l'admin",
    (_ligne, actuel, nouveau) => {
      expect(
        refusChangementRole({
          acteur: commission,
          cible: cible(actuel),
          nouveauRole: nouveau,
        }),
      ).toBe(MESSAGE_REFUS_ROLE_RESERVE_ADMIN);
    },
  );

  it("ligne 10 : refuse à la commission de modifier son propre rôle, même vers un rôle permis", () => {
    expect(
      refusChangementRole({
        acteur: commission,
        cible: commission,
        nouveauRole: "REFERENT",
      }),
    ).toBe(MESSAGE_REFUS_ROLE_PROPRE);
  });

  it.each(["CHEF", "REFERENT", "ADMIN"] as const)(
    "ligne 12 : refuse au coordinateur de changer un %s : il ne change aucun rôle",
    (actuel) => {
      expect(
        refusChangementRole({
          acteur: coordinateur,
          cible: cible(actuel),
          nouveauRole: "REFERENT",
        }),
      ).toBe(MESSAGE_REFUS_ROLE_AUCUN_DROIT);
    },
  );

  it.each(["CHEF", "REFERENT"] as const)(
    "ligne 13 : refuse à un %s de changer un rôle, même par une requête forgée",
    (role) => {
      expect(
        refusChangementRole({
          acteur: { id: "u1", role },
          cible: cible("CHEF"),
          nouveauRole: "REFERENT",
        }),
      ).toBe(MESSAGE_REFUS_ROLE_AUCUN_DROIT);
    },
  );
});

describe("peutGererAssignations (ADR-0005)", () => {
  it("lignes 15 et 16 : laisse l'admin et la commission assigner des référents", () => {
    expect(peutGererAssignations("ADMIN")).toBe(true);
    expect(peutGererAssignations("COMMISSION_FORMATION")).toBe(true);
  });

  it("lignes 17 et 18 : refuse le coordinateur, le référent, le chef et l'absence de rôle", () => {
    for (const role of [
      "COORDINATEUR_NATIONAL",
      "REFERENT",
      "CHEF",
      undefined,
    ] as const) {
      expect(peutGererAssignations(role)).toBe(false);
    }
  });
});
