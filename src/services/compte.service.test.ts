import type { IdentiteWp } from "@/lib/wordpress-profile";

import { Prisma } from "@prisma/client";
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  type MockInstance,
} from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() } },
}));

import { emailProvisoire } from "@/lib/email-provisoire";
import { prisma } from "@/lib/prisma";
import { ROLES_ENCADRANT } from "@/lib/roles";
import { reconcilier } from "@/services/compte.service";

const db = vi.mocked(prisma, true);

type Compte = {
  id: string;
  wpUserId: number | null;
  email: string;
  name: string;
  image: string | null;
  role: string;
  groupe: string | null;
  emailPlateformeEnConflit: string | null;
};

const identiteMarie: IdentiteWp = {
  wpUserId: 7,
  email: "marie@neuf.fr",
  name: "Marie Martin",
  image: "https://plateforme.test/marie.png",
  groupe: "Groupe Saint-Michel",
};

const QUATRE_CHAMPS_WP = {
  email: identiteMarie.email,
  name: identiteMarie.name,
  image: identiteMarie.image,
  groupe: identiteMarie.groupe,
};

const compteMarie: Compte = {
  id: "u1",
  wpUserId: 7,
  email: "marie@neuf.fr",
  name: "Marie Martin",
  image: "https://plateforme.test/marie.png",
  role: "REFERENT",
  groupe: "Groupe Saint-Michel",
  emailPlateformeEnConflit: null,
};

const EMAIL_GARDE = "marie@ancien.fr";

const compteSurAncienEmail: Compte = { ...compteMarie, email: EMAIL_GARDE };

const leaPorteuse: Compte = {
  ...compteMarie,
  id: "u2",
  wpUserId: 12,
  name: "Léa Weber",
  email: identiteMarie.email,
};

function baseAvec(...lignes: Compte[]) {
  const base = new Map(lignes.map((ligne) => [ligne.id, { ...ligne }]));

  db.user.findUnique.mockImplementation(
    (async ({ where }: { where: { wpUserId?: number; email?: string } }) =>
      [...base.values()].find((ligne) =>
        where.wpUserId === undefined
          ? ligne.email === where.email
          : ligne.wpUserId === where.wpUserId,
      ) ?? null) as never,
  );
  db.user.update.mockImplementation((async ({
    where,
    data,
  }: {
    where: { id: string };
    data: Partial<Compte>;
  }) => {
    const ligne = { ...base.get(where.id), ...data };

    base.set(where.id, ligne as Compte);

    return ligne;
  }) as never);
  db.user.create.mockImplementation((async ({
    data,
  }: {
    data: Partial<Compte>;
  }) => {
    const ligne = {
      id: "nouveau",
      role: "CHEF",
      emailPlateformeEnConflit: null,
      ...data,
    };

    base.set(ligne.id, ligne as Compte);

    return ligne;
  }) as never);

  return base;
}

const unicite = () =>
  new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
  });

function aucuneEcriture() {
  expect(db.user.create).not.toHaveBeenCalled();
  expect(db.user.update).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("reconcilier - le rôle appartient à l'app (ADR-0003)", () => {
  it("ADR-0003 ligne 1 : un compte reconnu garde son rôle de l'app, même quand WordPress change son profil", async () => {
    baseAvec({ ...compteMarie, role: "REFERENT" });

    const compte = await reconcilier({
      ...identiteMarie,
      name: "Marie-Claire Martin",
    });

    expect(compte.role).toBe("REFERENT");
  });

  it("ADR-0003 ligne 2 : un compte créé n'écrit aucun rôle, le défaut du schéma est CHEF", async () => {
    baseAvec();

    await reconcilier(identiteMarie);

    const champRole = Prisma.dmmf.datamodel.models
      .find((modele) => modele.name === "User")
      ?.fields.find((champ) => champ.name === "role");

    expect(db.user.create.mock.calls[0][0].data).not.toHaveProperty("role");
    expect(champRole?.default).toBe("CHEF");
  });

  it("ADR-0003 ligne 3 : la mise à jour de l'email, du nom, de l'avatar ou du groupe n'écrit jamais le rôle", async () => {
    baseAvec(compteMarie);

    await reconcilier({
      ...identiteMarie,
      email: "marie@autre.fr",
      name: "Marie-Claire Martin",
      image: "https://plateforme.test/autre.png",
      groupe: "Autre groupe",
    });

    expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("role");
  });
});

describe("reconcilier - rattachement, création et mise à jour (ADR-0008)", () => {
  it("ADR-0008 ligne 1 : un compte reconnu par son wpUserId reçoit le nom, l'email, l'avatar et le groupe de WordPress, sans rôle", async () => {
    baseAvec({
      ...compteMarie,
      email: "marie@ancien.fr",
      name: "Marie M.",
      image: null,
      groupe: null,
    });

    await reconcilier(identiteMarie);

    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: QUATRE_CHAMPS_WP,
    });
  });

  it("ADR-0008 ligne 2 : un compte reconnu dont rien ne diffère n'est pas réécrit", async () => {
    baseAvec(compteMarie);

    await reconcilier(identiteMarie);

    aucuneEcriture();
  });

  it("ADR-0008 ligne 3 : ni wpUserId ni email connus, la ligne est créée avec le wpUserId et les quatre champs, sans rôle", async () => {
    baseAvec();

    await reconcilier(identiteMarie);

    expect(db.user.create).toHaveBeenCalledTimes(1);
    expect(db.user.create).toHaveBeenCalledWith({
      data: { wpUserId: 7, ...QUATRE_CHAMPS_WP },
    });
  });

  it("ADR-0008 ligne 4 : un email connu sur une ligne sans wpUserId est rattaché sans jamais écrire le rôle, puis la ligne porte le nom, l'avatar et le groupe de WordPress", async () => {
    baseAvec({
      ...compteMarie,
      id: "u9",
      wpUserId: null,
      name: "Marie ancienne",
      image: null,
      groupe: null,
    });

    const compte = await reconcilier(identiteMarie);

    const rattachement = db.user.update.mock.calls[0][0];

    expect(rattachement.where).toEqual({ id: "u9" });
    expect(rattachement.data).toEqual(expect.objectContaining({ wpUserId: 7 }));
    expect(rattachement.data).not.toHaveProperty("role");
    expect(compte).toEqual(
      expect.objectContaining({
        id: "u9",
        wpUserId: 7,
        name: "Marie Martin",
        image: identiteMarie.image,
        groupe: "Groupe Saint-Michel",
      }),
    );
  });

  it("ADR-0008 ligne 5 : le rattachement par email n'écrit que le wpUserId, le nom vient de la mise à jour", async () => {
    baseAvec({
      ...compteMarie,
      id: "u9",
      wpUserId: null,
      name: "Marie ancienne",
    });

    await reconcilier(identiteMarie);

    expect(db.user.update.mock.calls[0][0]).toEqual({
      where: { id: "u9" },
      data: { wpUserId: 7 },
    });
    expect(db.user.update.mock.calls[1][0]).toEqual({
      where: { id: "u9" },
      data: expect.objectContaining({ name: "Marie Martin" }),
    });
  });

  it("ADR-0008 ligne 6 : un email connu sur une ligne CHEF liée à un autre wpUserId (compte recréé) rattache la même ligne au nouveau wpUserId", async () => {
    baseAvec({ ...compteMarie, id: "u3", wpUserId: 3, role: "CHEF" });

    const compte = await reconcilier(identiteMarie);

    expect(db.user.update.mock.calls[0][0].where).toEqual({ id: "u3" });
    expect(db.user.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ wpUserId: 7 }),
    );
    expect(compte).toEqual(expect.objectContaining({ id: "u3", wpUserId: 7 }));
    expect(db.user.create).not.toHaveBeenCalled();
  });
});

describe("reconcilier - un email refusé ne fait jamais échouer la connexion (ADR-0008, décision 5)", () => {
  let journal: MockInstance;

  beforeEach(() => {
    journal = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  function uneAutreLigneVientDePrendreLAdresse(base: Map<string, Compte>) {
    db.user.update.mockImplementationOnce((async () => {
      base.set(leaPorteuse.id, { ...leaPorteuse });

      throw unicite();
    }) as never);
  }

  const profilModifieSurLaPlateforme: IdentiteWp = {
    ...identiteMarie,
    name: "Marie-Claire Martin",
    image: "https://plateforme.test/nouvelle.png",
    groupe: "Autre groupe",
  };

  it("ADR-0008 ligne 13 : l'email déjà porté par une autre ligne (P2002 à l'écriture) ne fait pas lever la connexion, l'ancien email reste, les deux identifiants sont journalisés", async () => {
    uneAutreLigneVientDePrendreLAdresse(baseAvec(compteSurAncienEmail));

    const compte = await reconcilier(identiteMarie);

    expect(compte.email).toBe(EMAIL_GARDE);
    expect(journal).toHaveBeenCalledTimes(1);
    expect(journal.mock.calls[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ compteId: "u1", porteurId: "u2" }),
      ]),
    );
  });

  it("ADR-0008 ligne 14 : le nom, l'avatar et le groupe sont quand même enregistrés par un update sans email, la ligne garde son ancien email", async () => {
    uneAutreLigneVientDePrendreLAdresse(baseAvec(compteSurAncienEmail));

    const compte = await reconcilier(profilModifieSurLaPlateforme);

    const ecriture = db.user.update.mock.calls[1][0];

    expect(ecriture.data).not.toHaveProperty("email");
    expect(ecriture.data).toEqual(
      expect.objectContaining({
        name: "Marie-Claire Martin",
        image: "https://plateforme.test/nouvelle.png",
        groupe: "Autre groupe",
      }),
    );
    expect(compte.email).toBe(EMAIL_GARDE);
  });

  it("ADR-0008 ligne 15 : l'adresse refusée est posée dans emailPlateformeEnConflit, puis effacée quand la mise à jour de l'email réussit", async () => {
    const base = baseAvec(compteSurAncienEmail, leaPorteuse);

    await reconcilier(identiteMarie);

    expect(db.user.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        emailPlateformeEnConflit: identiteMarie.email,
      }),
    );
    expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("email");

    base.set(leaPorteuse.id, { ...leaPorteuse, email: "lea@neuf.fr" });

    await reconcilier(identiteMarie);

    expect(db.user.update.mock.calls[1][0].data).toEqual(
      expect.objectContaining({
        email: identiteMarie.email,
        emailPlateformeEnConflit: null,
      }),
    );
  });

  it("journalise sans identifiant de porteur quand l'adresse se libère entre la collision et sa relecture", async () => {
    baseAvec(compteSurAncienEmail);
    db.user.update.mockRejectedValueOnce(unicite());

    const compte = await reconcilier(identiteMarie);

    expect(compte.email).toBe(EMAIL_GARDE);
    expect(journal.mock.calls[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ compteId: "u1", porteurId: undefined }),
      ]),
    );
  });

  it("n'essaie pas d'écrire un email que la lecture montre déjà porté par une autre ligne", async () => {
    baseAvec(compteSurAncienEmail, leaPorteuse);

    await reconcilier(identiteMarie);

    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("email");
    expect(journal).toHaveBeenCalledTimes(1);
    expect(journal.mock.calls[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ compteId: "u1", porteurId: "u2" }),
      ]),
    );
  });

  it("tant que le conflit dure et que rien d'autre ne change, n'écrit rien et ne journalise pas de nouveau", async () => {
    baseAvec(
      {
        ...compteSurAncienEmail,
        emailPlateformeEnConflit: identiteMarie.email,
      },
      leaPorteuse,
    );

    await reconcilier(identiteMarie);
    await reconcilier(identiteMarie);

    aucuneEcriture();
    expect(journal).not.toHaveBeenCalled();
  });

  it("ne journalise l'évènement qu'une fois quand le conflit dure sur plusieurs requêtes", async () => {
    baseAvec(compteSurAncienEmail, leaPorteuse);

    await reconcilier(identiteMarie);
    await reconcilier(identiteMarie);
    await reconcilier(identiteMarie);

    expect(journal).toHaveBeenCalledTimes(1);
  });

  it("efface emailPlateformeEnConflit quand WordPress revient à l'adresse que l'app garde", async () => {
    baseAvec({
      ...compteSurAncienEmail,
      emailPlateformeEnConflit: identiteMarie.email,
    });

    const compte = await reconcilier({
      ...identiteMarie,
      email: EMAIL_GARDE,
    });

    expect(compte.emailPlateformeEnConflit).toBeNull();
    expect(db.user.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ emailPlateformeEnConflit: null }),
    );
  });

  it("ne voit pas de conflit quand la ligne qui porte l'adresse est la sienne, la base comparant les emails sans tenir compte de la casse", async () => {
    const compte = { ...compteMarie, email: "Marie@Neuf.fr" };

    db.user.findUnique.mockResolvedValue(compte as never);
    db.user.update.mockResolvedValue(compte as never);

    await reconcilier(identiteMarie);

    expect(db.user.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ email: identiteMarie.email }),
    );
    expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty(
      "emailPlateformeEnConflit",
      identiteMarie.email,
    );
    expect(journal).not.toHaveBeenCalled();
  });

  it("laisse remonter une panne de la base qui n'est pas une collision d'email", async () => {
    baseAvec(compteSurAncienEmail);
    db.user.update.mockRejectedValueOnce(new Error("connexion perdue"));

    await expect(reconcilier(identiteMarie)).rejects.toThrow(
      "connexion perdue",
    );
  });
});

describe("reconcilier - la ligne d'un encadrant déjà liée à un autre compte n'est jamais rattachée par l'email (ADR-0008, décision 4)", () => {
  const quentin: Compte = {
    ...compteMarie,
    id: "q1",
    wpUserId: 9,
    name: "Quentin Bruneau",
    role: "ADMIN",
    email: identiteMarie.email,
  };

  const romane: IdentiteWp = {
    ...identiteMarie,
    wpUserId: 20,
    name: "Romane Petit",
  };

  let journal: MockInstance;

  beforeEach(() => {
    journal = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("ADR-0008 ligne 19 : une personne qui reprend l'adresse d'un administrateur ne reçoit ni sa ligne ni son rôle", async () => {
    baseAvec(quentin);

    const compte = await reconcilier(romane);

    expect(compte.id).not.toBe("q1");
    expect(compte.role).not.toBe("ADMIN");
    expect(db.user.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "q1" } }),
    );
  });

  it.each(ROLES_ENCADRANT)(
    "ADR-0008 ligne 19 : la ligne du rôle %s liée à un autre wpUserId n'est jamais rattachée par l'email",
    async (role) => {
      baseAvec({ ...quentin, role });

      const compte = await reconcilier(romane);

      expect(compte.id).not.toBe("q1");
      expect(db.user.update).not.toHaveBeenCalled();
    },
  );

  it("ADR-0008 ligne 20 : la personne reçoit une ligne neuve, sans rôle, avec un email provisoire et l'adresse annoncée en conflit", async () => {
    baseAvec(quentin);

    await reconcilier(romane);

    expect(db.user.create).toHaveBeenCalledTimes(1);
    expect(db.user.create).toHaveBeenCalledWith({
      data: {
        wpUserId: 20,
        email: emailProvisoire(20),
        name: "Romane Petit",
        image: identiteMarie.image,
        groupe: "Groupe Saint-Michel",
        emailPlateformeEnConflit: identiteMarie.email,
      },
    });
  });

  it("ADR-0008 ligne 20 : le refus est journalisé avec les identifiants des deux lignes", async () => {
    baseAvec(quentin);

    await reconcilier(romane);

    expect(journal).toHaveBeenCalledTimes(1);
    expect(journal.mock.calls[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ compteId: "nouveau", porteurId: "q1" }),
      ]),
    );
  });

  it.each(ROLES_ENCADRANT)(
    "ADR-0008 ligne 21 : la ligne du rôle %s créée avant l'authentification, sans wpUserId, est toujours rattachée par l'email",
    async (role) => {
      baseAvec({ ...quentin, role, wpUserId: null });

      const compte = await reconcilier(romane);

      expect(compte.id).toBe("q1");
      expect(db.user.update.mock.calls[0][0]).toEqual({
        where: { id: "q1" },
        data: { wpUserId: 20 },
      });
      expect(db.user.create).not.toHaveBeenCalled();
    },
  );

  it("ADR-0008 ligne 22 : quand l'adresse se libère, la ligne provisoire reçoit l'adresse annoncée et la colonne de conflit est effacée", async () => {
    const base = baseAvec(quentin);

    await reconcilier(romane);
    base.set("q1", { ...quentin, email: "quentin@neuf.fr" });
    await reconcilier(romane);

    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(db.user.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        email: identiteMarie.email,
        emailPlateformeEnConflit: null,
      }),
    );
  });

  it("ADR-0008 ligne 23 : tant que l'encadrant tient l'adresse, les requêtes suivantes de la personne n'écrivent rien et ne journalisent pas de nouveau", async () => {
    baseAvec(quentin);

    await reconcilier(romane);
    await reconcilier(romane);
    await reconcilier(romane);

    expect(db.user.create).toHaveBeenCalledTimes(1);
    expect(db.user.update).not.toHaveBeenCalled();
    expect(journal).toHaveBeenCalledTimes(1);
  });

  it("ADR-0008 ligne 19 : la base trouvant l'adresse de l'administrateur à une autre casse, sa ligne n'est toujours pas rattachée", async () => {
    baseAvec();
    db.user.findUnique.mockImplementation((async ({
      where,
    }: {
      where: { wpUserId?: number; email?: string };
    }) =>
      where.wpUserId === undefined
        ? { ...quentin, email: "Marie@Neuf.fr" }
        : null) as never);

    const compte = await reconcilier(romane);

    expect(compte.id).not.toBe("q1");
    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.user.create).toHaveBeenCalledTimes(1);
  });

  it("ADR-0008 ligne 19 : quand l'encadrant reprend une adresse que la ligne guérie porte, il garde son email et personne n'est rattaché", async () => {
    const gueri: Compte = {
      ...compteMarie,
      id: "r1",
      wpUserId: 20,
      role: "CHEF",
      name: "Romane Petit",
      email: identiteMarie.email,
    };

    baseAvec({ ...quentin, email: "quentin@neuf.fr" }, gueri);

    await reconcilier({
      ...identiteMarie,
      wpUserId: 9,
      name: "Quentin Bruneau",
    });

    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(db.user.update.mock.calls[0][0].where).toEqual({ id: "q1" });
    expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("email");
    expect(db.user.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "r1" } }),
    );
  });

  it("ADR-0008 ligne 27 : une adresse inventée qui est celle d'une ligne provisoire ne rattache jamais cette ligne à une autre personne", async () => {
    const provisoire: Compte = {
      ...compteMarie,
      id: "r1",
      wpUserId: 20,
      role: "CHEF",
      email: emailProvisoire(20),
    };

    baseAvec(provisoire);

    const compte = await reconcilier({
      ...identiteMarie,
      wpUserId: 21,
      email: emailProvisoire(20),
    });

    expect(compte.id).not.toBe("r1");
    expect(db.user.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "r1" } }),
    );
  });
});

describe("reconcilier - deux requêtes de la première connexion en même temps", () => {
  let journal: MockInstance;

  beforeEach(() => {
    journal = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  const ligneCreeeParLAutreRequete: Compte = { ...compteMarie, id: "autre" };

  function uneAutreRequeteVientDeCreerLaLigne(base: Map<string, Compte>) {
    db.user.create.mockImplementationOnce((async () => {
      base.set(ligneCreeeParLAutreRequete.id, {
        ...ligneCreeeParLAutreRequete,
      });

      throw unicite();
    }) as never);
  }

  it("une personne sans ligne, dont l'autre requête vient de créer la ligne : relit la ligne par wpUserId et la renvoie", async () => {
    uneAutreRequeteVientDeCreerLaLigne(baseAvec());

    const compte = await reconcilier(identiteMarie);

    expect(compte.id).toBe("autre");
    expect(db.user.create).toHaveBeenCalledTimes(1);
  });

  it("la ligne provisoire que l'autre requête vient de créer : relit la ligne par wpUserId et la renvoie", async () => {
    const quentin: Compte = {
      ...compteMarie,
      id: "q1",
      wpUserId: 9,
      role: "ADMIN",
    };
    const romane: IdentiteWp = { ...identiteMarie, wpUserId: 20 };
    const base = baseAvec(quentin);

    db.user.create.mockImplementationOnce((async () => {
      base.set("provisoire", {
        ...compteMarie,
        id: "provisoire",
        wpUserId: 20,
        email: emailProvisoire(20),
        emailPlateformeEnConflit: identiteMarie.email,
      });

      throw unicite();
    }) as never);

    const compte = await reconcilier(romane);

    expect(compte.id).toBe("provisoire");
    expect(db.user.create).toHaveBeenCalledTimes(1);
    expect(journal).toHaveBeenCalledTimes(1);
  });

  it("laisse remonter la collision quand aucune ligne ne porte ce wpUserId (une adresse déjà prise par une autre personne)", async () => {
    baseAvec();
    db.user.create.mockRejectedValueOnce(unicite());

    await expect(reconcilier(identiteMarie)).rejects.toMatchObject({
      code: "P2002",
    });
  });

  it("laisse remonter une panne de la base à la création, sans relire", async () => {
    baseAvec();
    db.user.create.mockRejectedValueOnce(new Error("connexion perdue"));

    await expect(reconcilier(identiteMarie)).rejects.toThrow(
      "connexion perdue",
    );
    expect(db.user.findUnique).toHaveBeenCalledTimes(2);
  });
});
