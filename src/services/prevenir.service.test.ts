import type { Evenement, JustificationAnnoncee } from "@/types";

import { describe, it, expect, vi, beforeEach } from "vitest";

import { creerBoiteEnvoi } from "../../test/boite-envoi-memoire";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etapeReferent: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
    notification: {
      createMany: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

vi.mock("@/services/email.service", () => ({ envoyerParSmtp: vi.fn() }));

import { emailProvisoire } from "@/lib/email-provisoire";
import { prisma } from "@/lib/prisma";
import { envoyerParSmtp } from "@/services/email.service";
import {
  marquerTraiteePourEvaluateurs,
  prevenir,
  prevenirSi,
  supprimerPourEvaluateurs,
} from "@/services/prevenir.service";

const db = vi.mocked(prisma, true);

const justificationEtape2: JustificationAnnoncee = {
  id: "j1",
  chefId: "c1",
  etapeId: "e2",
  objectif: { code: "G8", description: "Cuisiner", type: "REALISATION" },
  etape: { name: "Cuisine", type: "ETAPE2" },
  chef: { name: "Chef", email: "chef@x.fr" },
};

const justificationEtape3: JustificationAnnoncee = {
  ...justificationEtape2,
  etapeId: "e3",
  etape: { name: "Leader", type: "ETAPE3" },
};

const justificationSoumise: Evenement = {
  nom: "JUSTIFICATION_SOUMISE",
  justificationId: "j1",
  chefName: "Chef",
  objectif: justificationEtape2.objectif,
  etape: { id: "e2", name: "Cuisine", type: "ETAPE2" },
};

const dossierAValider: Evenement = {
  nom: "DOSSIER_A_VALIDER",
  chefId: "c1",
  chefName: "Chef",
  etape: { id: "e3", name: "Leader" },
};

const messageDuChef: Evenement = {
  nom: "MESSAGE_DU_CHEF",
  justification: justificationEtape2,
  message: { auteur: "Chef", texte: "ma réponse" },
};

const messageDEvaluateur: Evenement = {
  nom: "MESSAGE_D_EVALUATEUR",
  justification: justificationEtape2,
  message: { auteur: "Ref", texte: "précise" },
};

const objectifValide: Evenement = {
  nom: "OBJECTIF_VALIDE",
  justification: justificationEtape2,
  valideurName: "Ref",
};

const etapeValidee: Evenement = {
  nom: "ETAPE_VALIDEE",
  chef: { id: "c1", email: "chef@x.fr" },
  etape: { id: "e2", name: "Cuisine" },
};

const REFERENT = { id: "ref1", email: "ref@x.fr" };
const COORDINATEUR = { id: "cn1", email: "cn@x.fr" };
const CHEF = { id: "c1", email: "chef@x.fr" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.notification.createMany.mockResolvedValue({ count: 1 } as never);
  db.notification.updateMany.mockResolvedValue({ count: 1 } as never);
  db.notification.deleteMany.mockResolvedValue({ count: 1 } as never);
  db.etapeReferent.findMany.mockResolvedValue([
    { referent: REFERENT },
  ] as never);
  db.user.findMany.mockResolvedValue([COORDINATEUR] as never);
});

describe("prevenir : une notification et un email à chaque destinataire (ADR-0006, lignes 1 à 6)", () => {
  it.each(
    (
      [
        [1, "justification soumise", justificationSoumise, REFERENT],
        [2, "dossier prêt à valider", dossierAValider, COORDINATEUR],
        [3, "message du chef", messageDuChef, REFERENT],
        [4, "message d'un évaluateur", messageDEvaluateur, CHEF],
        [5, "objectif validé", objectifValide, CHEF],
        [6, "étape validée", etapeValidee, CHEF],
      ] as const
    ).map(
      ([ligne, nom, evenement, destinataire]) =>
        [
          `ADR-0006 ligne ${ligne} : ${nom}, une notification et un email au bon destinataire`,
          { evenement, destinataire },
        ] as const,
    ),
  )("%s", async (_titre, { evenement, destinataire }) => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    await prevenir(evenement, envoyer);

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ destinataireId: destinataire.id })],
    });
    expect(envoyes).toHaveLength(1);
    expect(envoyes[0].to).toBe(destinataire.email);
  });

  it("ADR-0006 ligne 6 : l'email d'étape validée dit le texte voulu, sans « coudre »", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    await prevenir(etapeValidee, envoyer);

    expect(envoyes[0].contenu.subject).toBe("[Cuisine] Étape validée");
    expect(envoyes[0].contenu.text).toContain(
      'Votre étape "Cuisine" a été validée. Votre écusson vous sera remis lors de la prochaine remise au weekend partAGe.',
    );
    expect(envoyes[0].contenu.text).not.toContain("coudre");
  });

  it("ADR-0006 ligne 3 : l'email au référent répond dans le fil de la justification", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    await prevenir(messageDuChef, envoyer);

    expect(envoyes[0]).toMatchObject({
      to: "ref@x.fr",
      contenu: { subject: "[G8] Nouveau message" },
      headers: {
        "In-Reply-To": "<justification-j1@flambeau-progres.app>",
      },
    });
  });

  it("ADR-0006 ligne 7 : trois justifications d'affilée et deux évaluateurs font six emails, sans résumé", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([
      { referent: REFERENT },
      { referent: { id: "ref2", email: "ref2@x.fr" } },
    ] as never);

    for (const justificationId of ["j1", "j2", "j3"]) {
      await prevenir({ ...justificationSoumise, justificationId }, envoyer);
    }

    expect(envoyes).toHaveLength(6);
    expect(envoyes.map((email) => email.messageId)).toEqual([
      "<justification-j1@flambeau-progres.app>",
      "<justification-j1@flambeau-progres.app>",
      "<justification-j2@flambeau-progres.app>",
      "<justification-j2@flambeau-progres.app>",
      "<justification-j3@flambeau-progres.app>",
      "<justification-j3@flambeau-progres.app>",
    ]);
  });

  it("sans adapter explicite, l'envoi passe par SMTP", async () => {
    await prevenir(etapeValidee);

    expect(envoyerParSmtp).toHaveBeenCalledWith(
      expect.objectContaining({ to: "chef@x.fr" }),
    );
  });
});

describe("prevenir : aucun email vers une adresse provisoire (ADR-0008, ligne 28)", () => {
  const CHEF_EN_ATTENTE = { id: "c1", email: emailProvisoire(20) };

  it("ADR-0008 ligne 28 : une personne à adresse provisoire reçoit sa notification dans l'app, mais aucun email", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    await prevenir({ ...etapeValidee, chef: CHEF_EN_ATTENTE }, envoyer);

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ destinataireId: "c1" })],
    });
    expect(envoyes).toEqual([]);
  });

  it("ADR-0008 ligne 28 : parmi plusieurs évaluateurs, seule l'adresse provisoire est écartée, les autres reçoivent leur email", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "ref1", email: emailProvisoire(21) } },
      { referent: { id: "ref2", email: "ref2@x.fr" } },
    ] as never);

    await prevenir(justificationSoumise, envoyer);

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ destinataireId: "ref1" }),
        expect.objectContaining({ destinataireId: "ref2" }),
      ],
    });
    expect(envoyes.map(({ to }) => to)).toEqual(["ref2@x.fr"]);
  });

  it("ADR-0008 ligne 28 : l'adresse provisoire écartée n'est ni une erreur ni un avertissement journalisé", async () => {
    const { envoyer } = creerBoiteEnvoi();

    await prevenir({ ...etapeValidee, chef: CHEF_EN_ATTENTE }, envoyer);

    expect(console.error).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("ADR-0008 ligne 28 : sans adapter explicite, l'envoi SMTP n'est pas appelé pour une adresse provisoire", async () => {
    await prevenir({ ...etapeValidee, chef: CHEF_EN_ATTENTE });

    expect(envoyerParSmtp).not.toHaveBeenCalled();
  });
});

describe("prevenir : le rattachement d'une notification à son dossier (ADR-0006, lignes 23 et 25)", () => {
  it("ADR-0006 ligne 23 : le dossier prêt à valider est enregistré avec son étape et son chef, pour le Coordinateur", async () => {
    await prevenir(dossierAValider, creerBoiteEnvoi().envoyer);

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          destinataireId: COORDINATEUR.id,
          etapeId: "e3",
          chefConcerneId: "c1",
        }),
      ],
    });
  });

  it.each([
    ["dossier prêt à valider", dossierAValider],
    ["étape validée", etapeValidee],
  ] as const)(
    "ADR-0006 ligne 24 : %s ne marque ni ne supprime aucune notification existante (pas de marquage croisé)",
    async (_nom, evenement) => {
      await prevenir(evenement, creerBoiteEnvoi().envoyer);

      expect(db.notification.updateMany).not.toHaveBeenCalled();
      expect(db.notification.deleteMany).not.toHaveBeenCalled();
    },
  );

  it("ADR-0006 ligne 25 : l'étape validée est enregistrée avec son étape, pour le chef", async () => {
    await prevenir(etapeValidee, creerBoiteEnvoi().envoyer);

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ destinataireId: CHEF.id, etapeId: "e2" }),
      ],
    });
  });
});

describe("prevenir : qui est prévenu (ADR-0001, lignes 18 à 20, et ADR-0004, cas 1 et 2)", () => {
  it("ADR-0001 ligne 18 : ne prévient pas un admin sans assignation sur une Étape 2 : ni notification, ni email", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([] as never);

    await prevenir(justificationSoumise, envoyer);

    expect(db.user.findMany).not.toHaveBeenCalled();
    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(envoyes).toEqual([]);
  });

  it("ADR-0001 ligne 19 : prévient un admin qui a une assignation réelle sur cette Étape 2, comme un référent", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "admin1", email: "admin@x.fr" } },
    ] as never);

    await prevenir(justificationSoumise, envoyer);

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          destinataireId: "admin1",
          type: "NOUVELLE_JUSTIFICATION",
        }),
      ],
    });
    expect(envoyes.map(({ to }) => to)).toEqual(["admin@x.fr"]);
  });

  it("ADR-0001 ligne 20 : prévient la Commission sans assignation sur une Étape 3 : notification et email", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([] as never);
    db.user.findMany.mockResolvedValue([
      { id: "cf1", email: "cf@x.fr" },
    ] as never);

    await prevenir(
      {
        ...justificationSoumise,
        etape: { id: "e3", name: "Leader", type: "ETAPE3" },
      },
      envoyer,
    );

    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { role: "COMMISSION_FORMATION" } }),
    );
    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ destinataireId: "cf1" })],
    });
    expect(envoyes.map(({ to }) => to)).toEqual(["cf@x.fr"]);
  });

  it("ADR-0001 ligne 20 : un message du chef sur une Étape 3 prévient aussi la Commission", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([] as never);
    db.user.findMany.mockResolvedValue([
      { id: "cf1", email: "cf@x.fr" },
    ] as never);

    await prevenir(
      { ...messageDuChef, justification: justificationEtape3 },
      envoyer,
    );

    expect(envoyes.map(({ to }) => to)).toEqual(["cf@x.fr"]);
  });

  it("ADR-0006 ligne 2 : le dossier prêt à valider va au Coordinateur National, pas à la Commission", async () => {
    const { envoyer } = creerBoiteEnvoi();

    await prevenir(dossierAValider, envoyer);

    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { role: "COORDINATEUR_NATIONAL" } }),
    );
    expect(db.etapeReferent.findMany).not.toHaveBeenCalled();
  });

  it.each([
    [
      "ADR-0006 ligne 26 : justification soumise sur une Étape 3",
      {
        ...justificationSoumise,
        etape: { id: "e3", name: "Leader", type: "ETAPE3" },
      },
    ],
    [
      "ADR-0006 ligne 26 : message du chef sur une Étape 3",
      { ...messageDuChef, justification: justificationEtape3 },
    ],
  ] as const)(
    "%s avec une ligne d'assignation héritée et la Commission vide : ni notification ni email",
    async (_titre, evenement) => {
      const { envoyer, envoyes } = creerBoiteEnvoi();

      db.etapeReferent.findMany.mockResolvedValue([
        { referent: { id: "r1", email: "r1@x.fr" } },
        { referent: { id: "co1", email: "co@x.fr" } },
      ] as never);
      db.user.findMany.mockResolvedValue([] as never);

      await prevenir(evenement, envoyer);

      expect(db.notification.createMany).not.toHaveBeenCalled();
      expect(envoyes).toEqual([]);
    },
  );

  it("ADR-0004 cas 1 : une Étape 2 sans référent ne prévient personne et ne lève rien", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([] as never);

    await expect(
      prevenir(justificationSoumise, envoyer),
    ).resolves.toBeUndefined();

    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(envoyes).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 42 : une Étape 2 sans référent ne prévient pas la Commission, même si elle peut l'ouvrir en lecture seule : personne n'est prévenu et rien ne lève, donc le chef n'est pas bloqué", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([] as never);
    db.user.findMany.mockResolvedValue([
      { id: "cf1", email: "cf@x.fr" },
    ] as never);

    await expect(
      prevenir(justificationSoumise, envoyer),
    ).resolves.toBeUndefined();

    expect(db.user.findMany).not.toHaveBeenCalled();
    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(envoyes).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("ADR-0004 cas 2 : une Étape 3 sans aucun membre de la Commission ne prévient personne et ne lève rien", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.etapeReferent.findMany.mockResolvedValue([] as never);
    db.user.findMany.mockResolvedValue([] as never);

    await expect(
      prevenir(
        {
          ...justificationSoumise,
          etape: { id: "e3", name: "Leader", type: "ETAPE3" },
        },
        envoyer,
      ),
    ).resolves.toBeUndefined();

    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(envoyes).toEqual([]);
  });

  it("ADR-0006 : sans Coordinateur National, personne n'est prévenu et seul un avertissement est journalisé", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    db.user.findMany.mockResolvedValue([] as never);

    await prevenir(dossierAValider, envoyer);

    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(envoyes).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("DOSSIER_A_VALIDER"),
    );
  });
});

describe("prevenir : un échec ne fait jamais échouer l'action (ADR-0006, lignes 8 à 12 et 15)", () => {
  it.each(
    (
      [
        ["ADR-0006 ligne 12 : justification soumise", justificationSoumise],
        ["ADR-0006 ligne 8 : message du chef", messageDuChef],
        ["ADR-0006 ligne 9 : message d'un évaluateur", messageDEvaluateur],
        ["ADR-0006 ligne 10 : objectif validé", objectifValide],
        ["ADR-0006 ligne 11 : étape validée", etapeValidee],
        ["ADR-0006 : dossier prêt à valider", dossierAValider],
      ] as const
    ).map(
      ([titre, evenement]) =>
        [
          `${titre}, l'écriture de la notification échoue : prevenir ne lève pas et journalise l'évènement`,
          evenement,
        ] as const,
    ),
  )("%s", async (_titre, evenement) => {
    const { envoyer } = creerBoiteEnvoi();
    const panne = new Error("panne de base");

    db.notification.createMany.mockRejectedValue(panne);

    await expect(prevenir(evenement, envoyer)).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(evenement.nom),
      panne,
    );
  });

  it("ADR-0006 ligne 15 : nomme l'identifiant concerné dans le journal", async () => {
    db.notification.createMany.mockRejectedValue(new Error("panne"));

    await prevenir(objectifValide, creerBoiteEnvoi().envoyer);

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("justification j1"),
      expect.any(Error),
    );
  });

  it("ADR-0006 : la recherche des destinataires qui échoue ne lève pas non plus", async () => {
    db.etapeReferent.findMany.mockRejectedValue(new Error("panne"));

    await expect(
      prevenir(messageDuChef, creerBoiteEnvoi().envoyer),
    ).resolves.toBeUndefined();
  });

  it("ADR-0006 : un envoi d'email qui lève ne fait pas échouer l'action, et les destinataires suivants reçoivent le leur", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();
    const panne = new Error("hors requête");
    let premierEnvoi = true;

    db.etapeReferent.findMany.mockResolvedValue([
      { referent: REFERENT },
      { referent: { id: "ref2", email: "ref2@x.fr" } },
    ] as never);

    await expect(
      prevenir(messageDuChef, (email) => {
        if (premierEnvoi) {
          premierEnvoi = false;

          throw panne;
        }

        envoyer(email);
      }),
    ).resolves.toBeUndefined();

    expect(envoyes.map(({ to }) => to)).toEqual(["ref2@x.fr"]);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("email à ref1"),
      panne,
    );
  });
});

describe("prevenirSi", () => {
  it("prévient quand la condition est vraie", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    await prevenirSi(() => Promise.resolve(true), dossierAValider, envoyer);

    expect(envoyes.map(({ to }) => to)).toEqual(["cn@x.fr"]);
  });

  it("ne prévient pas quand la condition est fausse", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();

    await prevenirSi(() => Promise.resolve(false), dossierAValider, envoyer);

    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(envoyes).toEqual([]);
  });

  it("ADR-0006 ligne 15 : une condition qui échoue ne lève pas, ne prévient personne et journalise l'évènement et l'identifiant", async () => {
    const { envoyer, envoyes } = creerBoiteEnvoi();
    const panne = new Error("panne");

    await expect(
      prevenirSi(() => Promise.reject(panne), dossierAValider, envoyer),
    ).resolves.toBeUndefined();

    expect(envoyes).toEqual([]);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("DOSSIER_A_VALIDER, chef c1, étape e3"),
      panne,
    );
  });
});

describe("marquerTraiteePourEvaluateurs (ADR-0006, lignes 16, 17 et 13)", () => {
  it.each([
    ["ADR-0006 ligne 16 : quand un évaluateur répond"],
    ["ADR-0006 ligne 17 : quand un évaluateur valide l'objectif"],
  ])(
    "%s, les notifications non lues de la justification passent à lue chez tous sauf le chef",
    async () => {
      await marquerTraiteePourEvaluateurs("j1", "c1");

      expect(db.notification.updateMany).toHaveBeenCalledWith({
        where: {
          justificationId: "j1",
          destinataireId: { not: "c1" },
          lue: false,
        },
        data: { lue: true, lueAt: expect.any(Date) },
      });
    },
  );

  it("ADR-0006 ligne 13 : le marquage qui échoue ne lève pas et journalise la justification", async () => {
    const panne = new Error("panne");

    db.notification.updateMany.mockRejectedValue(panne);

    await expect(
      marquerTraiteePourEvaluateurs("j1", "c1"),
    ).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("justification j1"),
      panne,
    );
  });
});

describe("supprimerPourEvaluateurs (ADR-0006, lignes 18 et 14)", () => {
  it("ADR-0006 ligne 18 : supprime les notifications des évaluateurs sur la justification, lues ou non, pas celles du chef", async () => {
    await supprimerPourEvaluateurs("j1", "c1");

    expect(db.notification.deleteMany).toHaveBeenCalledWith({
      where: { justificationId: "j1", destinataireId: { not: "c1" } },
    });
  });

  it("ADR-0006 ligne 14 : la suppression qui échoue ne lève pas et journalise la justification", async () => {
    const panne = new Error("panne");

    db.notification.deleteMany.mockRejectedValue(panne);

    await expect(supprimerPourEvaluateurs("j1", "c1")).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("justification j1"),
      panne,
    );
  });
});
