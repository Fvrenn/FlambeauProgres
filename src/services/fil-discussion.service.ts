import "server-only";

import type { Acteur, ServiceResult } from "@/types";
import type { StatutJustification } from "@prisma/client";

import {
  MESSAGE_ACCES_REFUSE,
  MESSAGE_JUSTIFICATION_INTROUVABLE,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { peutOuvrirJustification } from "@/services/acces.service";
import {
  MESSAGE_FIL_INCLUDE,
  type ThreadMessage,
} from "@/services/discussion.service";
import { estValideePourChef } from "@/services/dossier.service";

type ThreadData = {
  justificationId: string;
  statut: StatutJustification;
  objectif: { code: string; description: string };
  chef: { id: string; name: string };
  etapeId: string;
  etapeValidee: boolean;
  messages: ThreadMessage[];
};

export async function getFil(
  acteur: Acteur,
  justificationId: string,
): Promise<ServiceResult<ThreadData>> {
  if (!(await peutOuvrirJustification(acteur, justificationId))) {
    return { success: false, error: MESSAGE_ACCES_REFUSE };
  }

  const justification = await lireJustificationAvecFil(justificationId);

  if (!justification) {
    return { success: false, error: MESSAGE_JUSTIFICATION_INTROUVABLE };
  }

  return {
    success: true,
    data: {
      justificationId: justification.id,
      statut: justification.statut,
      objectif: justification.objectif,
      chef: justification.chef,
      etapeId: justification.etapeId,
      etapeValidee: await estValideePourChef(
        justification.chefId,
        justification.etapeId,
      ),
      messages: justification.messages,
    },
  };
}

function lireJustificationAvecFil(justificationId: string) {
  return prisma.justification.findUnique({
    where: { id: justificationId },
    include: {
      chef: { select: { id: true, name: true } },
      objectif: { select: { code: true, description: true, type: true } },
      messages: {
        include: MESSAGE_FIL_INCLUDE,
        orderBy: { createdAt: "asc" },
      },
    },
  });
}
