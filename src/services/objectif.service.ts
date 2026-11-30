import "server-only";

import type { ServiceResult } from "@/types";

import { Prisma, type TypeObjectif } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export const MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS =
  "Cet objectif a déjà reçu des justifications de chefs : le supprimer effacerait leur travail. Il ne pourra être supprimé que lorsque le référentiel permettra de l'archiver.";

export type ObjectifInput = {
  code: string;
  description: string;
  type: TypeObjectif;
  fichiersRequis: boolean;
  texteRequis: boolean;
};

export class ObjectifService {
  static async create(etapeId: string, data: ObjectifInput) {
    return prisma.objectif.create({ data: { etapeId, ...data } });
  }

  static async update(id: string, data: ObjectifInput) {
    return prisma.objectif.update({ where: { id }, data });
  }

  static async remove(id: string): Promise<ServiceResult> {
    return prisma.$transaction(
      async (tx): Promise<ServiceResult> => {
        const justifications = await tx.justification.count({
          where: { objectifId: id },
        });

        if (justifications > 0) {
          return {
            success: false,
            error: MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS,
          };
        }

        await tx.objectif.delete({ where: { id } });

        return { success: true };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
