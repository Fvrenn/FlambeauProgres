import "server-only";

import type { Acteur, ServiceResult } from "@/types";

import { prisma } from "@/lib/prisma";
import {
  etapeSeGereParAssignation,
  MESSAGE_REFUS_ASSIGNATION,
  peutGererAdministration,
} from "@/lib/roles";
import { FILTRE_ETAPES_PAR_ASSIGNATION } from "@/services/etape-filtres.service";
import { USER_RESUME_SELECT } from "@/services/user.service";

export const MESSAGE_ETAPE_SANS_ASSIGNATION =
  "Cette étape ne se gère pas par assignation : l'étape 3 relève de la commission Formation et du Coordinateur National, les jalons se valident seuls";

export class AssignationService {
  static async listEtapesAvecReferents() {
    return prisma.etape.findMany({
      where: FILTRE_ETAPES_PAR_ASSIGNATION,
      include: {
        referents: { include: { referent: { select: USER_RESUME_SELECT } } },
      },
      orderBy: { ordre: "asc" },
    });
  }

  static async assign(
    acteur: Acteur,
    referentId: string,
    etapeId: string,
  ): Promise<ServiceResult> {
    if (!peutGererAdministration(acteur.role)) {
      return { success: false, error: MESSAGE_REFUS_ASSIGNATION };
    }

    const etape = await prisma.etape.findUnique({
      where: { id: etapeId },
      select: { type: true },
    });

    if (!etape || !etapeSeGereParAssignation(etape)) {
      return {
        success: false,
        error: MESSAGE_ETAPE_SANS_ASSIGNATION,
      };
    }

    await prisma.etapeReferent.create({ data: { referentId, etapeId } });

    return { success: true };
  }

  static async remove(
    acteur: Acteur,
    referentId: string,
    etapeId: string,
  ): Promise<ServiceResult> {
    if (!peutGererAdministration(acteur.role)) {
      return { success: false, error: MESSAGE_REFUS_ASSIGNATION };
    }

    await prisma.etapeReferent.delete({
      where: { referentId_etapeId: { referentId, etapeId } },
    });

    return { success: true };
  }
}
