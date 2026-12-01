import "server-only";

import type { Prisma, TypeEtape } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { estEtape3 } from "@/lib/roles";

export type Destinataire = { id: string; email: string };

const DESTINATAIRE_SELECT = {
  id: true,
  email: true,
} as const satisfies Prisma.UserSelect;

export async function getEvaluateursEtape(etape: {
  id: string;
  type: TypeEtape;
}): Promise<Destinataire[]> {
  const [assignations, commission] = await Promise.all([
    prisma.etapeReferent.findMany({
      where: { etapeId: etape.id },
      select: { referent: { select: DESTINATAIRE_SELECT } },
    }),
    estEtape3(etape.type) ? getMembresCommission() : [],
  ]);

  return sansDoublon([
    ...assignations.map((assignation) => assignation.referent),
    ...commission,
  ]);
}

export function getCoordinateursNationaux(): Promise<Destinataire[]> {
  return prisma.user.findMany({
    where: { role: "COORDINATEUR_NATIONAL" },
    select: DESTINATAIRE_SELECT,
  });
}

function getMembresCommission(): Promise<Destinataire[]> {
  return prisma.user.findMany({
    where: { role: "COMMISSION_FORMATION" },
    select: DESTINATAIRE_SELECT,
  });
}

function sansDoublon(destinataires: Destinataire[]): Destinataire[] {
  return [
    ...new Map(
      destinataires.map((destinataire) => [destinataire.id, destinataire]),
    ).values(),
  ];
}
