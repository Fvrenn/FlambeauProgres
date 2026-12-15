import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    justification: {
      findUnique: vi.fn(),
      update: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    etapeReferent: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
    notification: { createMany: vi.fn(), deleteMany: vi.fn() },
    message: { create: vi.fn() },
    objectif: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  };

  return { prisma };
});

vi.mock("@/services/etape.service", () => ({
  EtapeService: { verifierAcces: vi.fn() },
}));

vi.mock("@/services/dossier.service", () => ({
  estValideePourChef: vi.fn(),
}));

vi.mock("@/services/prevenir.service", () => ({
  prevenir: vi.fn(),
  supprimerPourEvaluateurs: vi.fn(),
}));

import { LIBELLE_TYPE_OBJECTIF } from "@/lib/justification";
import {
  MESSAGE_COMPETENCE_A_DECRIRE,
  MESSAGE_OBJECTIF_INTROUVABLE,
  MESSAGE_SOUMISSION_VIDE,
  MESSAGE_TEXTE_OBLIGATOIRE,
} from "@/services/justification.service";
import { MESSAGES_REFUS_ACCES } from "@/lib/parcours";
import { messageDejaValidee } from "@/lib/statut-de-depart";
import { prisma } from "@/lib/prisma";
import { estValideePourChef } from "@/services/dossier.service";
import { EtapeService } from "@/services/etape.service";
import { JustificationService } from "@/services/justification.service";
import {
  prevenir,
  supprimerPourEvaluateurs,
} from "@/services/prevenir.service";

const db = vi.mocked(prisma, true);
const etapeService = vi.mocked(EtapeService, true);
const lireValidee = vi.mocked(estValideePourChef);
const prevenirDe = vi.mocked(prevenir);
const supprimer = vi.mocked(supprimerPourEvaluateurs);

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (cb: (tx: typeof db) => unknown) =>
    cb(db),
  );
  db.message.create.mockResolvedValue({ id: "m1" } as never);
  etapeService.verifierAcces.mockResolvedValue({ success: true });
  lireValidee.mockResolvedValue(false);
});

describe("JustificationService - étape verrouillée", () => {
  const refus = {
    success: false as const,
    error: MESSAGES_REFUS_ACCES["specialite-manquante"],
  };

  beforeEach(() => {
    etapeService.verifierAcces.mockResolvedValue(refus);
  });

  it("refuse une compétence d'une étape verrouillée", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "COMPETENCE",
      etapeId: "e1",
      etape: { niveau: 2 },
      texteRequis: false,
    } as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
    });

    expect(result).toEqual(refus);
    expect(db.justification.create).not.toHaveBeenCalled();
    expect(db.justification.update).not.toHaveBeenCalled();
  });

  it("refuse une réalisation d'une étape verrouillée", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "REALISATION",
      etapeId: "e1",
      texteRequis: false,
    } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
      fichierData: null,
    });

    expect(result).toEqual(refus);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("JustificationService.submitCompetence - étape 3", () => {
  const competenceEtape3 = {
    id: "o1",
    code: "L1",
    description: "Vision",
    type: "COMPETENCE",
    etapeId: "e3",
    etape: { niveau: 3, name: "Leader", type: "ETAPE3" },
    texteRequis: true,
  };

  it("envoie la compétence en évaluation à la commission au lieu de l'auto-valider", async () => {
    db.objectif.findUnique.mockResolvedValue(competenceEtape3 as never);
    db.justification.findFirst.mockResolvedValue(null as never);
    db.justification.create.mockResolvedValue({ id: "j1" } as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "Mon expérience",
    });

    expect(result.success).toBe(true);
    expect(db.justification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ statut: "SOUMISE" }),
    });
    expect(db.message.create).toHaveBeenCalled();
    expect(prevenirDe).toHaveBeenCalledWith({
      nom: "JUSTIFICATION_SOUMISE",
      justificationId: "j1",
      chefName: "Chef",
      objectif: expect.objectContaining({ code: "L1", type: "COMPETENCE" }),
      etape: { id: "e3", name: "Leader", type: "ETAPE3" },
    });
  });

  it("refuse une compétence dont le texte est obligatoire quand il est vide", async () => {
    db.objectif.findUnique.mockResolvedValue(competenceEtape3 as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "   ",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_TEXTE_OBLIGATOIRE,
    });
    expect(db.justification.create).not.toHaveBeenCalled();
    expect(prevenirDe).not.toHaveBeenCalled();
  });

  it("refuse une compétence sans texte requis mais vide : elle part à l'évaluation, il faut la décrire", async () => {
    db.objectif.findUnique.mockResolvedValue({
      ...competenceEtape3,
      texteRequis: false,
    } as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_COMPETENCE_A_DECRIRE,
    });
    expect(db.justification.create).not.toHaveBeenCalled();
    expect(prevenirDe).not.toHaveBeenCalled();
  });

  it("refuse de resoumettre une compétence déjà validée par la commission", async () => {
    db.objectif.findUnique.mockResolvedValue(competenceEtape3 as never);
    db.justification.findFirst.mockResolvedValue({
      id: "j1",
      statut: "VALIDEE",
    } as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "Encore",
    });

    expect(result).toEqual({
      success: false,
      error: messageDejaValidee("COMPETENCE"),
    });
  });
});

describe("JustificationService.submitCompetence", () => {
  it("fails when the objectif is not found", async () => {
    db.objectif.findUnique.mockResolvedValue(null as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_OBJECTIF_INTROUVABLE,
    });
  });

  it("rejects an objectif that is not a COMPETENCE", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "REALISATION",
      etapeId: "e1",
    } as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
    });

    expect(result).toEqual({
      success: false,
      error: `Cet objectif n'est pas une ${LIBELLE_TYPE_OBJECTIF.COMPETENCE}`,
    });
    expect(db.justification.create).not.toHaveBeenCalled();
  });

  it("creates an AUTO_VALIDEE justification when none exists yet", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "COMPETENCE",
      etapeId: "e1",
      etape: { niveau: 2 },
    } as never);
    db.justification.findFirst.mockResolvedValue(null as never);
    db.justification.create.mockResolvedValue({} as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
    });

    expect(result.success).toBe(true);
    expect(db.justification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          chefId: "c1",
          objectifId: "o1",
          statut: "AUTO_VALIDEE",
          valideeAt: expect.any(Date),
        }),
      }),
    );
  });

  it("updates the existing justification instead of creating a new one", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "COMPETENCE",
      etapeId: "e1",
      etape: { niveau: 2 },
    } as never);
    db.justification.findFirst.mockResolvedValue({ id: "j-existing" } as never);
    db.justification.update.mockResolvedValue({} as never);

    const result = await JustificationService.submitCompetence({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
    });

    expect(result.success).toBe(true);
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "j-existing" } }),
    );
    expect(db.justification.create).not.toHaveBeenCalled();
  });
});

describe("JustificationService.submitRealisation", () => {
  it("rejects an objectif that is not a REALISATION", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "COMPETENCE",
      etapeId: "e1",
      etape: { niveau: 2 },
    } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
      fichierData: null,
    });

    expect(result).toEqual({
      success: false,
      error: "Cet objectif n'est pas une réalisation",
    });
    expect(db.justification.create).not.toHaveBeenCalled();
  });

  it("rejects an objectif that is not a REALISATION", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "COMPETENCE",
      etapeId: "e1",
      etape: { name: "E", niveau: 2 },
    } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "txt",
      fichierData: null,
    });

    expect(result).toEqual({
      success: false,
      error: `Cet objectif n'est pas une ${LIBELLE_TYPE_OBJECTIF.REALISATION}`,
    });
    expect(db.message.create).not.toHaveBeenCalled();
  });

  it("rejects a submission with neither text nor file", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "REALISATION",
      etapeId: "e1",
      etape: { name: "E" },
    } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "   ",
      fichierData: null,
    });

    expect(result).toEqual({ success: false, error: MESSAGE_SOUMISSION_VIDE });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("creates a SOUMISE justification with a first message and notifies the referents", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "REALISATION",
      etapeId: "e1",
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
    } as never);
    db.justification.findFirst.mockResolvedValue(null as never);
    db.justification.create.mockResolvedValue({ id: "j-new" } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "ma réalisation",
      fichierData: null,
    });

    expect(result.success).toBe(true);
    expect(db.justification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ statut: "SOUMISE" }),
      }),
    );
    expect(db.message.create).toHaveBeenCalledTimes(1);
    expect(prevenirDe).toHaveBeenCalledTimes(1);
    expect(prevenirDe).toHaveBeenCalledWith(
      expect.objectContaining({
        nom: "JUSTIFICATION_SOUMISE",
        justificationId: "j-new",
        etape: { id: "e1", name: "E", type: "ETAPE2" },
      }),
    );
  });

  it("re-submits an existing justification by updating it (no duplicate create)", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      type: "REALISATION",
      etapeId: "e1",
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
    } as never);
    db.justification.findFirst.mockResolvedValue({ id: "j-existing" } as never);
    db.justification.update.mockResolvedValue({ id: "j-existing" } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "nouvelle version",
      fichierData: null,
    });

    expect(result.success).toBe(true);
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "j-existing" },
        data: expect.objectContaining({ statut: "SOUMISE" }),
      }),
    );
    expect(db.justification.create).not.toHaveBeenCalled();
    expect(db.message.create).toHaveBeenCalledTimes(1);
  });
});

describe("ADR-0006 : une panne de notification ne fait pas échouer l'action (avec la vraie interface de notification)", () => {
  const panne = new Error("panne de base");

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const vrai = await vi.importActual<
      typeof import("@/services/prevenir.service")
    >("@/services/prevenir.service");

    prevenirDe.mockImplementation(vrai.prevenir);
    supprimer.mockImplementation(vrai.supprimerPourEvaluateurs);
    db.notification.createMany.mockRejectedValue(panne);
    db.notification.deleteMany.mockRejectedValue(panne);
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "ref1", email: "ref@x.fr" } },
    ] as never);
  });

  it("ADR-0006 ligne 12 : la justification soumise reste enregistrée, avec un succès", async () => {
    db.objectif.findUnique.mockResolvedValue({
      id: "o1",
      code: "G8",
      description: "Description",
      type: "REALISATION",
      etapeId: "e1",
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
    } as never);
    db.justification.findFirst.mockResolvedValue(null as never);
    db.justification.create.mockResolvedValue({ id: "j-new" } as never);

    const result = await JustificationService.submitRealisation({
      chefId: "c1",
      chefName: "Chef",
      objectifId: "o1",
      contenu: "ma réalisation",
      fichierData: null,
    });

    expect(result).toEqual({ success: true });
    expect(db.justification.create).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("JUSTIFICATION_SOUMISE, justification j-new"),
      panne,
    );
  });
});
