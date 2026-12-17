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

let raisonDuSaut: string | null = null;

function raisonSiBaseNonLocale(): string | null {
  const url = process.env.DATABASE_URL;

  if (!url) {
    return "DATABASE_URL n'est pas défini";
  }

  try {
    const hote = new URL(url).hostname;

    return HOTES_LOCAUX.includes(hote)
      ? null
      : `la base "${hote}" n'est pas locale (seuls ${HOTES_LOCAUX.join(" et ")} sont acceptés)`;
  } catch {
    return "DATABASE_URL n'est pas une URL lisible";
  }
}

beforeAll(async () => {
  raisonDuSaut = raisonSiBaseNonLocale();

  if (!raisonDuSaut) {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (erreur) {
      if (!(erreur instanceof Prisma.PrismaClientInitializationError)) {
        throw erreur;
      }

      raisonDuSaut = "la base locale est injoignable (démarrer MySQL)";
    }
  }

  if (raisonDuSaut) {
    console.warn(
      `[test d'intégration] IGNORÉ : ${raisonDuSaut}. Les contraintes du schéma ne sont PAS vérifiées.`,
    );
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
      if (raisonDuSaut) {
        contexte.skip(raisonDuSaut);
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
      if (raisonDuSaut) {
        contexte.skip(raisonDuSaut);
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

type ObservationsStatut = {
  miseAJourConditionnelle: number;
  doublon: unknown;
  residu: number;
};

class AnnulationStatut extends Error {
  constructor(readonly observations: Omit<ObservationsStatut, "residu">) {
    super("Transaction annulée volontairement");
  }
}

async function essayerUneSecondeValidation(): Promise<ObservationsStatut> {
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
        const chef = await tx.user.create({ data: { email, name: "Chef" } });
        const cle = { chefId: chef.id, etapeId: etape.id };

        await tx.chefEtapeStatut.create({
          data: { ...cle, statut: "VALIDE", origine: "APP" },
        });

        const { count } = await tx.chefEtapeStatut.updateMany({
          where: { ...cle, statut: { not: "VALIDE" } },
          data: { statut: "VALIDE", valideeAt: new Date() },
        });
        const doublon = await tx.chefEtapeStatut
          .create({ data: { ...cle, statut: "VALIDE", origine: "APP" } })
          .then(
            () => null,
            (echec: unknown) => echec,
          );

        throw new AnnulationStatut({ miseAJourConditionnelle: count, doublon });
      },
      { timeout: DELAI_MS },
    );
  } catch (erreur) {
    if (erreur instanceof AnnulationStatut) {
      return {
        ...erreur.observations,
        residu: await prisma.user.count({ where: { email } }),
      };
    }

    throw erreur;
  }

  throw new Error("La transaction de test aurait dû être annulée");
}

describe("contraintes du schéma sur les validations d'étape (ADR-0001, ligne 36)", () => {
  it(
    "ADR-0001 ligne 36 : une étape déjà validée n'est ni réécrite par la mise à jour conditionnelle ni recréée en double",
    async (contexte) => {
      if (raisonDuSaut) {
        contexte.skip(raisonDuSaut);
      }

      const observations = await essayerUneSecondeValidation();

      expect(observations.miseAJourConditionnelle).toBe(0);
      expect(observations.doublon).toMatchObject({ code: "P2002" });
      expect(observations.residu).toBe(0);
    },
    DELAI_MS,
  );
});

type ObservationsEmail = {
  trouveeParVariante: string | null;
  doublon: unknown;
  autreLigneQueLaSienne: string | null;
  adresseEnConflit: string | null;
  residu: number;
};

class AnnulationEmail extends Error {
  constructor(readonly observations: Omit<ObservationsEmail, "residu">) {
    super("Transaction annulée volontairement");
  }
}

async function essayerUneVarianteDeCasse(): Promise<ObservationsEmail> {
  const email = `Test.${randomUUID()}@Exemple.fr`;
  const variante = email.toLowerCase();

  try {
    await prisma.$transaction(
      async (tx) => {
        const marie = await tx.user.create({ data: { email, name: "Marie" } });
        const trouvee = await tx.user.findUnique({
          where: { email: variante },
          select: { id: true },
        });
        const doublon = await tx.user
          .create({ data: { email: variante, name: "Autre" } })
          .then(
            () => null,
            (echec: unknown) => echec,
          );
        const autre = await tx.user.findFirst({
          where: { email: variante, id: { not: marie.id } },
          select: { id: true },
        });
        const enConflit = await tx.user.update({
          where: { id: marie.id },
          data: { emailPlateformeEnConflit: "annonce@exemple.fr" },
          select: { emailPlateformeEnConflit: true },
        });

        throw new AnnulationEmail({
          trouveeParVariante: trouvee
            ? trouvee.id === marie.id
              ? "elle-même"
              : "autre"
            : null,
          doublon,
          autreLigneQueLaSienne: autre?.id ?? null,
          adresseEnConflit: enConflit.emailPlateformeEnConflit,
        });
      },
      { timeout: DELAI_MS },
    );
  } catch (erreur) {
    if (erreur instanceof AnnulationEmail) {
      return {
        ...erreur.observations,
        residu: await prisma.user.count({ where: { email: variante } }),
      };
    }

    throw erreur;
  }

  throw new Error("La transaction de test aurait dû être annulée");
}

describe("contraintes du schéma sur les emails (ADR-0008, décisions 4 et 5)", () => {
  it(
    "ADR-0008 décision 5 : la base compare les emails sans tenir compte de la casse, refuse le doublon, et la ligne de la personne n'est jamais une autre ligne",
    async (contexte) => {
      if (raisonDuSaut) {
        contexte.skip(raisonDuSaut);
      }

      const observations = await essayerUneVarianteDeCasse();

      expect(observations.trouveeParVariante).toBe("elle-même");
      expect(observations.doublon).toMatchObject({ code: "P2002" });
      expect(observations.autreLigneQueLaSienne).toBeNull();
      expect(observations.residu).toBe(0);
    },
    DELAI_MS,
  );

  it(
    "ADR-0008 décision 5 : la migration a bien ajouté la colonne emailPlateformeEnConflit à users",
    async (contexte) => {
      if (raisonDuSaut) {
        contexte.skip(raisonDuSaut);
      }

      const observations = await essayerUneVarianteDeCasse();

      expect(observations.adresseEnConflit).toBe("annonce@exemple.fr");
    },
    DELAI_MS,
  );
});
