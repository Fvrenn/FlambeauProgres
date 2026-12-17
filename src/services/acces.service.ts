import "server-only";

import type { Acteur, EtapeSuivieAffichee } from "@/types";
import type { TypeEtape } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  AUCUN_DROIT,
  droitsSelonRole,
  type DroitsSurEtape,
  estReferentDOffice,
  type TypeEtapeAObtenir,
} from "@/lib/roles";
import { FILTRE_ETAPES_PAR_ASSIGNATION } from "@/services/etape-filtres.service";

const ETAPE_SUIVIE_SELECT = {
  id: true,
  name: true,
  image_src: true,
} as const;

type DroitsEtapeAvecType = DroitsSurEtape & { type: TypeEtape | null };

export async function droitsSurEtape(
  acteur: Acteur,
  etapeId: string,
): Promise<DroitsEtapeAvecType> {
  const [etape, assignation] = await Promise.all([
    prisma.etape.findUnique({
      where: { id: etapeId },
      select: { type: true },
    }),
    prisma.etapeReferent.findFirst({
      where: { referentId: acteur.id, etapeId },
      select: { id: true },
    }),
  ]);

  if (!etape) {
    return { type: null, ...AUCUN_DROIT };
  }

  return {
    type: etape.type,
    ...droitsSelonRole({
      role: acteur.role,
      type: etape.type,
      estAssigne: Boolean(assignation),
    }),
  };
}

export async function droitsSurEtapeDeType(
  acteur: Acteur,
  etapeId: string,
  type: TypeEtapeAObtenir,
): Promise<DroitsEtapeAvecType> {
  const droits = await droitsSurEtape(acteur, etapeId);

  return droits.type === type ? droits : { type: droits.type, ...AUCUN_DROIT };
}

export async function etapesSuivies(
  acteur: Acteur,
): Promise<EtapeSuivieAffichee[]> {
  if (estReferentDOffice(acteur.role)) {
    return prisma.etape.findMany({
      where: FILTRE_ETAPES_PAR_ASSIGNATION,
      select: ETAPE_SUIVIE_SELECT,
      orderBy: { ordre: "asc" },
    });
  }

  const assignations = await prisma.etapeReferent.findMany({
    where: { referentId: acteur.id, etape: FILTRE_ETAPES_PAR_ASSIGNATION },
    select: { etape: { select: ETAPE_SUIVIE_SELECT } },
    orderBy: { etape: { ordre: "asc" } },
  });

  return assignations.map((assignation) => assignation.etape);
}

export async function peutOuvrirJustification(
  acteur: Acteur,
  justificationId: string,
): Promise<boolean> {
  const justification = await prisma.justification.findUnique({
    where: { id: justificationId },
    select: { chefId: true, etapeId: true },
  });

  if (!justification) {
    return false;
  }

  if (justification.chefId === acteur.id) {
    return true;
  }

  return (await droitsSurEtape(acteur, justification.etapeId)).peutOuvrir;
}
