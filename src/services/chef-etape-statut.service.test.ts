import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    chefEtapeStatut: {
      createMany: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  ecrirePlanDeclaration,
  enregistrerSiPasDejaValidee,
} from "@/services/chef-etape-statut.service";

const db = vi.mocked(prisma, true);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("ecrirePlanDeclaration", () => {
  it("écrit les trois sortes de lignes dans une seule transaction, toutes déclarées par la plateforme", async () => {
    db.chefEtapeStatut.createMany.mockReturnValue("creation" as never);
    db.chefEtapeStatut.update.mockReturnValue("promotion" as never);
    db.chefEtapeStatut.deleteMany.mockReturnValue("retrait" as never);

    await ecrirePlanDeclaration("c1", {
      etapesACreer: ["e1", "e2"],
      statutsAPromouvoir: ["s1"],
      statutsARetirer: ["s2", "s3"],
    });

    const declaree = {
      statut: "VALIDE",
      origine: "PLATEFORME",
      valideeAt: expect.any(Date),
    };

    expect(db.chefEtapeStatut.createMany).toHaveBeenCalledWith({
      data: [
        { chefId: "c1", etapeId: "e1", ...declaree },
        { chefId: "c1", etapeId: "e2", ...declaree },
      ],
      skipDuplicates: true,
    });
    expect(db.chefEtapeStatut.update).toHaveBeenCalledWith({
      where: { id: "s1" },
      data: declaree,
    });
    expect(db.chefEtapeStatut.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["s2", "s3"] } },
    });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.$transaction).toHaveBeenCalledWith([
      "creation",
      "promotion",
      "retrait",
    ]);
  });

  it("n'émet ni création ni suppression quand il n'y a rien à créer ni à retirer", async () => {
    await ecrirePlanDeclaration("c1", {
      etapesACreer: [],
      statutsAPromouvoir: [],
      statutsARetirer: [],
    });

    expect(db.chefEtapeStatut.createMany).not.toHaveBeenCalled();
    expect(db.chefEtapeStatut.deleteMany).not.toHaveBeenCalled();
  });
});

describe("enregistrerSiPasDejaValidee", () => {
  const unicite = () =>
    new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "test",
    });

  it("met à jour la ligne existante sans en créer une autre", async () => {
    db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 1 });

    expect(await enregistrerSiPasDejaValidee("c1", "e1", "ref1")).toBe(true);
    expect(db.chefEtapeStatut.updateMany).toHaveBeenCalledWith({
      where: { chefId: "c1", etapeId: "e1", statut: { not: "VALIDE" } },
      data: expect.objectContaining({
        statut: "VALIDE",
        origine: "APP",
        valideeParId: "ref1",
      }),
    });
    expect(db.chefEtapeStatut.create).not.toHaveBeenCalled();
  });

  it("crée la ligne quand le chef n'en a pas encore", async () => {
    db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 0 });

    expect(await enregistrerSiPasDejaValidee("c1", "e1", null)).toBe(true);
    expect(db.chefEtapeStatut.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        chefId: "c1",
        etapeId: "e1",
        valideeParId: null,
      }),
    });
  });

  it("répond « déjà validée » quand une autre requête vient d'écrire la ligne (P2002)", async () => {
    db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 0 });
    db.chefEtapeStatut.create.mockRejectedValue(unicite());

    expect(await enregistrerSiPasDejaValidee("c1", "e1", "ref1")).toBe(false);
  });

  it("laisse remonter toute autre panne de la base", async () => {
    db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 0 });
    db.chefEtapeStatut.create.mockRejectedValue(new Error("panne de base"));

    await expect(
      enregistrerSiPasDejaValidee("c1", "e1", "ref1"),
    ).rejects.toThrow("panne de base");
  });
});
