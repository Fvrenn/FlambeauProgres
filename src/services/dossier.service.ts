import "server-only";

import type { EtapeSuivie } from "@/lib/suivi";
import type { DossierAValider } from "@/types";

import {
  chefsAyantToutValide,
  compterParType,
  type EtatDossier,
  estAValider,
  estJustificationValidante,
  STATUTS_VALIDES,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { USER_RESUME_SELECT } from "@/services/user.service";

type EtapeDuDossier = { id: string; niveau: number };

export async function getEtatDossier(
  chefId: string,
  etape: EtapeDuDossier,
): Promise<EtatDossier> {
  const [complets, estValidee] = await Promise.all([
    chefsAvecDossierComplet(etape, chefId),
    estValideePourChef(chefId, etape.id),
  ]);

  return { estComplet: complets.includes(chefId), estValidee };
}

export async function estValideePourChef(
  chefId: string,
  etapeId: string,
): Promise<boolean> {
  const statut = await prisma.chefEtapeStatut.findUnique({
    where: { chefId_etapeId: { chefId, etapeId } },
    select: { statut: true },
  });

  return statut?.statut === "VALIDE";
}

export async function getChefsAValider(
  etape: EtapeDuDossier,
): Promise<string[]> {
  const [complets, statutsValides] = await Promise.all([
    chefsAvecDossierComplet(etape),
    prisma.chefEtapeStatut.findMany({
      where: { etapeId: etape.id, statut: "VALIDE" },
      select: { chefId: true },
    }),
  ]);
  const dejaValides = new Set(statutsValides.map(({ chefId }) => chefId));

  return complets.filter((chefId) =>
    estAValider({ estComplet: true, estValidee: dejaValides.has(chefId) }),
  );
}

export async function getDossiersAValider(
  etape: EtapeSuivie,
): Promise<DossierAValider[]> {
  const chefsIds = await getChefsAValider(etape);

  if (chefsIds.length === 0) {
    return [];
  }

  const chefs = await prisma.user.findMany({
    where: { id: { in: chefsIds } },
    select: USER_RESUME_SELECT,
  });
  const { id, name, niveau, type } = etape;

  return chefs.map((chef) => ({ chef, etape: { id, name, niveau, type } }));
}

async function chefsAvecDossierComplet(
  etape: EtapeDuDossier,
  chefId?: string,
): Promise<string[]> {
  const [totaux, justifications] = await Promise.all([
    totauxDObjectifs(etape.id),
    justificationsValidees(etape.id, chefId),
  ]);

  const validations = justifications
    .filter(({ statut, objectif }) =>
      estJustificationValidante({ statut, type: objectif.type }, etape.niveau),
    )
    .map(({ chefId: validateur, objectif }) => ({
      chefId: validateur,
      type: objectif.type,
    }));

  return chefsAyantToutValide(validations, {
    competences: compterParType(totaux, "COMPETENCE"),
    realisations: compterParType(totaux, "REALISATION"),
  });
}

function totauxDObjectifs(etapeId: string) {
  return prisma.objectif.groupBy({
    by: ["type"],
    where: { etapeId },
    _count: { id: true },
  });
}

function justificationsValidees(etapeId: string, chefId?: string) {
  return prisma.justification.findMany({
    where: {
      etapeId,
      statut: { in: STATUTS_VALIDES },
      ...(chefId ? { chefId } : {}),
    },
    select: {
      chefId: true,
      statut: true,
      objectif: { select: { type: true } },
    },
  });
}
