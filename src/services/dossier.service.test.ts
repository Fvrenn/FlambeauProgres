import type { StatutJustification, TypeObjectif } from "@prisma/client";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    objectif: { groupBy: vi.fn() },
    justification: { findMany: vi.fn() },
    chefEtapeStatut: { findMany: vi.fn(), findUnique: vi.fn() },
    user: { findMany: vi.fn() },
  },
}));

import {
  estAValider,
  refusDeValidation,
  STATUTS_VALIDES,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import {
  estValideePourChef,
  getChefsAValider,
  getDossiersAValider,
  getEtatDossier,
} from "@/services/dossier.service";
import { USER_RESUME_SELECT } from "@/services/user.service";

const db = vi.mocked(prisma, true);

const etape2 = { id: "e2", niveau: 2 };
const etape3 = { id: "e3", niveau: 3 };

type Ligne = {
  chefId: string;
  statut: StatutJustification;
  objectif: { type: TypeObjectif };
};

const competence = (
  chefId: string,
  statut: StatutJustification = "AUTO_VALIDEE",
): Ligne => ({ chefId, statut, objectif: { type: "COMPETENCE" } });
const realisation = (
  chefId: string,
  statut: StatutJustification = "VALIDEE",
): Ligne => ({ chefId, statut, objectif: { type: "REALISATION" } });

function enBase(input: {
  objectifs?: { competences: number; realisations: number };
  justifications: Ligne[];
  validesPourEtape?: string[];
}) {
  const { competences, realisations } = input.objectifs ?? {
    competences: 1,
    realisations: 1,
  };
  const valides = input.validesPourEtape ?? [];

  db.objectif.groupBy.mockResolvedValue([
    ...(competences
      ? [{ type: "COMPETENCE", _count: { id: competences } }]
      : []),
    ...(realisations
      ? [{ type: "REALISATION", _count: { id: realisations } }]
      : []),
  ] as never);
  db.justification.findMany.mockImplementation((async (args: {
    where: { chefId?: string };
  }) =>
    input.justifications.filter(
      ({ chefId }) => !args.where.chefId || chefId === args.where.chefId,
    )) as never);
  db.chefEtapeStatut.findMany.mockResolvedValue(
    valides.map((chefId) => ({ chefId })) as never,
  );
  db.chefEtapeStatut.findUnique.mockImplementation((async (args: {
    where: { chefId_etapeId: { chefId: string } };
  }) =>
    valides.includes(args.where.chefId_etapeId.chefId)
      ? { statut: "VALIDE" }
      : null) as never);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getEtatDossier", () => {
  it("dit complet et pas encore validé un dossier dont tout est validé", async () => {
    enBase({ justifications: [competence("c1"), realisation("c1")] });

    expect(await getEtatDossier("c1", etape2)).toEqual({
      estComplet: true,
      estValidee: false,
    });
  });

  it("garde les deux notions séparées : un chef validé a un dossier complet qui n'est plus à valider", async () => {
    enBase({
      justifications: [competence("c1"), realisation("c1")],
      validesPourEtape: ["c1"],
    });

    const etat = await getEtatDossier("c1", etape2);

    expect(etat).toEqual({ estComplet: true, estValidee: true });
    expect(estAValider(etat)).toBe(false);
  });

  it("un objectif ajouté après la validation rend le dossier incomplet sans défaire la validation (docs/evolution-referentiel.md)", async () => {
    enBase({
      objectifs: { competences: 1, realisations: 2 },
      justifications: [competence("c1"), realisation("c1")],
      validesPourEtape: ["c1"],
    });

    expect(await getEtatDossier("c1", etape2)).toEqual({
      estComplet: false,
      estValidee: true,
    });
  });

  it("ne lit que les justifications du chef demandé, et seulement celles validées", async () => {
    enBase({ justifications: [] });

    await getEtatDossier("c1", etape2);

    expect(db.justification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          etapeId: "e2",
          statut: { in: STATUTS_VALIDES },
          chefId: "c1",
        },
      }),
    );
  });

  it("n'est jamais complet pour une étape sans objectif", async () => {
    enBase({
      objectifs: { competences: 0, realisations: 0 },
      justifications: [],
    });

    expect((await getEtatDossier("c1", etape2)).estComplet).toBe(false);
  });

  it("n'est pas complet quand il y a plus de validations que d'objectifs (égalité stricte)", async () => {
    enBase({
      justifications: [competence("c1"), competence("c1"), realisation("c1")],
    });

    expect((await getEtatDossier("c1", etape2)).estComplet).toBe(false);
  });

  it("exige sous le niveau 3 des compétences auto-validées, pas évaluées", async () => {
    enBase({
      justifications: [competence("c1", "VALIDEE"), realisation("c1")],
    });

    expect((await getEtatDossier("c1", etape2)).estComplet).toBe(false);
  });

  it("exige au niveau 3 des compétences évaluées par la commission", async () => {
    enBase({
      justifications: [competence("c1", "AUTO_VALIDEE"), realisation("c1")],
    });

    expect((await getEtatDossier("c1", etape3)).estComplet).toBe(false);

    enBase({
      justifications: [competence("c1", "VALIDEE"), realisation("c1")],
    });

    expect((await getEtatDossier("c1", etape3)).estComplet).toBe(true);
  });
});

describe("estValideePourChef", () => {
  it("lit le statut du chef sur cette étape", async () => {
    enBase({ justifications: [], validesPourEtape: ["c1"] });

    expect(await estValideePourChef("c1", "e2")).toBe(true);
    expect(await estValideePourChef("c2", "e2")).toBe(false);
  });
});

describe("getChefsAValider", () => {
  it("ne garde que les chefs complets pas encore validés", async () => {
    enBase({
      justifications: [
        competence("complet"),
        realisation("complet"),
        competence("dejaValide"),
        realisation("dejaValide"),
        competence("incomplet"),
      ],
      validesPourEtape: ["dejaValide"],
    });

    expect(await getChefsAValider(etape2)).toEqual(["complet"]);
  });

  it("lit les justifications de tous les chefs de l'étape", async () => {
    enBase({ justifications: [] });

    await getChefsAValider(etape2);

    expect(db.justification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { etapeId: "e2", statut: { in: STATUTS_VALIDES } },
      }),
    );
  });
});

describe("invariant : une seule règle pour le service de validation, l'écran et la liste", () => {
  const justifications = [
    competence("complet"),
    realisation("complet"),
    competence("dejaValide"),
    realisation("dejaValide"),
    competence("incomplet"),
    competence("objectifAjoute"),
    competence("mauvaisStatut", "VALIDEE"),
    realisation("mauvaisStatut"),
  ];
  const chefs = [
    "complet",
    "dejaValide",
    "incomplet",
    "objectifAjoute",
    "mauvaisStatut",
  ];

  it("un chef est à valider si et seulement s'il figure dans la liste des dossiers à valider de son étape", async () => {
    enBase({
      justifications,
      validesPourEtape: ["dejaValide", "objectifAjoute"],
    });

    const liste = await getChefsAValider(etape2);

    for (const chefId of chefs) {
      const etat = await getEtatDossier(chefId, etape2);

      const refus = refusDeValidation({
        type: "ETAPE2",
        aLeDroit: true,
        peutTraiterCeChef: true,
        etat,
      });

      expect([chefId, estAValider(etat)]).toEqual([
        chefId,
        liste.includes(chefId),
      ]);
      expect([chefId, refus === null]).toEqual([
        chefId,
        liste.includes(chefId),
      ]);
    }

    expect(liste).toEqual(["complet"]);
  });
});

describe("getDossiersAValider", () => {
  const etape = { ...etape2, name: "Cuisine", type: "ETAPE2" as const };

  it("rattache chaque chef à valider à son étape, sans la rechercher à part", async () => {
    enBase({ justifications: [competence("c1"), realisation("c1")] });
    db.user.findMany.mockResolvedValue([{ id: "c1" }] as never);

    expect(await getDossiersAValider(etape)).toEqual([
      { chef: { id: "c1" }, etape },
    ]);
    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["c1"] } },
      select: USER_RESUME_SELECT,
    });
  });

  it("ne cherche aucun chef quand personne n'est à valider", async () => {
    enBase({
      justifications: [competence("c1"), realisation("c1")],
      validesPourEtape: ["c1"],
    });

    expect(await getDossiersAValider(etape)).toEqual([]);
    expect(db.user.findMany).not.toHaveBeenCalled();
  });
});
