import "server-only";

import type { UserRole } from "@prisma/client";

import {
  type AnalyticsPeriode,
  type Kpis,
  type StatComptee,
  type ValidationEvent,
  agregerParEtape,
  agregerParReferent,
  calculerKpis,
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

export class AnalyticsService {
  static async getAnalytics(
    filtres: AnalyticsFiltres,
    maintenant: Date = new Date(),
  ): Promise<AnalyticsData> {
    const debut = debutPeriode(filtres.periode, maintenant);
    const filtreValidation = {
      valideeParId: filtres.referentId ?? { not: null },
      valideeAt: debut ? { gte: debut } : undefined,
      etapeId: filtres.etapeId,
    };

    const [
      realisations,
      statutsValides,
      etapesDisponibles,
      referentsDisponibles,
    ] = await Promise.all([
      prisma.justification.findMany({
        where: { statut: "VALIDEE", ...filtreValidation },
        select: {
          ...CHAMPS_VALIDATION,
          objectif: { select: { code: true, description: true } },
        },
      }),
      prisma.chefEtapeStatut.findMany({
        where: { statut: "VALIDE", origine: "APP", ...filtreValidation },
        select: CHAMPS_VALIDATION,
      }),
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

    const journal: ValidationEvent[] = [
      ...realisations.map((realisation) => ({
        ...toEvenement(realisation),
        id: `r-${realisation.id}`,
        type: "REALISATION" as const,
        objet: `${realisation.objectif.code} - ${realisation.objectif.description}`,
        justificationId: realisation.id,
      })),
      ...statutsValides.map((statut) => ({
        ...toEvenement(statut),
        id: `e-${statut.id}`,
        type: "ETAPE" as const,
        objet: "Étape validée",
        justificationId: null,
      })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime());

    return {
      kpis: calculerKpis(journal),
      parReferent: agregerParReferent(journal),
      parEtape: agregerParEtape(journal),
      journal,
      etapesDisponibles,
      referentsDisponibles,
    };
  }

  static async getValidationsParGroupe(
    filtres: AnalyticsFiltres,
    maintenant: Date = new Date(),
  ): Promise<ValidationsGroupe[]> {
    const debut = debutPeriode(filtres.periode, maintenant);

    const [validations, groupes] = await Promise.all([
      prisma.chefEtapeStatut.findMany({
        where: {
          statut: "VALIDE",
          etapeId: filtres.etapeId,
          OR: [
            {
              origine: "APP",
              valideeParId: filtres.referentId ?? { not: null },
              valideeAt: debut ? { gte: debut } : undefined,
            },
            ...(filtres.referentId
              ? []
              : [
                  {
                    origine: "PLATEFORME" as const,
                    etape: { wpValue: { not: null } },
                  },
                ]),
          ],
        },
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

function toEvenement(validation: {
  valideeAt: Date | null;
  valideeParId: string | null;
  valideePar: { name: string; role: UserRole } | null;
  chefId: string;
  chef: { name: string };
  etapeId: string;
  etape: { name: string; niveau: number };
}) {
  return {
    date: validation.valideeAt ?? new Date(0),
    referentId: validation.valideeParId ?? "",
    referentName: validation.valideePar?.name ?? "Inconnu",
    referentRole: validation.valideePar?.role ?? "REFERENT",
    chefId: validation.chefId,
    chefName: validation.chef.name,
    etapeId: validation.etapeId,
    etapeName: validation.etape.name,
    etapeNiveau: validation.etape.niveau,
  };
}
