import type { StatutJustification } from "@prisma/client";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    justification: { findUnique: vi.fn(), update: vi.fn() },
    etape: { findUnique: vi.fn() },
    etapeReferent: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findMany: vi.fn() },
    notification: { createMany: vi.fn(), updateMany: vi.fn() },
    message: { create: vi.fn() },
    $transaction: vi.fn(),
  };

  return { prisma };
});

vi.mock("@/services/acces.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/acces.service")>()),
  peutOuvrirJustification: vi.fn(),
}));

vi.mock("@/services/dossier.service", () => ({
  estValideePourChef: vi.fn(),
  getEtatDossier: vi.fn(),
}));

vi.mock("@/services/prevenir.service", () => ({
  prevenir: vi.fn(),
  prevenirSi: vi.fn(),
  marquerTraiteePourEvaluateurs: vi.fn(),
}));

import {
  MESSAGE_JUSTIFICATION_INTROUVABLE,
  MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
  LIBELLE_TYPE_OBJECTIF,
} from "@/lib/justification";
import { messageRefusEvaluation } from "@/lib/roles";
import { messageDejaValidee, messageNonSoumise } from "@/lib/statut-de-depart";
import { prisma } from "@/lib/prisma";
import { MESSAGE_AUTO_EVALUATION_VALIDER } from "@/lib/justification";
import { estValideePourChef, getEtatDossier } from "@/services/dossier.service";
import {
  marquerTraiteePourEvaluateurs,
  prevenir,
  prevenirSi,
} from "@/services/prevenir.service";
import {
  annulerValidation,
  validerJustification,
} from "@/services/validation-justification.service";

const db = vi.mocked(prisma, true);
const lireValidee = vi.mocked(estValideePourChef);
const lireEtat = vi.mocked(getEtatDossier);
const prevenirDe = vi.mocked(prevenir);
const prevenirSiDe = vi.mocked(prevenirSi);
const marquerTraitee = vi.mocked(marquerTraiteePourEvaluateurs);

function justificationEnBase(
  justification: {
    etape?: { name?: string; niveau?: number; type?: string };
  } | null,
) {
  db.justification.findUnique.mockResolvedValue(justification as never);

  if (justification?.etape?.type) {
    db.etape.findUnique.mockResolvedValue({
      id: "e1",
      ...justification.etape,
    } as never);
  }
}

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (cb: (tx: typeof db) => unknown) =>
    cb(db),
  );
  db.message.create.mockResolvedValue({ id: "m1" } as never);
  db.justification.update.mockResolvedValue({} as never);
  lireValidee.mockResolvedValue(false);
});

describe("validerJustification - dossier", () => {
  const justificationEtape3 = {
    id: "j1",
    chefId: "c1",
    etapeId: "e3",
    statut: "SOUMISE",
    objectif: { code: "L9", description: "Rapport", type: "REALISATION" },
    etape: { name: "Leader", niveau: 3, type: "ETAPE3" },
    chef: { name: "Chef", email: "chef@x.fr" },
  };

  it("ADR-0001 ligne 15 : refuse à la commission de valider son propre travail (étape 3)", async () => {
    justificationEnBase({
      ...justificationEtape3,
      chefId: "cf1",
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await validerJustification({
      acteur: { id: "cf1", role: "COMMISSION_FORMATION" },
      valideurName: "Commission",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  const validationParLaCommission = {
    acteur: { id: "cf1", role: "COMMISSION_FORMATION" },
    valideurName: "Commission",
    justificationId: "j1",
  } as const;

  it("prévient le Coordinateur National sous la condition que le dossier soit complet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

    await validerJustification(validationParLaCommission);

    expect(prevenirSiDe).toHaveBeenCalledWith(expect.any(Function), {
      nom: "DOSSIER_A_VALIDER",
      chefId: "c1",
      chefName: "Chef",
      etape: { id: "e3", name: "Leader" },
    });
    const condition = prevenirSiDe.mock.calls[0][0];

    expect(await condition()).toBe(true);
    expect(lireEtat).toHaveBeenCalledWith("c1", { id: "e3", niveau: 3 });
  });

  it("la condition reste fausse tant que le dossier est incomplet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockResolvedValue({ estComplet: false, estValidee: false });

    await validerJustification(validationParLaCommission);

    expect(await prevenirSiDe.mock.calls[0][0]()).toBe(false);
  });

  it("ADR-0001 ligne 37 : la condition reste fausse quand l'étape est déjà validée pour ce chef, même si son dossier est complet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: true });

    await validerJustification(validationParLaCommission);

    expect(await prevenirSiDe.mock.calls[0][0]()).toBe(false);
  });
});

describe("validerJustification", () => {
  it("refuse une justification qui n'existe pas", async () => {
    justificationEnBase(null as never);

    const result = await validerJustification({
      acteur: { id: "ref1", role: "REFERENT" },
      valideurName: "Ref",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_JUSTIFICATION_INTROUVABLE,
    });
    expect(db.etapeReferent.findFirst).not.toHaveBeenCalled();
  });

  it("refuse un référent qui n'est pas assigné à l'étape", async () => {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "SOUMISE",
      objectif: { code: "G8", type: "REALISATION" },
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await validerJustification({
      acteur: { id: "ref1", role: "REFERENT" },
      valideurName: "Ref",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: messageRefusEvaluation("ETAPE2"),
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuse de valider un fil déjà validé", async () => {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "VALIDEE",
      objectif: { code: "G8", type: "REALISATION" },
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await validerJustification({
      acteur: { id: "ref1", role: "REFERENT" },
      valideurName: "Ref",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: `Cette ${LIBELLE_TYPE_OBJECTIF.REALISATION} est déjà validée`,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("ADR-0006 ligne 17 : un évaluateur valide → statut VALIDEE, message système, notifications traitées chez les évaluateurs et chef prévenu", async () => {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "SOUMISE",
      objectif: {
        code: "G8",
        description: "Description G8",
        type: "REALISATION",
      },
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await validerJustification({
      acteur: { id: "ref1", role: "REFERENT" },
      valideurName: "Ref",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: "SYSTEM",
          contenu: "✓ Réalisation validée",
        }),
      }),
    );
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "j1" },
        data: expect.objectContaining({
          statut: "VALIDEE",
          valideeParId: "ref1",
        }),
      }),
    );
    expect(
      db.justification.update.mock.calls[0][0].data.valideeAt,
    ).toBeInstanceOf(Date);
    expect(marquerTraitee).toHaveBeenCalledWith("j1", "c1");
    expect(prevenirDe).toHaveBeenCalledWith({
      nom: "OBJECTIF_VALIDE",
      justification: expect.objectContaining({ id: "j1", chefId: "c1" }),
      valideurName: "Ref",
    });
    expect(prevenirSiDe).not.toHaveBeenCalled();
  });

  it("refuse un référent assigné par erreur à une Étape 3", async () => {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e3",
      statut: "SOUMISE",
      objectif: {
        code: "L9",
        description: "Description L9",
        type: "REALISATION",
      },
      etape: { name: "Leader", niveau: 3, type: "ETAPE3" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await validerJustification({
      acteur: { id: "ref1", role: "REFERENT" },
      valideurName: "Ref",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: messageRefusEvaluation("ETAPE3"),
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("laisse la commission Formation évaluer l'étape 3 sans assignation", async () => {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e3",
      statut: "SOUMISE",
      objectif: {
        code: "L9",
        description: "Description L9",
        type: "REALISATION",
      },
      etape: { name: "Leader", niveau: 3, type: "ETAPE3" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await validerJustification({
      acteur: { id: "cf1", role: "COMMISSION_FORMATION" },
      valideurName: "Commission",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "j1" },
        data: expect.objectContaining({ statut: "VALIDEE" }),
      }),
    );
  });

  it("refuse au Coordinateur National d'évaluer une réalisation", async () => {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e3",
      statut: "SOUMISE",
      objectif: {
        code: "L9",
        description: "Description L9",
        type: "REALISATION",
      },
      etape: { name: "Leader", niveau: 3, type: "ETAPE3" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await validerJustification({
      acteur: { id: "cn1", role: "COORDINATEUR_NATIONAL" },
      valideurName: "Coordinateur",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: messageRefusEvaluation("ETAPE3"),
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("annulerValidation", () => {
  const justificationValidee = {
    id: "j1",
    chefId: "c1",
    etapeId: "e1",
    statut: "VALIDEE",
    objectif: { code: "G8", description: "desc", type: "REALISATION" },
    etape: { name: "E", niveau: 2, type: "ETAPE2" },
    chef: { name: "Chef", email: "chef@test.fr" },
  };

  it("remet la réalisation à valider avec un message système", async () => {
    justificationEnBase(justificationValidee as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await annulerValidation({
      acteur: { id: "ref1", role: "REFERENT" },
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: "SYSTEM",
          contenu: "↺ Validation annulée",
        }),
      }),
    );
    expect(db.justification.update).toHaveBeenCalledWith({
      where: { id: "j1" },
      data: { statut: "SOUMISE", valideeAt: null, valideeParId: null },
    });
  });

  it("refuse quand l'étape du chef est déjà validée", async () => {
    justificationEnBase(justificationValidee as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);
    lireValidee.mockResolvedValue(true);

    const result = await annulerValidation({
      acteur: { id: "ref1", role: "REFERENT" },
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuse une réalisation qui n'est pas validée", async () => {
    justificationEnBase({
      ...justificationValidee,
      statut: "SOUMISE",
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await annulerValidation({
      acteur: { id: "ref1", role: "REFERENT" },
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: `Cette ${LIBELLE_TYPE_OBJECTIF.REALISATION} n'est pas validée`,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuse un référent qui n'évalue pas l'étape", async () => {
    justificationEnBase(justificationValidee as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await annulerValidation({
      acteur: { id: "ref2", role: "REFERENT" },
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: messageRefusEvaluation("ETAPE2"),
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("validerJustification — la Commission assignée à une Étape 2 (ADR-0005, ligne 44)", () => {
  const commission = { id: "cf1", role: "COMMISSION_FORMATION" as const };
  const reussite = {
    id: "j1",
    chefId: "c1",
    etapeId: "e1",
    statut: "SOUMISE",
    objectif: { code: "G8", description: "desc", type: "REALISATION" },
    etape: { name: "E", niveau: 2, type: "ETAPE2" },
    chef: { name: "Chef", email: "chef@x.fr" },
  };

  beforeEach(() => {
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);
  });

  it("ADR-0005 ligne 44 : assignée, elle évalue le travail des autres chefs", async () => {
    justificationEnBase(reussite as never);

    const result = await validerJustification({
      acteur: { id: commission.id, role: commission.role },
      valideurName: "Commission",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
  });

  it("ADR-0005 ligne 44 : assignée, elle n'évalue pas son propre travail", async () => {
    justificationEnBase({ ...reussite, chefId: commission.id } as never);

    const result = await validerJustification({
      acteur: { id: commission.id, role: commission.role },
      valideurName: "Commission",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("validerJustification - statut de départ", () => {
  const validationParLeReferent = {
    acteur: { id: "ref1", role: "REFERENT" },
    valideurName: "Ref",
    justificationId: "j1",
  } as const;

  function justificationAuStatut(
    statut: StatutJustification,
    type: "COMPETENCE" | "REALISATION" = "REALISATION",
  ) {
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut,
      objectif: { code: "G8", description: "Description G8", type },
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
      chef: { name: "Chef", email: "chef@x.fr" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);
  }

  it.each<[StatutJustification, string]>([
    ["BROUILLON", messageNonSoumise("REALISATION")],
    ["VALIDEE", messageDejaValidee("REALISATION")],
  ])(
    "refuse de valider une justification %s, sans rien écrire ni prévenir",
    async (statut, motif) => {
      justificationAuStatut(statut);

      const result = await validerJustification(validationParLeReferent);

      expect(result).toEqual({ success: false, error: motif });
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(db.justification.update).not.toHaveBeenCalled();
      expect(marquerTraitee).not.toHaveBeenCalled();
      expect(prevenirDe).not.toHaveBeenCalled();
    },
  );

  it("refuse de repasser en VALIDEE une compétence auto-validée de l'Étape 2", async () => {
    justificationAuStatut("AUTO_VALIDEE", "COMPETENCE");

    const result = await validerJustification(validationParLeReferent);

    expect(result).toEqual({
      success: false,
      error: messageDejaValidee("COMPETENCE"),
    });
    expect(db.justification.update).not.toHaveBeenCalled();
  });

  it.each<StatutJustification>(["SOUMISE", "DEMANDE_PRECISION"])(
    "valide une justification %s : elle attend un évaluateur",
    async (statut) => {
      justificationAuStatut(statut);

      const result = await validerJustification(validationParLeReferent);

      expect(result.success).toBe(true);
      expect(db.justification.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ statut: "VALIDEE" }),
        }),
      );
    },
  );
});
