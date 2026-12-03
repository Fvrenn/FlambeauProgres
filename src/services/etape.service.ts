import "server-only";

import type { ServiceResult } from "@/types";
import type { OrigineValidation, TypeEtape } from "@prisma/client";

import { STATUTS_VALIDES } from "@/lib/justification";
import {
  type Accessibilite,
  accessibilite,
  construireContexteParcours,
  MESSAGES_REFUS_ACCES,
} from "@/lib/parcours";
import { prisma } from "@/lib/prisma";

export const MESSAGE_ETAPE_INTROUVABLE = "Étape introuvable";

type EtapeProgressForChef = {
  id: string;
  number: string;
  name: string;
  imageSrc: string | null;
  couleur: string | null;
  niveau: number;
  type: TypeEtape;
  done: number;
  total: number;
  verrouille: boolean;
  isValidated: boolean;
  origineValidation: OrigineValidation | null;
};

const ETAPE_PARCOURS_SELECT = {
  id: true,
  number: true,
  name: true,
  image_src: true,
  couleur: true,
  niveau: true,
  type: true,
  specialiteId: true,
  _count: { select: { objectifs: true } },
} as const;

export class EtapeService {
  static async getProgressForChef(
    chefId: string,
  ): Promise<EtapeProgressForChef[]> {
    const { etapes, doneByEtape, etapesValidees, originesParEtape } =
      await lireProgressionDuChef(chefId);
    const contexte = construireContexteParcours(etapes, etapesValidees);

    return etapes.map((etape) => ({
      id: etape.id,
      number: etape.number,
      name: etape.name,
      imageSrc: etape.image_src,
      couleur: etape.couleur,
      niveau: etape.niveau,
      type: etape.type,
      done: doneByEtape.get(etape.id) ?? 0,
      total: etape._count.objectifs,
      verrouille: !accessibilite(etape, contexte).accessible,
      isValidated: etapesValidees.has(etape.id),
      origineValidation: originesParEtape.get(etape.id) ?? null,
    }));
  }

  static async verifierAcces(
    chefId: string,
    etapeId: string,
  ): Promise<ServiceResult> {
    const { etapes, etapesValidees } = await getParcoursDuChef(chefId);

    const etape = etapes.find((candidate) => candidate.id === etapeId);

    if (!etape) {
      return { success: false, error: MESSAGE_ETAPE_INTROUVABLE };
    }

    return buildResultatAcces(
      accessibilite(etape, construireContexteParcours(etapes, etapesValidees)),
    );
  }

  static async getDashboardEtapesForChef(chefId: string) {
    const [etapes, { etapesValidees, originesParEtape }] = await Promise.all([
      prisma.etape.findMany({
        orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
        include: {
          objectifs: {
            include: { justifications: { where: { chefId } } },
          },
        },
      }),
      getValidationsDuChef(chefId),
    ]);

    const contexte = construireContexteParcours(etapes, etapesValidees);

    return etapes.map((etape) => ({
      ...etape,
      isValidated: etapesValidees.has(etape.id),
      origineValidation: originesParEtape.get(etape.id) ?? null,
      verrouille: !accessibilite(etape, contexte).accessible,
    }));
  }
}

export function buildResultatAcces(acces: Accessibilite): ServiceResult {
  return acces.accessible
    ? { success: true }
    : { success: false, error: MESSAGES_REFUS_ACCES[acces.motif] };
}

export async function getParcoursDuChef(chefId: string) {
  const [etapes, { etapesValidees }] = await Promise.all([
    prisma.etape.findMany({
      select: { id: true, niveau: true, type: true, specialiteId: true },
    }),
    getValidationsDuChef(chefId),
  ]);

  return { etapes, etapesValidees };
}

async function lireProgressionDuChef(chefId: string) {
  const [etapes, validees, validations] = await Promise.all([
    prisma.etape.findMany({
      orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
      select: ETAPE_PARCOURS_SELECT,
    }),
    prisma.justification.groupBy({
      by: ["etapeId"],
      where: { chefId, statut: { in: STATUTS_VALIDES } },
      _count: { id: true },
    }),
    getValidationsDuChef(chefId),
  ]);

  return {
    etapes,
    doneByEtape: new Map(validees.map((v) => [v.etapeId, v._count.id])),
    ...validations,
  };
}

async function getValidationsDuChef(chefId: string) {
  const statuts = await prisma.chefEtapeStatut.findMany({
    where: { chefId, statut: "VALIDE" },
    select: { etapeId: true, origine: true },
  });

  return {
    etapesValidees: new Set(statuts.map((statut) => statut.etapeId)),
    originesParEtape: new Map(
      statuts.map((statut) => [statut.etapeId, statut.origine]),
    ),
  };
}
