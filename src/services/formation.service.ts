import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export const FORMATION_SELECT = {
  id: true,
  titre: true,
  imageUrl: true,
  lien: true,
} as const satisfies Prisma.FormationCardSelect;

type FormationInput = {
  titre: string;
  imageUrl: string;
  lien: string;
};

export class FormationService {
  static async list() {
    return prisma.formationCard.findMany({
      select: FORMATION_SELECT,
      orderBy: { createdAt: "asc" },
    });
  }

  static async create(data: FormationInput) {
    return prisma.formationCard.create({ data });
  }

  static async update(id: string, data: FormationInput) {
    return prisma.formationCard.update({
      where: { id },
      data,
    });
  }

  static async remove(id: string) {
    return prisma.formationCard.delete({
      where: { id },
    });
  }
}
