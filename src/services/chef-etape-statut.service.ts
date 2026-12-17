import "server-only";

import type { PlanDeclaration } from "@/lib/wordpress-progression";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type Declaree = Pick<
  Prisma.ChefEtapeStatutUncheckedCreateInput,
  "statut" | "origine" | "valideeAt"
>;

export async function ecrirePlanDeclaration(
  chefId: string,
  plan: PlanDeclaration,
): Promise<void> {
  const declaree: Declaree = {
    statut: "VALIDE",
    origine: "PLATEFORME",
    valideeAt: new Date(),
  };

  await prisma.$transaction([
    ...creerLesEtapes(chefId, plan.etapesACreer, declaree),
    ...plan.statutsAPromouvoir.map((id) =>
      prisma.chefEtapeStatut.update({ where: { id }, data: declaree }),
    ),
    ...retirerLesStatuts(plan.statutsARetirer),
  ]);
}

function creerLesEtapes(
  chefId: string,
  etapeIds: string[],
  declaree: Declaree,
): Prisma.PrismaPromise<unknown>[] {
  if (etapeIds.length === 0) {
    return [];
  }

  return [
    prisma.chefEtapeStatut.createMany({
      data: etapeIds.map((etapeId) => ({ chefId, etapeId, ...declaree })),
      skipDuplicates: true,
    }),
  ];
}

function retirerLesStatuts(
  statutIds: string[],
): Prisma.PrismaPromise<unknown>[] {
  if (statutIds.length === 0) {
    return [];
  }

  return [
    prisma.chefEtapeStatut.deleteMany({ where: { id: { in: statutIds } } }),
  ];
}

export async function enregistrerSiPasDejaValidee(
  chefId: string,
  etapeId: string,
  valideeParId: string | null,
): Promise<boolean> {
  const validation = {
    statut: "VALIDE" as const,
    origine: "APP" as const,
    valideeAt: new Date(),
    valideeParId,
  };

  const { count } = await prisma.chefEtapeStatut.updateMany({
    where: { chefId, etapeId, statut: { not: "VALIDE" } },
    data: validation,
  });

  return count > 0 || (await creerSansDoublon(chefId, etapeId, validation));
}

async function creerSansDoublon(
  chefId: string,
  etapeId: string,
  validation: Omit<
    Prisma.ChefEtapeStatutUncheckedCreateInput,
    "chefId" | "etapeId"
  >,
): Promise<boolean> {
  try {
    await prisma.chefEtapeStatut.create({
      data: { ...validation, chefId, etapeId },
    });

    return true;
  } catch (erreur) {
    if (
      erreur instanceof Prisma.PrismaClientKnownRequestError &&
      erreur.code === "P2002"
    ) {
      return false;
    }

    throw erreur;
  }
}
