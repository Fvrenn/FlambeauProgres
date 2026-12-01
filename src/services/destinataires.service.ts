import "server-only";

import type { Prisma, TypeEtape, UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { estEtape3, peutOuvrirEtape3 } from "@/lib/roles";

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
      select: { referent: { select: { ...DESTINATAIRE_SELECT, role: true } } },
    }),
    estEtape3(etape.type) ? getMembresCommission() : [],
  ]);
  const assignes = assignations
    .map((assignation) => assignation.referent)
    .filter(({ role }) => peutRecevoirSur(etape, role))
    .map(({ id, email }) => ({ id, email }));

  return sansDoublon([...assignes, ...commission]);
}

export function getCoordinateursNationaux(): Promise<Destinataire[]> {
  return prisma.user.findMany({
    where: { role: "COORDINATEUR_NATIONAL" },
    select: DESTINATAIRE_SELECT,
  });
}

function peutRecevoirSur(etape: { type: TypeEtape }, role: UserRole): boolean {
  return !estEtape3(etape.type) || peutOuvrirEtape3(role);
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
