import "server-only";

import type { Acteur, ServiceResult } from "@/types";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  estEncadrant,
  etapeSeGereParAssignation,
  MESSAGE_REFUS_ASSIGNATION,
  peutGererAdministration,
} from "@/lib/roles";
import { FILTRE_ETAPES_PAR_ASSIGNATION } from "@/services/etape-filtres.service";
import {
  MESSAGE_UTILISATEUR_INTROUVABLE,
  USER_RESUME_SELECT,
} from "@/services/user.service";

export const MESSAGE_ETAPE_SANS_ASSIGNATION =
  "Cette étape ne se gère pas par assignation : l'étape 3 relève de la commission Formation et du Coordinateur National, les jalons se valident seuls";

export const MESSAGE_ASSIGNE_NON_ENCADRANT =
  "Seul un encadrant (référent, commission Formation, coordinateur national ou administrateur) peut être assigné à une étape";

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

    return prisma.$transaction(
      async (tx): Promise<ServiceResult> => {
        const refus = await refusDAssignation(tx, { referentId, etapeId });

        if (refus) {
          return { success: false, error: refus };
        }

        await tx.etapeReferent.create({ data: { referentId, etapeId } });

        return { success: true };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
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

async function refusDAssignation(
  tx: Prisma.TransactionClient,
  input: { referentId: string; etapeId: string },
): Promise<string | null> {
  const etape = await tx.etape.findUnique({
    where: { id: input.etapeId },
    select: { type: true },
  });

  if (!etape || !etapeSeGereParAssignation(etape)) {
    return MESSAGE_ETAPE_SANS_ASSIGNATION;
  }

  const personne = await tx.user.findUnique({
    where: { id: input.referentId },
    select: { role: true },
  });

  if (!personne) {
    return MESSAGE_UTILISATEUR_INTROUVABLE;
  }

  return estEncadrant(personne.role) ? null : MESSAGE_ASSIGNE_NON_ENCADRANT;
}
