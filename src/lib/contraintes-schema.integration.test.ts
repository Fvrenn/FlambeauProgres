import { randomUUID } from "node:crypto";

import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "@/lib/prisma";

const DELAI_MS = 30_000;
const HOTES_LOCAUX = ["localhost", "127.0.0.1"];

type Cible = "objectif" | "etape";

type Observations = {
  erreur: unknown;
  justifications: number;
  objectifs: number;
  residu: number;
};

class Annulation extends Error {
  constructor(readonly observations: Omit<Observations, "residu">) {
    super("Transaction annulée volontairement");
  }
}

let baseUtilisable = false;

function estBaseLocale(): boolean {
  const url = process.env.DATABASE_URL;

  return Boolean(url) && HOTES_LOCAUX.includes(new URL(url as string).hostname);
}

beforeAll(async () => {
  if (!estBaseLocale()) {
    return;
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    baseUtilisable = true;
  } catch (erreur) {
    if (!(erreur instanceof Prisma.PrismaClientInitializationError)) {
      throw erreur;
    }
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function essayerDeSupprimer(cible: Cible): Promise<Observations> {
  const email = `test-${randomUUID()}@exemple.fr`;

  try {
    await prisma.$transaction(
      async (tx) => {
        const etape = await tx.etape.create({
          data: {
            number: email,
            name: "Étape de test",
            description: "Étape créée puis annulée par un test",
            ordre: 9999,
          },
        });
        const objectif = await tx.objectif.create({
          data: {
            etapeId: etape.id,
            code: "T1",
            description: "Objectif de test",
            type: "COMPETENCE",
          },
        });
        const chef = await tx.user.create({ data: { email, name: "Chef" } });

        await tx.justification.create({
          data: { chefId: chef.id, objectifId: objectif.id, etapeId: etape.id },
        });

        const suppression =
          cible === "objectif"
            ? tx.objectif.delete({ where: { id: objectif.id } })
            : tx.etape.delete({ where: { id: etape.id } });
        const erreur = await Promise.resolve(suppression).then(
          () => null,
          (echec: unknown) => echec,
        );

        throw new Annulation({
          erreur,
          justifications: await tx.justification.count({
            where: { objectifId: objectif.id },
          }),
          objectifs: await tx.objectif.count({ where: { id: objectif.id } }),
        });
      },
      { timeout: DELAI_MS },
    );
  } catch (erreur) {
    if (erreur instanceof Annulation) {
      return {
        ...erreur.observations,
        residu: await prisma.user.count({ where: { email } }),
      };
    }

    throw erreur;
  }

  throw new Error("La transaction de test aurait dû être annulée");
}

describe("contraintes du schéma sur les justifications (ADR-0005, ligne 42)", () => {
  it(
    "ADR-0005 ligne 42 : la base refuse de supprimer un objectif qui a une justification",
    async (contexte) => {
      if (!baseUtilisable) {
        contexte.skip();
      }

      const observations = await essayerDeSupprimer("objectif");

      expect(observations.erreur).toMatchObject({ code: "P2003" });
      expect(observations.justifications).toBe(1);
      expect(observations.objectifs).toBe(1);
      expect(observations.residu).toBe(0);
    },
    DELAI_MS,
  );

  it(
    "ADR-0005 ligne 42 : la base refuse aussi de supprimer l'étape qui porte un objectif avec une justification",
    async (contexte) => {
      if (!baseUtilisable) {
        contexte.skip();
      }

      const observations = await essayerDeSupprimer("etape");

      expect(observations.erreur).toMatchObject({ code: "P2003" });
      expect(observations.justifications).toBe(1);
      expect(observations.objectifs).toBe(1);
      expect(observations.residu).toBe(0);
    },
    DELAI_MS,
  );
});
