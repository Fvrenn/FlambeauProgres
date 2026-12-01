import "server-only";

import type { Prisma, TypeEtape } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { estEtape3 } from "@/lib/roles";

export type Destinataire = { id: string; email: string };

const DESTINATAIRE_SELECT = {
  id: true,
  email: true,
} as const satisfies Prisma.UserSelect;

export function getEvaluateursEtape(etape: {
  id: string;
  type: TypeEtape;
}): Promise<Destinataire[]> {
  return estEtape3(etape.type)
    ? getMembresCommission()
    : getReferentsAssignes(etape.id);
}

export function getCoordinateursNationaux(): Promise<Destinataire[]> {
  return prisma.user.findMany({
    where: { role: "COORDINATEUR_NATIONAL" },
    select: DESTINATAIRE_SELECT,
  });
}

async function getReferentsAssignes(etapeId: string): Promise<Destinataire[]> {
  const assignations = await prisma.etapeReferent.findMany({
    where: { etapeId },
    select: { referent: { select: DESTINATAIRE_SELECT } },
  });

  return assignations.map(({ referent }) => referent);
}

function getMembresCommission(): Promise<Destinataire[]> {
  return prisma.user.findMany({
    where: { role: "COMMISSION_FORMATION" },
    select: DESTINATAIRE_SELECT,
  });
}
