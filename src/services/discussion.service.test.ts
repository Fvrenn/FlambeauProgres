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

vi.mock("@/services/storage.service", () => ({
  StorageService: { uploadFile: vi.fn() },
}));

vi.mock("@/services/prevenir.service", () => ({
  prevenir: vi.fn(),
  prevenirSi: vi.fn(),
  marquerTraiteePourEvaluateurs: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import {
  MESSAGE_AUTO_EVALUATION_ANNULER,
  MESSAGE_AUTO_EVALUATION_VALIDER,
} from "@/lib/justification";
import { MESSAGE_PAS_REFERENT_ETAPE_2 } from "@/lib/roles";
import { peutOuvrirJustification } from "@/services/acces.service";
import {
  DiscussionService,
  MESSAGE_FIL_INCLUDE,
} from "@/services/discussion.service";
import { estValideePourChef, getEtatDossier } from "@/services/dossier.service";
import {
  marquerTraiteePourEvaluateurs,
  prevenir,
  prevenirSi,
} from "@/services/prevenir.service";
import { StorageService } from "@/services/storage.service";

const db = vi.mocked(prisma, true);
const lireValidee = vi.mocked(estValideePourChef);
const lireEtat = vi.mocked(getEtatDossier);
const canAccess = vi.mocked(peutOuvrirJustification);
const storage = vi.mocked(StorageService, true);
const prevenirDe = vi.mocked(prevenir);
const prevenirSiDe = vi.mocked(prevenirSi);
const marquerTraitee = vi.mocked(marquerTraiteePourEvaluateurs);

const justificationDuChef = {
  id: "j1",
  chefId: "c1",
  etapeId: "e1",
  statut: "DEMANDE_PRECISION",
  objectif: { code: "G8", description: "Description G8", type: "REALISATION" },
  etape: { name: "E", type: "ETAPE2" },
  chef: { name: "Chef", email: "chef@x.fr" },
};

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

const fichierData = {
  nomOriginal: "photo.jpg",
  nomStockage: "stored-photo.jpg",
  cheminFichier: "justifications/stored-photo.jpg",
  type: "IMAGE" as const,
  mimeType: "image/jpeg",
  taille: 1234,
};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (cb: (tx: typeof db) => unknown) =>
    cb(db),
  );
  db.message.create.mockResolvedValue({ id: "m1" } as never);
  db.justification.update.mockResolvedValue({} as never);
  lireValidee.mockResolvedValue(false);
});

describe("DiscussionService.addMessage", () => {
  it("nests the Fichier create inside the Message when a file is attached", async () => {
    await DiscussionService.addMessage(db as never, {
      justificationId: "j1",
      auteurId: "c1",
      contenu: "voici la photo",
      type: "USER",
      fichierData,
    });

    expect(db.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          justificationId: "j1",
          auteurId: "c1",
          type: "USER",
          fichier: {
            create: expect.objectContaining({
              justificationId: "j1",
              nomOriginal: "photo.jpg",
              nomStockage: "stored-photo.jpg",
            }),
          },
        }),
        include: MESSAGE_FIL_INCLUDE,
      }),
    );
  });

  it("leaves fichier undefined when no file is attached", async () => {
    await DiscussionService.addMessage(db as never, {
      justificationId: "j1",
      auteurId: "c1",
      contenu: "juste du texte",
      type: "USER",
    });

    const data = db.message.create.mock.calls[0][0].data;

    expect(data.fichier).toBeUndefined();
  });
});

describe("DiscussionService.getThread", () => {
  it("refuses access when peutOuvrirJustification returns false", async () => {
    canAccess.mockResolvedValue(false);

    const result = await DiscussionService.getThread("u1", "CHEF", "j1");

    expect(result.success).toBe(false);
    expect(db.justification.findUnique).not.toHaveBeenCalled();
  });

  it("fails when the justification does not exist", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(null as never);

    const result = await DiscussionService.getThread("u1", "CHEF", "j1");

    expect(result.success).toBe(false);
  });

  it("returns the ordered thread on success", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase({
      id: "j1",
      statut: "SOUMISE",
      objectif: { code: "G8", description: "desc", type: "REALISATION" },
      chef: { id: "c1", name: "Chef" },
      messages: [{ id: "m1" }, { id: "m2" }],
    } as never);

    const result = await DiscussionService.getThread("c1", "CHEF", "j1");

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.justificationId).toBe("j1");
    expect(result.data.statut).toBe("SOUMISE");
    expect(result.data.objectif.code).toBe("G8");
    expect(result.data.chef.name).toBe("Chef");
    expect(result.data.messages).toHaveLength(2);
    expect(result.data.etapeValidee).toBe(false);
  });

  it("ADR-0001 ligne 32 : n'envoie au navigateur que l'identité des auteurs et l'identité des fichiers", async () => {
    canAccess.mockResolvedValue(true);
    db.justification.findUnique.mockResolvedValue(null as never);

    await DiscussionService.getThread("c1", "CHEF", "j1");

    expect(db.justification.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          messages: expect.objectContaining({ include: MESSAGE_FIL_INCLUDE }),
        }),
      }),
    );
    expect(MESSAGE_FIL_INCLUDE).toEqual({
      auteur: { select: { id: true, name: true, image: true } },
      fichier: { select: { id: true, nomOriginal: true, mimeType: true } },
    });
  });
});

describe("DiscussionService.postMessage", () => {
  it("rejects an empty message before any authz check", async () => {
    const result = await DiscussionService.postMessage({
      viewerId: "c1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(canAccess).not.toHaveBeenCalled();
  });

  it("refuses access when peutOuvrirJustification returns false", async () => {
    canAccess.mockResolvedValue(false);

    const result = await DiscussionService.postMessage({
      viewerId: "u1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
      contenu: "coucou",
    });

    expect(result.success).toBe(false);
    expect(db.justification.findUnique).not.toHaveBeenCalled();
  });

  it("blocks posting once the thread is VALIDEE (read-only)", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "VALIDEE",
      objectif: { code: "G8", type: "REALISATION" },
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
      chef: { name: "Chef" },
    } as never);

    const result = await DiscussionService.postMessage({
      viewerId: "c1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
      contenu: "encore un mot",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("chef post → statut SOUMISE + prévient les évaluateurs de l'étape", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(justificationDuChef);

    const result = await DiscussionService.postMessage({
      viewerId: "c1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
      contenu: "ma réponse",
    });

    expect(result.success).toBe(true);
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "j1" },
        data: expect.objectContaining({ statut: "SOUMISE" }),
      }),
    );
    expect(
      db.justification.update.mock.calls[0][0].data.soumiseAt,
    ).toBeInstanceOf(Date);
    expect(prevenirDe).toHaveBeenCalledWith({
      nom: "MESSAGE_DU_CHEF",
      justification: expect.objectContaining({ id: "j1", chefId: "c1" }),
      message: { auteur: "Chef", texte: "ma réponse" },
    });
    expect(marquerTraitee).not.toHaveBeenCalled();
  });

  it("ADR-0006 ligne 8 : le message du chef est enregistré une seule fois et la notification part après l'enregistrement", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(justificationDuChef);

    const result = await DiscussionService.postMessage({
      viewerId: "c1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
      contenu: "ma réponse",
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledTimes(1);
    expect(prevenirDe).toHaveBeenCalledTimes(1);
    expect(db.message.create.mock.invocationCallOrder[0]).toBeLessThan(
      prevenirDe.mock.invocationCallOrder[0],
    );
  });

  it("ADR-0006 ligne 16 : un évaluateur répond → statut DEMANDE_PRECISION, notifications traitées chez les évaluateurs et chef prévenu", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "SOUMISE",
      objectif: { code: "G8", type: "REALISATION" },
      etape: { name: "E", niveau: 2, type: "ETAPE2" },
      chef: { name: "Chef" },
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.postMessage({
      viewerId: "ref1",
      viewerRole: "REFERENT",
      authorName: "Ref",
      justificationId: "j1",
      contenu: "peux-tu préciser ?",
    });

    expect(result.success).toBe(true);
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ statut: "DEMANDE_PRECISION" }),
      }),
    );
    expect(
      db.justification.update.mock.calls[0][0].data.soumiseAt,
    ).toBeUndefined();
    expect(marquerTraitee).toHaveBeenCalledWith("j1", "c1");
    expect(prevenirDe).toHaveBeenCalledWith({
      nom: "MESSAGE_D_EVALUATEUR",
      justification: expect.objectContaining({ id: "j1", chefId: "c1" }),
      message: { auteur: "Ref", texte: "peux-tu préciser ?" },
    });
  });

  it("accepts a file-only message (no text)", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(justificationDuChef);

    const result = await DiscussionService.postMessage({
      viewerId: "c1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
      fichierData,
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contenu: null }),
      }),
    );
  });
});

describe("DiscussionService.postMessage - étape 3", () => {
  const justificationEtape3 = {
    id: "j1",
    chefId: "c1",
    etapeId: "e3",
    statut: "SOUMISE",
    objectif: { code: "L1", type: "COMPETENCE" },
    etape: { name: "Leader", niveau: 3, type: "ETAPE3" },
    chef: { name: "Chef" },
  };

  it("laisse le Coordinateur National lire mais pas demander de précisions", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await DiscussionService.postMessage({
      viewerId: "cn1",
      viewerRole: "COORDINATEUR_NATIONAL",
      authorName: "CN",
      justificationId: "j1",
      contenu: "précise",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("laisse un référent assigné par erreur à l'étape 3 hors de l'évaluation", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.postMessage({
      viewerId: "ref1",
      viewerRole: "REFERENT",
      authorName: "Ref",
      justificationId: "j1",
      contenu: "précise",
    });

    expect(result.success).toBe(false);
  });

  it("laisse la commission Formation demander des précisions", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await DiscussionService.postMessage({
      viewerId: "cf1",
      viewerRole: "COMMISSION_FORMATION",
      authorName: "Commission",
      justificationId: "j1",
      contenu: "précise",
    });

    expect(result.success).toBe(true);
  });
});

describe("DiscussionService.validateRealisation - dossier", () => {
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

    const result = await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  const validationParLaCommission = {
    referentId: "cf1",
    referentName: "Commission",
    referentRole: "COMMISSION_FORMATION",
    justificationId: "j1",
  } as const;

  it("prévient le Coordinateur National sous la condition que le dossier soit complet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

    await DiscussionService.validateRealisation(validationParLaCommission);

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

    await DiscussionService.validateRealisation(validationParLaCommission);

    expect(await prevenirSiDe.mock.calls[0][0]()).toBe(false);
  });

  it("ADR-0001 ligne 37 : la condition reste fausse quand l'étape est déjà validée pour ce chef, même si son dossier est complet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: true });

    await DiscussionService.validateRealisation(validationParLaCommission);

    expect(await prevenirSiDe.mock.calls[0][0]()).toBe(false);
  });
});

describe("DiscussionService.validateRealisation", () => {
  it("fails when the justification does not exist", async () => {
    justificationEnBase(null as never);

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(db.etapeReferent.findFirst).not.toHaveBeenCalled();
  });

  it("refuses a referent who is not assigned to the etape", async () => {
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

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses to validate an already VALIDEE thread", async () => {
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

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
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

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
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
      referentName: "Ref",
    });
    expect(prevenirSiDe).not.toHaveBeenCalled();
  });

  it("refuses a referent assigned to an etape 3 profil", async () => {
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

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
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

    const result = await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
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

    const result = await DiscussionService.validateRealisation({
      referentId: "cn1",
      referentName: "Coordinateur",
      referentRole: "COORDINATEUR_NATIONAL",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("DiscussionService.stockerPieceJointe", () => {
  it("ne stocke rien sans fichier", async () => {
    const result = await DiscussionService.stockerPieceJointe(undefined);

    expect(result).toEqual({ success: true, data: null });
    expect(storage.uploadFile).not.toHaveBeenCalled();
  });

  it("décrit le fichier stocké pour l'enregistrer en base", async () => {
    storage.uploadFile.mockResolvedValue({
      fileName: "abc.png",
      storedPath: "justifications/abc.png",
    } as never);
    const file = new File(["x"], "photo.png", { type: "image/png" });

    const result = await DiscussionService.stockerPieceJointe(file);

    expect(result).toEqual({
      success: true,
      data: {
        nomOriginal: "photo.png",
        nomStockage: "abc.png",
        cheminFichier: "justifications/abc.png",
        type: "IMAGE",
        mimeType: "image/png",
        taille: 1,
      },
    });
  });

  it("renvoie le message du refus quand le fichier n'est pas accepté", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    storage.uploadFile.mockRejectedValue(new Error("Fichier trop volumineux"));
    const file = new File(["x"], "doc.pdf", { type: "application/pdf" });

    const result = await DiscussionService.stockerPieceJointe(file);

    expect(result).toEqual({
      success: false,
      error: "Fichier trop volumineux",
    });
  });
});

describe("DiscussionService.annulerValidation", () => {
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

    const result = await DiscussionService.annulerValidation({
      referentId: "ref1",
      referentRole: "REFERENT",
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

    const result = await DiscussionService.annulerValidation({
      referentId: "ref1",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuse une réalisation qui n'est pas validée", async () => {
    justificationEnBase({
      ...justificationValidee,
      statut: "SOUMISE",
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.annulerValidation({
      referentId: "ref1",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuse un référent qui n'évalue pas l'étape", async () => {
    justificationEnBase(justificationValidee as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const result = await DiscussionService.annulerValidation({
      referentId: "ref2",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("DiscussionService - droits de l'admin (ADR-0001)", () => {
  const justificationEtape2 = {
    id: "j1",
    chefId: "c1",
    etapeId: "e1",
    statut: "SOUMISE",
    objectif: { code: "G8", description: "desc", type: "REALISATION" },
    etape: { name: "E", niveau: 2, type: "ETAPE2" },
    chef: { name: "Chef", email: "chef@x.fr" },
  };
  const justificationEtape3 = {
    ...justificationEtape2,
    etapeId: "e3",
    etape: { name: "Leader", niveau: 3, type: "ETAPE3" },
  };
  const admin = { id: "admin1", role: "ADMIN" as const };

  beforeEach(() => {
    canAccess.mockResolvedValue(true);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
  });

  it("laisse un admin sans assignation évaluer une étape 2", async () => {
    justificationEnBase(justificationEtape2 as never);

    const result = await DiscussionService.validateRealisation({
      referentId: admin.id,
      referentName: "Admin",
      referentRole: admin.role,
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
  });

  it("laisse un admin demander une précision sur une étape 3", async () => {
    justificationEnBase(justificationEtape3 as never);

    const result = await DiscussionService.postMessage({
      viewerId: admin.id,
      viewerRole: admin.role,
      authorName: "Admin",
      justificationId: "j1",
      contenu: "précise",
    });

    expect(result.success).toBe(true);
  });

  it("ADR-0001 ligne 16 : laisse un admin valider sa propre réalisation, pour essayer l'app de bout en bout", async () => {
    justificationEnBase({ ...justificationEtape2, chefId: admin.id } as never);

    const result = await DiscussionService.validateRealisation({
      referentId: admin.id,
      referentName: "Admin",
      referentRole: admin.role,
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
  });

  it("ADR-0001 ligne 15 : refuse à un référent assigné de valider sa propre réalisation", async () => {
    justificationEnBase({ ...justificationEtape2, chefId: "ref1" } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 15 : refuse à un référent assigné d'annuler la validation de son propre travail", async () => {
    justificationEnBase({
      ...justificationEtape2,
      chefId: "ref1",
      statut: "VALIDEE",
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.annulerValidation({
      referentId: "ref1",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_ANNULER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 15 : refuse à la commission d'annuler la validation de son propre travail (étape 3)", async () => {
    justificationEnBase({
      ...justificationEtape3,
      chefId: "cf1",
      statut: "VALIDEE",
    } as never);

    const result = await DiscussionService.annulerValidation({
      referentId: "cf1",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_ANNULER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 16 : laisse un admin annuler la validation de son propre travail", async () => {
    justificationEnBase({
      ...justificationEtape2,
      chefId: admin.id,
      statut: "VALIDEE",
    } as never);

    const result = await DiscussionService.annulerValidation({
      referentId: admin.id,
      referentRole: admin.role,
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
  });
});

describe("DiscussionService — la Commission assignée à une Étape 2 (ADR-0005, ligne 44)", () => {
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
    canAccess.mockResolvedValue(true);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);
  });

  it("ADR-0005 ligne 44 : assignée, elle évalue le travail des autres chefs", async () => {
    justificationEnBase(reussite as never);

    const result = await DiscussionService.validateRealisation({
      referentId: commission.id,
      referentName: "Commission",
      referentRole: commission.role,
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
  });

  it("ADR-0005 ligne 44 : assignée, elle n'évalue pas son propre travail", async () => {
    justificationEnBase({ ...reussite, chefId: commission.id } as never);

    const result = await DiscussionService.validateRealisation({
      referentId: commission.id,
      referentName: "Commission",
      referentRole: commission.role,
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("ADR-0006 : une panne de notification ne fait pas échouer l'action (avec la vraie interface de notification)", () => {
  const justificationEtape3 = {
    ...justificationDuChef,
    etapeId: "e3",
    objectif: { code: "L9", description: "Rapport", type: "REALISATION" },
    etape: { name: "Leader", type: "ETAPE3" },
    chef: { name: "Chef", email: "chef@x.fr" },
  };
  const panne = new Error("panne de base");

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const vrai = await vi.importActual<
      typeof import("@/services/prevenir.service")
    >("@/services/prevenir.service");

    prevenirDe.mockImplementation(vrai.prevenir);
    prevenirSiDe.mockImplementation(vrai.prevenirSi);
    marquerTraitee.mockImplementation(vrai.marquerTraiteePourEvaluateurs);
    canAccess.mockResolvedValue(true);
    db.notification.createMany.mockRejectedValue(panne);
    db.notification.updateMany.mockRejectedValue(panne);
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "ref1", email: "ref@x.fr" } },
    ] as never);
    db.user.findMany.mockResolvedValue([
      { id: "cn1", email: "cn@x.fr" },
    ] as never);
  });

  it("ADR-0006 ligne 8 : le message du chef reste enregistré une seule fois, avec un succès", async () => {
    justificationEnBase(justificationDuChef);

    const result = await DiscussionService.postMessage({
      viewerId: "c1",
      viewerRole: "CHEF",
      authorName: "Chef",
      justificationId: "j1",
      contenu: "ma réponse",
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("MESSAGE_DU_CHEF, justification j1"),
      panne,
    );
  });

  it("ADR-0006 lignes 9 et 13 : la réponse d'un évaluateur reste un succès quand le marquage et la notification échouent", async () => {
    justificationEnBase({
      ...justificationDuChef,
      statut: "SOUMISE",
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.postMessage({
      viewerId: "ref1",
      viewerRole: "REFERENT",
      authorName: "Ref",
      justificationId: "j1",
      contenu: "précise",
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("traitée, justification j1"),
      panne,
    );
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("MESSAGE_D_EVALUATEUR, justification j1"),
      panne,
    );
  });

  it("ADR-0006 lignes 10 et 13 : l'objectif reste validé quand le marquage et la notification échouent", async () => {
    justificationEnBase({
      ...justificationDuChef,
      statut: "SOUMISE",
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.validateRealisation({
      referentId: "ref1",
      referentName: "Ref",
      referentRole: "REFERENT",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(db.justification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ statut: "VALIDEE" }),
      }),
    );
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("OBJECTIF_VALIDE, justification j1"),
      panne,
    );
  });

  it("ADR-0006 ligne 15 : si la vérification du dossier complet échoue, la validation reste un succès et l'échec est journalisé", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockRejectedValue(panne);

    const result = await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("DOSSIER_A_VALIDER, chef c1, étape e3"),
      panne,
    );
  });

  it("ADR-0006 : la notification du Coordinateur National qui échoue ne fait pas échouer la validation", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

    const result = await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("DOSSIER_A_VALIDER, chef c1, étape e3"),
      panne,
    );
  });
});

describe("lecture seule d'une Étape 2 par la Commission et la Coordination (ADR-0001, lignes 40, 41, 43 et 45, avec le vrai prédicat d'ouverture)", () => {
  const justificationEtape2 = {
    id: "j1",
    chefId: "c1",
    etapeId: "e2",
    statut: "SOUMISE",
    objectif: { code: "G8", description: "desc", type: "REALISATION" },
    etape: { name: "Cuisine", niveau: 2, type: "ETAPE2" },
    chef: { id: "c1", name: "Chef", email: "chef@x.fr" },
    messages: [{ id: "m1" }],
  };
  const lecteurs = [
    { id: "cf1", role: "COMMISSION_FORMATION", nom: "Commission" },
    { id: "cn1", role: "COORDINATEUR_NATIONAL", nom: "Coordination" },
  ] as const;

  beforeEach(async () => {
    const reel = await vi.importActual<
      typeof import("@/services/acces.service")
    >("@/services/acces.service");

    canAccess.mockImplementation(reel.peutOuvrirJustification);
    justificationEnBase(justificationEtape2 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
  });

  it.each(lecteurs)(
    "ADR-0001 ligne 40 : $role non assigné lit le fil d'une justification d'Étape 2",
    async ({ id, role }) => {
      const result = await DiscussionService.getThread(id, role, "j1");

      expect(result.success).toBe(true);
      expect(result.success && result.data.messages).toHaveLength(1);
    },
  );

  it.each(lecteurs)(
    "ADR-0001 ligne 41 : $role non assigné ne peut pas écrire dans ce fil, le refus dit que seul le référent évalue",
    async ({ id, role, nom }) => {
      const result = await DiscussionService.postMessage({
        viewerId: id,
        viewerRole: role,
        authorName: nom,
        justificationId: "j1",
        contenu: "oui",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_PAS_REFERENT_ETAPE_2,
      });
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(db.message.create).not.toHaveBeenCalled();
      expect(prevenirDe).not.toHaveBeenCalled();
    },
  );

  it.each(lecteurs)(
    "ADR-0001 ligne 45 : $role non assigné ne peut ni valider ni annuler la validation d'une réalisation d'Étape 2, avec le même texte que l'écran",
    async ({ id, role, nom }) => {
      const validation = await DiscussionService.validateRealisation({
        referentId: id,
        referentName: nom,
        referentRole: role,
        justificationId: "j1",
      });
      const annulation = await DiscussionService.annulerValidation({
        referentId: id,
        referentRole: role,
        justificationId: "j1",
      });

      expect(validation).toEqual({
        success: false,
        error: MESSAGE_PAS_REFERENT_ETAPE_2,
      });
      expect(annulation).toEqual({
        success: false,
        error: MESSAGE_PAS_REFERENT_ETAPE_2,
      });
      expect(db.$transaction).not.toHaveBeenCalled();
    },
  );

  it("ADR-0001 ligne 4 : la Commission assignée à cette Étape 2 écrit toujours dans le fil", async () => {
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.postMessage({
      viewerId: "cf1",
      viewerRole: "COMMISSION_FORMATION",
      authorName: "Commission",
      justificationId: "j1",
      contenu: "peux-tu préciser ?",
    });

    expect(result.success).toBe(true);
  });

  it("ADR-0001 ligne 43 : la Commission assignée qui évalue son propre travail lit le texte qui renvoie à un autre encadrant", async () => {
    justificationEnBase({ ...justificationEtape2, chefId: "cf1" } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    const result = await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_AUTO_EVALUATION_VALIDER,
    });
  });
});
