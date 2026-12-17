import "server-only";

import type { Prisma, UserRole } from "@prisma/client";
import type { DossierAValider } from "@/types";

import { prisma } from "@/lib/prisma";
import { peutEvaluerEtape3 } from "@/lib/roles";
import { getDossiersAValider } from "@/services/dossier.service";
import { JUSTIFICATION_SUIVIE_INCLUDE } from "@/services/referent.service";

export const FILTRE_ETAPES_ETAPE_3 = {
  type: "ETAPE3",
  actif: true,
} satisfies Prisma.EtapeWhereInput;

export class SuiviEtape3Service {
  static async getEvaluations(role: UserRole) {
    const [justificationsAEvaluer, justificationsEnAttente] = await Promise.all(
      [
        prisma.justification.findMany({
          where: { etape: FILTRE_ETAPES_ETAPE_3, statut: "SOUMISE" },
          include: JUSTIFICATION_SUIVIE_INCLUDE,
          orderBy: { soumiseAt: "asc" },
        }),
        prisma.justification.findMany({
          where: { etape: FILTRE_ETAPES_ETAPE_3, statut: "DEMANDE_PRECISION" },
          include: JUSTIFICATION_SUIVIE_INCLUDE,
          orderBy: { updatedAt: "asc" },
        }),
      ],
    );

    return {
      justificationsAEvaluer,
      justificationsEnAttente,
      peutEvaluer: peutEvaluerEtape3(role),
    };
  }

  static compterEvaluations(): Promise<number> {
    return prisma.justification.count({
      where: { etape: FILTRE_ETAPES_ETAPE_3, statut: "SOUMISE" },
    });
  }

  static getJustificationSuivie(justificationId: string) {
    return prisma.justification.findFirst({
      where: { id: justificationId, etape: FILTRE_ETAPES_ETAPE_3 },
      include: JUSTIFICATION_SUIVIE_INCLUDE,
    });
  }

  static getDossiersAValider(): Promise<DossierAValider[]> {
    return dossiersCompletsEtape3();
  }

  static async compterValidations(): Promise<number> {
    return (await dossiersCompletsEtape3()).length;
  }
}

async function dossiersCompletsEtape3(): Promise<DossierAValider[]> {
  const etapes = await prisma.etape.findMany({
    where: FILTRE_ETAPES_ETAPE_3,
    select: { id: true, name: true, niveau: true, type: true },
    orderBy: { ordre: "asc" },
  });

  return (await Promise.all(etapes.map(getDossiersAValider))).flat();
}
