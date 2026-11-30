import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx } = vi.hoisted(() => ({
  tx: {
    justification: { count: vi.fn() },
    objectif: { delete: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    objectif: { create: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import {
  MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS,
  ObjectifService,
} from "@/services/objectif.service";

const db = vi.mocked(prisma, true);

const objectif = {
  code: "C1",
  description: "Animer un jeu",
  type: "COMPETENCE" as const,
  fichiersRequis: false,
  texteRequis: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(((
    callback: (client: typeof tx) => unknown,
  ) => callback(tx)) as never);
});

describe("ObjectifService", () => {
  it("rattache l'objectif créé à son étape", async () => {
    await ObjectifService.create("e1", objectif);

    expect(db.objectif.create).toHaveBeenCalledWith({
      data: { etapeId: "e1", ...objectif },
    });
  });

  it("met à jour un objectif", async () => {
    await ObjectifService.update("o1", objectif);

    expect(db.objectif.update).toHaveBeenCalledWith({
      where: { id: "o1" },
      data: objectif,
    });
  });

  it("ADR-0005 ligne 37 : supprime un objectif qui n'a aucune justification", async () => {
    tx.justification.count.mockResolvedValue(0 as never);

    const result = await ObjectifService.remove("o1");

    expect(result).toEqual({ success: true });
    expect(tx.justification.count).toHaveBeenCalledWith({
      where: { objectifId: "o1" },
    });
    expect(tx.objectif.delete).toHaveBeenCalledWith({ where: { id: "o1" } });
  });

  it("ADR-0005 ligne 36 : refuse de supprimer un objectif qui a déjà des justifications, sans rien effacer", async () => {
    tx.justification.count.mockResolvedValue(3 as never);

    const result = await ObjectifService.remove("o1");

    expect(result).toEqual({
      success: false,
      error: MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS,
    });
    expect(tx.objectif.delete).not.toHaveBeenCalled();
  });

  it("ADR-0005 ligne 36 : compte les justifications dans la même transaction que la suppression, isolée au plus haut niveau", async () => {
    tx.justification.count.mockResolvedValue(0 as never);

    await ObjectifService.remove("o1");

    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
    });
  });
});
