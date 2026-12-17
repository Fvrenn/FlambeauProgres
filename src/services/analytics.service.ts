import "server-only";

import type { Prisma } from "@prisma/client";

import {
  type AnalyticsPeriode,
  type Kpis,
  type StatComptee,
  type ValidationEvent,
  agregerParEtape,
  agregerParReferent,
  calculerKpis,
  construireJournal,
  debutPeriode,
} from "@/lib/analytics";
import {
  type ValidationsGroupe,
  agregerValidationsParGroupe,
} from "@/lib/groupes";
import { prisma } from "@/lib/prisma";
import { ROLES_ENCADRANT } from "@/lib/roles";

export type AnalyticsFiltres = {
  periode: AnalyticsPeriode;
  etapeId?: string;
  referentId?: string;
};

export type OptionFiltre = { id: string; name: string };

type AnalyticsData = {
  kpis: Kpis;
  parReferent: StatComptee[];
  parEtape: StatComptee[];
  journal: ValidationEvent[];
  etapesDisponibles: OptionFiltre[];
  referentsDisponibles: OptionFiltre[];
};

const CHAMPS_VALIDATION = {
  id: true,
  valideeAt: true,
  valideeParId: true,
  valideePar: { select: { name: true, role: true } },
  chefId: true,
  chef: { select: { name: true } },
  etapeId: true,
  etape: { select: { name: true, niveau: true } },
} as const;

const VALIDATION_DECLAREE_SUR_PLATEFORME = {
  origine: "PLATEFORME" as const,
  etape: { wpValue: { not: null } },
};

export class AnalyticsService {
  static async getAnalytics(
    filtres: AnalyticsFiltres,
    maintenant: Date = new Date(),
  ): Promise<AnalyticsData> {
    const filtre = filtreValidation(
      filtres,
      debutPeriode(filtres.periode, maintenant),
    );
    const [validations, options] = await Promise.all([
      lireValidations(filtre),
      lireOptionsFiltres(),
    ]);
    const journal = construireJournal(validations);

    return {
      kpis: calculerKpis(journal),
      parReferent: agregerParReferent(journal),
      parEtape: agregerParEtape(journal),
      journal,
      ...options,
    };
  }

  static async getValidationsParGroupe(
    filtres: AnalyticsFiltres,
    maintenant: Date = new Date(),
  ): Promise<ValidationsGroupe[]> {
    const where = filtreParGroupe(
      filtres,
      debutPeriode(filtres.periode, maintenant),
    );

    const [validations, groupes] = await Promise.all([
      prisma.chefEtapeStatut.findMany({
        where,
        select: { origine: true, chef: { select: { groupe: true } } },
      }),
      prisma.user.findMany({
        where: { groupe: { not: null } },
        distinct: ["groupe"],
        select: { groupe: true },
      }),
    ]);

    return agregerValidationsParGroupe(
      validations.map((validation) => ({
        groupe: validation.chef.groupe,
        origine: validation.origine,
      })),
      groupes.map((groupe) => groupe.groupe),
    );
  }
}

function filtreValidation(filtres: AnalyticsFiltres, debut: Date | null) {
  return {
    valideeParId: filtres.referentId ?? { not: null },
    valideeAt: debut ? { gte: debut } : undefined,
    etapeId: filtres.etapeId,
  };
}

function filtreParGroupe(
  filtres: AnalyticsFiltres,
  debut: Date | null,
): Prisma.ChefEtapeStatutWhereInput {
  const { etapeId, ...parReferentEtPeriode } = filtreValidation(filtres, debut);

  return {
    statut: "VALIDE",
    etapeId,
    OR: [
      { origine: "APP", ...parReferentEtPeriode },
      ...(filtres.referentId ? [] : [VALIDATION_DECLAREE_SUR_PLATEFORME]),
    ],
  };
}

async function lireValidations(filtre: ReturnType<typeof filtreValidation>) {
  const [realisations, statutsValides] = await Promise.all([
    prisma.justification.findMany({
      where: { statut: "VALIDEE", ...filtre },
      select: {
        ...CHAMPS_VALIDATION,
        objectif: { select: { code: true, description: true } },
      },
    }),
    prisma.chefEtapeStatut.findMany({
      where: { statut: "VALIDE", origine: "APP", ...filtre },
      select: CHAMPS_VALIDATION,
    }),
  ]);

  return { realisations, statutsValides };
}

async function lireOptionsFiltres() {
  const [etapesDisponibles, referentsDisponibles] = await Promise.all([
    prisma.etape.findMany({
      orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { role: { in: ROLES_ENCADRANT } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return { etapesDisponibles, referentsDisponibles };
}
