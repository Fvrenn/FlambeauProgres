import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    justification: { findUnique: vi.fn(), update: vi.fn() },
    etape: { findUnique: vi.fn() },
    etapeReferent: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findMany: vi.fn() },
    notification: {
      create: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
    },
    message: { create: vi.fn() },
    $transaction: vi.fn(),
  };

  return { prisma };
});

vi.mock("@/services/acces.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/acces.service")>()),
  peutOuvrirJustification: vi.fn(),
}));

vi.mock("@/services/etape.service", () => ({
  EtapeService: { estDossierComplet: vi.fn(), estValideePourChef: vi.fn() },
}));

vi.mock("@/services/storage.service", () => ({
  StorageService: { uploadFile: vi.fn() },
}));

import { prisma } from "@/lib/prisma";
import {
  MESSAGE_AUTO_EVALUATION_ANNULER,
  MESSAGE_AUTO_EVALUATION_VALIDER,
} from "@/lib/justification";
import { peutOuvrirJustification } from "@/services/acces.service";
import {
  DiscussionService,
  MESSAGE_FIL_INCLUDE,
} from "@/services/discussion.service";
import { EtapeService } from "@/services/etape.service";
import { StorageService } from "@/services/storage.service";

const db = vi.mocked(prisma, true);
const etapeService = vi.mocked(EtapeService, true);
const canAccess = vi.mocked(peutOuvrirJustification);
const storage = vi.mocked(StorageService, true);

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
  db.notification.create.mockResolvedValue({} as never);
  db.notification.createMany.mockResolvedValue({ count: 1 } as never);
  db.notification.updateMany.mockResolvedValue({ count: 0 } as never);
  etapeService.estValideePourChef.mockResolvedValue(false);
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

  it("chef post → statut SOUMISE + notifies the etape referents", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "DEMANDE_PRECISION",
      objectif: { code: "G8", type: "REALISATION" },
      etape: { name: "E" },
      chef: { name: "Chef" },
    } as never);
    db.etape.findUnique.mockResolvedValue({
      id: "e1",
      name: "E",
      niveau: 2,
    } as never);
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "ref1", email: "ref@x.fr", name: "Ref" } },
    ] as never);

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
    expect(db.notification.createMany).toHaveBeenCalledTimes(1);
    expect(db.notification.create).not.toHaveBeenCalled();
  });

  it("referent post → statut DEMANDE_PRECISION + notifies the chef", async () => {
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
    expect(db.notification.create).toHaveBeenCalledTimes(1);
    expect(db.notification.createMany).not.toHaveBeenCalled();
  });

  it("accepts a file-only message (no text)", async () => {
    canAccess.mockResolvedValue(true);
    justificationEnBase({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "DEMANDE_PRECISION",
      objectif: { code: "G8", type: "REALISATION" },
      etape: { name: "E" },
      chef: { name: "Chef" },
    } as never);
    db.etape.findUnique.mockResolvedValue({
      id: "e1",
      name: "E",
      niveau: 2,
    } as never);
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "ref1", email: "ref@x.fr", name: "Ref" } },
    ] as never);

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

  it("prévient le Coordinateur National quand le dossier devient complet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    etapeService.estDossierComplet.mockResolvedValue(true);
    db.user.findMany.mockResolvedValue([
      { id: "cn1", email: "cn@x.fr" },
    ] as never);

    await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          destinataireId: "cn1",
          type: "DOSSIER_A_VALIDER",
        }),
      ],
    });
  });

  it("ne prévient personne tant que le dossier est incomplet", async () => {
    justificationEnBase(justificationEtape3 as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);
    etapeService.estDossierComplet.mockResolvedValue(false);

    await DiscussionService.validateRealisation({
      referentId: "cf1",
      referentName: "Commission",
      referentRole: "COMMISSION_FORMATION",
      justificationId: "j1",
    });

    expect(db.notification.createMany).not.toHaveBeenCalled();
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

  it("validates → statut VALIDEE + SYSTEM message + notifies the chef", async () => {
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
    expect(db.notification.create).toHaveBeenCalledTimes(1);
    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: {
        justificationId: "j1",
        destinataireId: { not: "c1" },
        lue: false,
      },
      data: expect.objectContaining({ lue: true }),
    });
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
    etapeService.estValideePourChef.mockResolvedValue(true);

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
