import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { justification: { findUnique: vi.fn() } },
}));

vi.mock("@/services/acces.service", () => ({
  peutOuvrirJustification: vi.fn(),
}));

vi.mock("@/services/dossier.service", () => ({
  estValideePourChef: vi.fn(),
}));

import {
  MESSAGE_ACCES_REFUSE,
  MESSAGE_JUSTIFICATION_INTROUVABLE,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { peutOuvrirJustification } from "@/services/acces.service";
import { MESSAGE_FIL_INCLUDE } from "@/services/discussion.service";
import { estValideePourChef } from "@/services/dossier.service";
import { getFil } from "@/services/fil-discussion.service";

const db = vi.mocked(prisma, true);
const lireValidee = vi.mocked(estValideePourChef);
const canAccess = vi.mocked(peutOuvrirJustification);

const chef = { id: "c1", role: "CHEF" as const };

const justification = {
  id: "j1",
  chefId: "c1",
  etapeId: "e1",
  statut: "SOUMISE",
  objectif: { code: "G8", description: "desc", type: "REALISATION" },
  chef: { id: "c1", name: "Chef" },
  messages: [{ id: "m1" }, { id: "m2" }],
};

beforeEach(() => {
  vi.resetAllMocks();
  canAccess.mockResolvedValue(true);
  lireValidee.mockResolvedValue(false);
});

describe("getFil", () => {
  it("refuse l'accès quand l'acteur ne peut pas ouvrir la justification, sans la lire", async () => {
    canAccess.mockResolvedValue(false);

    const result = await getFil(chef, "j1");

    expect(result).toEqual({ success: false, error: MESSAGE_ACCES_REFUSE });
    expect(db.justification.findUnique).not.toHaveBeenCalled();
  });

  it("refuse une justification qui n'existe pas", async () => {
    db.justification.findUnique.mockResolvedValue(null);

    const result = await getFil(chef, "j1");

    expect(result).toEqual({
      success: false,
      error: MESSAGE_JUSTIFICATION_INTROUVABLE,
    });
  });

  it("renvoie le fil avec son objectif, son chef et ses messages", async () => {
    db.justification.findUnique.mockResolvedValue(justification as never);

    const result = await getFil(chef, "j1");

    expect(result).toEqual({
      success: true,
      data: {
        justificationId: "j1",
        statut: "SOUMISE",
        objectif: justification.objectif,
        chef: justification.chef,
        etapeId: "e1",
        etapeValidee: false,
        messages: justification.messages,
      },
    });
  });

  it("dit que l'étape est validée pour ce chef quand elle l'est", async () => {
    db.justification.findUnique.mockResolvedValue(justification as never);
    lireValidee.mockResolvedValue(true);

    const result = await getFil(chef, "j1");

    expect(lireValidee).toHaveBeenCalledWith("c1", "e1");
    expect(result).toMatchObject({
      success: true,
      data: { etapeValidee: true },
    });
  });

  it("lit les messages du plus ancien au plus récent", async () => {
    db.justification.findUnique.mockResolvedValue(justification as never);

    await getFil(chef, "j1");

    expect(db.justification.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          messages: expect.objectContaining({ orderBy: { createdAt: "asc" } }),
        }),
      }),
    );
  });

  it("ADR-0001 ligne 32 : n'envoie au navigateur que l'identité des auteurs et l'identité des fichiers", async () => {
    db.justification.findUnique.mockResolvedValue(null);

    await getFil(chef, "j1");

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
