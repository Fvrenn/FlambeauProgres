import type { Objectif, TypeObjectif } from "@prisma/client";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    justification: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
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
  MESSAGE_PREUVE_OBLIGATOIRE,
  MESSAGE_SOUMISSION_VIDE,
  MESSAGE_TEXTE_OBLIGATOIRE,
} from "@/lib/saisie-justification";
import { MESSAGE_OBJECTIF_INTROUVABLE } from "@/services/justification.service";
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

const demande = { chefId: "c1", chefName: "Chef", objectifId: "o1" };

function objectifEnBase(
  type: TypeObjectif,
  options: Partial<Pick<Objectif, "texteRequis" | "fichiersRequis">> = {},
) {
  const objectif = {
    id: "o1",
    etapeId: "e1",
    code: "G8",
    description: "Description",
    type,
    etape: { name: "E", niveau: 2, type: "ETAPE2" },
    texteRequis: false,
    fichiersRequis: false,
    ...options,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  db.objectif.findUnique.mockResolvedValue(objectif);
}

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (cb: (tx: typeof db) => unknown) =>
    cb(db),
  );
  db.justification.updateMany.mockResolvedValue({ count: 1 });
  db.justification.findFirst.mockResolvedValue(null);
  db.justification.create.mockResolvedValue({ id: "j1" } as never);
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
    objectifEnBase("COMPETENCE");

    const result = await JustificationService.submitCompetence({
      ...demande,
      contenu: "txt",
    });

    expect(result).toEqual(refus);
    expect(db.justification.create).not.toHaveBeenCalled();
    expect(db.justification.updateMany).not.toHaveBeenCalled();
  });

  it("refuse une réalisation d'une étape verrouillée", async () => {
    objectifEnBase("REALISATION");

    const result = await JustificationService.submitRealisation({
      ...demande,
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

    const result = await JustificationService.submitCompetence({
      ...demande,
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
      ...demande,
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
      ...demande,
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
      ...demande,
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
    db.objectif.findUnique.mockResolvedValue(null);

    const result = await JustificationService.submitCompetence({
      ...demande,
      contenu: "txt",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_OBJECTIF_INTROUVABLE,
    });
  });

  it("rejects an objectif that is not a COMPETENCE", async () => {
    objectifEnBase("REALISATION");

    const result = await JustificationService.submitCompetence({
      ...demande,
      contenu: "txt",
    });

    expect(result).toEqual({
      success: false,
      error: `Cet objectif n'est pas une ${LIBELLE_TYPE_OBJECTIF.COMPETENCE}`,
    });
    expect(db.justification.create).not.toHaveBeenCalled();
  });

  it("creates an AUTO_VALIDEE justification when none exists yet", async () => {
    objectifEnBase("COMPETENCE");

    const result = await JustificationService.submitCompetence({
      ...demande,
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
    objectifEnBase("COMPETENCE");
    db.justification.findFirst.mockResolvedValue({
      id: "j-existing",
      statut: "BROUILLON",
    } as never);

    const result = await JustificationService.submitCompetence({
      ...demande,
      contenu: "txt",
    });

    expect(result.success).toBe(true);
    expect(db.justification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "j-existing", statut: "BROUILLON" },
      }),
    );
    expect(db.justification.create).not.toHaveBeenCalled();
  });
});

describe("JustificationService.submitRealisation", () => {
  it("rejects an objectif that is not a REALISATION", async () => {
    objectifEnBase("COMPETENCE");

    const result = await JustificationService.submitRealisation({
      ...demande,
      contenu: "txt",
      fichierData: null,
    });

    expect(result).toEqual({
      success: false,
      error: "Cet objectif n'est pas une réalisation",
    });
    expect(db.justification.create).not.toHaveBeenCalled();
    expect(db.message.create).not.toHaveBeenCalled();
  });

  it("refuse le texte seul quand la preuve est obligatoire", async () => {
    objectifEnBase("REALISATION", { fichiersRequis: true });
    const resultat = await JustificationService.submitRealisation({
      ...demande,
      contenu: "texte",
      fichierData: null,
    });

    expect(resultat).toEqual({
      success: false,
      error: MESSAGE_PREUVE_OBLIGATOIRE,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("accepte une preuve seule si le texte est facultatif", async () => {
    objectifEnBase("REALISATION", { fichiersRequis: true });
    const fichierData = {
      nomOriginal: "preuve.pdf",
      nomStockage: "a.pdf",
      cheminFichier: "justifications/a.pdf",
      type: "DOCUMENT" as const,
      mimeType: "application/pdf",
      taille: 123,
    };
    const resultat = await JustificationService.submitRealisation({
      ...demande,
      contenu: "",
      fichierData,
    });

    expect(resultat).toEqual({ success: true });
    expect(db.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fichier: { create: { justificationId: "j1", ...fichierData } },
        }),
      }),
    );
  });

  it("rejects a submission with neither text nor file", async () => {
    objectifEnBase("REALISATION");

    const result = await JustificationService.submitRealisation({
      ...demande,
      contenu: "   ",
      fichierData: null,
    });

    expect(result).toEqual({ success: false, error: MESSAGE_SOUMISSION_VIDE });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("creates a SOUMISE justification with a first message and notifies the referents", async () => {
    objectifEnBase("REALISATION");
    db.justification.create.mockResolvedValue({ id: "j-new" } as never);

    const result = await JustificationService.submitRealisation({
      ...demande,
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

  it("ne rouvre pas une réalisation validée pendant sa resoumission", async () => {
    objectifEnBase("REALISATION");
    db.justification.findFirst.mockResolvedValue({
      id: "j1",
      statut: "SOUMISE",
    } as never);
    db.justification.updateMany.mockResolvedValue({ count: 0 });
    const result = await JustificationService.submitRealisation({
      ...demande,
      contenu: "texte",
      fichierData: null,
    });

    expect(result.success).toBe(false);
    expect(db.justification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "j1", statut: "SOUMISE" } }),
    );
    expect(db.message.create).not.toHaveBeenCalled();
    expect(prevenirDe).not.toHaveBeenCalled();
  });

  it("re-submits an existing justification by updating it (no duplicate create)", async () => {
    objectifEnBase("REALISATION");
    db.justification.findFirst.mockResolvedValue({
      id: "j-existing",
      statut: "BROUILLON",
    } as never);

    const result = await JustificationService.submitRealisation({
      ...demande,
      contenu: "nouvelle version",
      fichierData: null,
    });

    expect(result.success).toBe(true);
    expect(db.justification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "j-existing", statut: "BROUILLON" },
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
    objectifEnBase("REALISATION");
    db.justification.create.mockResolvedValue({ id: "j-new" } as never);

    const result = await JustificationService.submitRealisation({
      ...demande,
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
