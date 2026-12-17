import path from "node:path";

import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const DELAI_CHARGEMENT_CONFIG_MS = 30_000;

const eslint = new ESLint({ cwd: process.cwd() });

const SERVICE_QUELCONQUE = "src/services/autre.service.ts";
const SERVICE_DES_VALIDATIONS = "src/services/chef-etape-statut.service.ts";
const SERVICE_DE_PREVENTION = "src/services/prevenir.service.ts";
const SERVICE_DES_NOTIFICATIONS = "src/services/notification.service.ts";
const TEST_DE_SERVICE = "src/services/autre.service.test.ts";

const PHRASE_VALIDATION = "enregistrerSiPasDejaValidee";
const PHRASE_DONNEES_OPAQUES = "objets littéraux";
const PHRASE_NOTIFICATION = "prevenir(evenement)";

beforeAll(async () => {
  await refus(ecriture("f()"), SERVICE_QUELCONQUE);
}, DELAI_CHARGEMENT_CONFIG_MS);

async function refus(code: string, fichier: string): Promise<string[]> {
  const [resultat] = await eslint.lintText(code, {
    filePath: path.join(process.cwd(), fichier),
  });
  const illisible = resultat.messages.find(({ fatal }) => fatal);

  if (illisible) {
    throw new Error(`Extrait illisible : ${illisible.message}`);
  }

  return resultat.messages
    .filter(({ ruleId }) => ruleId === "no-restricted-syntax")
    .map(({ message }) => message);
}

function ecriture(appel: string): string {
  return `export async function f(tx, prisma, id, validation) {\n  await ${appel};\n}\n`;
}

describe("règle ESLint : toute écriture de validation d'un ChefEtapeStatut passe par chef-etape-statut.service.ts", () => {
  it.each([
    [
      "un update de statut",
      `prisma.chefEtapeStatut.update({ where: { id }, data: { statut: "VALIDE" } })`,
    ],
    [
      "un updateMany du valideur, dans une transaction",
      `tx.chefEtapeStatut.updateMany({ where: { id }, data: { valideeParId: id } })`,
    ],
    [
      "un create de l'origine",
      `prisma.chefEtapeStatut.create({ data: { chefId: id, origine: "APP" } })`,
    ],
    [
      "un createMany de lignes validées",
      `prisma.chefEtapeStatut.createMany({ data: [{ chefId: id, valideeAt: new Date() }] })`,
    ],
    [
      "un upsert qui crée une validation",
      `prisma.chefEtapeStatut.upsert({ where: { id }, create: { statut: "VALIDE" }, update: {} })`,
    ],
    [
      "une clé entre guillemets",
      `prisma.chefEtapeStatut.update({ where: { id }, data: { "statut": "VALIDE" } })`,
    ],
    [
      "une clé calculée",
      `prisma.chefEtapeStatut.update({ where: { id }, data: { ["origine"]: "APP" } })`,
    ],
    [
      "le valideur écrit par la relation",
      `prisma.chefEtapeStatut.update({ where: { id }, data: { valideePar: { connect: { id } } } })`,
    ],
  ])("refuse %s hors du service", async (_cas, appel) => {
    const messages = await refus(ecriture(appel), SERVICE_QUELCONQUE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(PHRASE_VALIDATION);
  });

  it("refuse un data qui n'est pas un objet littéral : la règle ne verrait pas ce qu'il écrit", async () => {
    const messages = await refus(
      ecriture(
        `prisma.chefEtapeStatut.update({ where: { id }, data: validation })`,
      ),
      SERVICE_QUELCONQUE,
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(PHRASE_DONNEES_OPAQUES);
  });

  it.each([
    [
      "un « ... » dans l'objet (la forme de creerSansDoublon)",
      `prisma.chefEtapeStatut.create({ data: { ...validation, chefId: id } })`,
    ],
    [
      "un tableau qui contient une variable",
      `prisma.chefEtapeStatut.createMany({ data: [validation] })`,
    ],
    [
      "un « ... » dans l'objet d'un tableau",
      `prisma.chefEtapeStatut.createMany({ data: [{ ...validation, chefId: id }] })`,
    ],
    [
      "un « ... » dans le create d'un upsert",
      `prisma.chefEtapeStatut.upsert({ where: { id }, create: { ...validation }, update: {} })`,
    ],
    [
      "un argument qui est une variable",
      `prisma.chefEtapeStatut.update(validation)`,
    ],
    [
      "un « ... » dans l'argument",
      `prisma.chefEtapeStatut.update({ ...validation, where: { id } })`,
    ],
  ])("refuse %s : la validation y serait cachée", async (_cas, appel) => {
    const messages = await refus(ecriture(appel), SERVICE_QUELCONQUE);

    expect(messages.length).toBeGreaterThan(0);
    expect(
      messages.every((message) => message.includes(PHRASE_DONNEES_OPAQUES)),
    ).toBe(true);
  });

  it("laisse un tableau d'objets littéraux sans validation", async () => {
    const messages = await refus(
      ecriture(
        `prisma.chefEtapeStatut.createMany({ data: [{ chefId: id, remiseId: id }] })`,
      ),
      SERVICE_QUELCONQUE,
    );

    expect(messages).toEqual([]);
  });

  it("laisse la remise des écussons : remiseId seul n'est pas une validation", async () => {
    const messages = await refus(
      ecriture(
        `tx.chefEtapeStatut.updateMany({ where: { id, statut: "VALIDE", remiseId: null }, data: { remiseId: id } })`,
      ),
      SERVICE_QUELCONQUE,
    );

    expect(messages).toEqual([]);
  });

  it("laisse lire et filtrer sur le statut : seule l'écriture est visée", async () => {
    const messages = await refus(
      ecriture(
        `prisma.chefEtapeStatut.findMany({ where: { statut: "VALIDE", origine: "APP" } })`,
      ),
      SERVICE_QUELCONQUE,
    );

    expect(messages).toEqual([]);
  });

  it("laisse chef-etape-statut.service.ts écrire, y compris avec une variable", async () => {
    const messages = await refus(
      ecriture(
        `prisma.chefEtapeStatut.update({ where: { id }, data: validation })`,
      ),
      SERVICE_DES_VALIDATIONS,
    );

    expect(messages).toEqual([]);
  });

  it("laisse un test simuler l'écriture", async () => {
    const messages = await refus(
      ecriture(
        `prisma.chefEtapeStatut.update({ where: { id }, data: { statut: "VALIDE" } })`,
      ),
      TEST_DE_SERVICE,
    );

    expect(messages).toEqual([]);
  });

  it("vaut aussi pour les services de prévention et de notification", async () => {
    const appel = ecriture(
      `prisma.chefEtapeStatut.update({ where: { id }, data: { statut: "VALIDE" } })`,
    );

    const opaque = ecriture(
      `prisma.chefEtapeStatut.update({ where: { id }, data: validation })`,
    );

    for (const fichier of [SERVICE_DE_PREVENTION, SERVICE_DES_NOTIFICATIONS]) {
      const [validation] = await refus(appel, fichier);
      const [donneesOpaques] = await refus(opaque, fichier);

      expect(validation).toContain(PHRASE_VALIDATION);
      expect(donneesOpaques).toContain(PHRASE_DONNEES_OPAQUES);
    }
  });
});

describe("règle ESLint : seuls prevenir et notification écrivent dans prisma.notification", () => {
  const ecritureNotification = ecriture(
    `prisma.notification.create({ data: { id } })`,
  );

  it("refuse l'écriture dans un service quelconque", async () => {
    const messages = await refus(ecritureNotification, SERVICE_QUELCONQUE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(PHRASE_NOTIFICATION);
  });

  it("la refuse aussi dans le service des validations, exempté de l'autre règle seulement", async () => {
    const messages = await refus(ecritureNotification, SERVICE_DES_VALIDATIONS);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(PHRASE_NOTIFICATION);
  });

  it.each([SERVICE_DE_PREVENTION, SERVICE_DES_NOTIFICATIONS, TEST_DE_SERVICE])(
    "la laisse dans %s",
    async (fichier) => {
      expect(await refus(ecritureNotification, fichier)).toEqual([]);
    },
  );
});
