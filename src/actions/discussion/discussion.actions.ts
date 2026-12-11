"use server";

import type { ServiceResult, SessionUser } from "@/types";
import type { ThreadMessage } from "@/services/discussion.service";

import { z } from "zod";

import { authorizeRole } from "@/lib/auth-guards";
import { ouvrirSession } from "@/lib/auth-server";
import { ROLES_ENCADRANT } from "@/lib/roles";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";
import { revaliderApres } from "@/lib/revalidation";
import { DiscussionService } from "@/services/discussion.service";
import { getFil } from "@/services/fil-discussion.service";
import { avecPieceJointe } from "@/services/piece-jointe.service";
import {
  annulerValidation,
  validerJustification,
} from "@/services/validation-justification.service";

const justificationIdSchema = z.string().min(1);
const contenuSchema = z.string().max(LONGUEUR_MAX_CONTENU).optional();

const postMessageSchema = z.object({
  justificationId: justificationIdSchema,
  contenu: contenuSchema,
});

export async function getThread(justificationId: string) {
  try {
    const user = await ouvrirSession();

    if (!user) {
      return { success: false as const, error: "Non authentifié" };
    }

    if (!justificationIdSchema.safeParse(justificationId).success) {
      return { success: false as const, error: "Données invalides" };
    }

    return await getFil(user, justificationId);
  } catch (error) {
    console.error("Erreur lors du chargement de la discussion:", error);

    return { success: false as const, error: "Erreur serveur" };
  }
}

export async function postMessage(
  justificationId: string,
  contenu?: string,
  file?: File,
) {
  try {
    const demande = await autoriserEnvoi(justificationId, contenu);

    if (!demande.success) {
      return demande;
    }

    const { user, saisie } = demande;
    const result = await avecPieceJointe(file, (fichierData) =>
      DiscussionService.postMessage({
        acteur: user,
        authorName: user.name,
        justificationId: saisie.justificationId,
        contenu: saisie.contenu ?? null,
        fichierData,
      }),
    );

    if (result.success) {
      revaliderApres("message-envoye");
    }

    return result;
  } catch (error) {
    console.error("Erreur lors de l'envoi du message:", error);

    return { success: false as const, error: "Erreur serveur" };
  }
}

async function autoriserEnvoi(
  justificationId: string,
  contenu: string | undefined,
) {
  const user = await ouvrirSession();

  if (!user) {
    return { success: false as const, error: "Non authentifié" };
  }

  const parsed = postMessageSchema.safeParse({ justificationId, contenu });

  if (!parsed.success) {
    return { success: false as const, error: "Données invalides" };
  }

  return { success: true as const, user, saisie: parsed.data };
}

export async function validerRealisation(justificationId: string) {
  return modifierValidation({
    justificationId,
    erreurJournalisee: "Erreur lors de la validation:",
    ecrire: (user, id) =>
      validerJustification({
        acteur: user,
        valideurName: user.name,
        justificationId: id,
      }),
  });
}

export async function annulerValidationRealisation(justificationId: string) {
  return modifierValidation({
    justificationId,
    erreurJournalisee: "Erreur lors de l'annulation de la validation:",
    ecrire: (user, id) =>
      annulerValidation({ acteur: user, justificationId: id }),
  });
}

async function modifierValidation(input: {
  justificationId: string;
  erreurJournalisee: string;
  ecrire: (
    user: SessionUser,
    justificationId: string,
  ) => Promise<ServiceResult<ThreadMessage>>;
}) {
  try {
    const demande = await autoriserValidation(input.justificationId);

    if (!demande.success) {
      return demande;
    }

    const result = await input.ecrire(demande.user, demande.justificationId);

    if (result.success) {
      revaliderApres("objectif-valide");
    }

    return result;
  } catch (error) {
    console.error(input.erreurJournalisee, error);

    return { success: false as const, error: "Erreur serveur" };
  }
}

async function autoriserValidation(justificationId: string) {
  const user = await authorizeRole(...ROLES_ENCADRANT);

  if (!user) {
    return { success: false as const, error: "Non autorisé" };
  }

  const parsed = justificationIdSchema.safeParse(justificationId);

  if (!parsed.success) {
    return { success: false as const, error: "Données invalides" };
  }

  return { success: true as const, user, justificationId: parsed.data };
}
