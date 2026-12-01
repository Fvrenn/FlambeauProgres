"use server";

import type { ServiceResult, SessionUser } from "@/types";
import type { ThreadMessage } from "@/services/discussion.service";

import { z } from "zod";

import { authorizeRole } from "@/lib/auth-guards";
import { getUser } from "@/lib/auth-server";
import { ROLES_ENCADRANT } from "@/lib/roles";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";
import { revaliderApres } from "@/lib/revalidation";
import { StorageService } from "@/services/storage.service";
import { DiscussionService } from "@/services/discussion.service";

const justificationIdSchema = z.string().min(1);
const contenuSchema = z.string().max(LONGUEUR_MAX_CONTENU).optional();

export async function getThread(justificationId: string) {
  try {
    const user = await getUser();

    if (!user) {
      return { success: false as const, error: "Non authentifié" };
    }

    if (!justificationIdSchema.safeParse(justificationId).success) {
      return { success: false as const, error: "Données invalides" };
    }

    return await DiscussionService.getThread(
      user.id,
      user.role,
      justificationId,
    );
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
    const user = await getUser();

    if (!user) {
      return { success: false as const, error: "Non authentifié" };
    }

    const parsed = z
      .object({
        justificationId: justificationIdSchema,
        contenu: contenuSchema,
      })
      .safeParse({ justificationId, contenu });

    if (!parsed.success) {
      return { success: false as const, error: "Données invalides" };
    }

    const pieceJointe = await DiscussionService.stockerPieceJointe(file);

    if (!pieceJointe.success) {
      return pieceJointe;
    }

    const result = await enregistrerMessage({
      viewerId: user.id,
      viewerRole: user.role,
      authorName: user.name,
      justificationId: parsed.data.justificationId,
      contenu: parsed.data.contenu ?? null,
      fichierData: pieceJointe.data,
    });

    if (result.success) {
      revaliderApres("message-envoye");
    }

    return result;
  } catch (error) {
    console.error("Erreur lors de l'envoi du message:", error);

    return { success: false as const, error: "Erreur serveur" };
  }
}

type EnvoiDeMessage = Parameters<typeof DiscussionService.postMessage>[0];

async function enregistrerMessage(envoi: EnvoiDeMessage) {
  try {
    const result = await DiscussionService.postMessage(envoi);

    if (!result.success) {
      await supprimerPieceJointe(envoi.fichierData);
    }

    return result;
  } catch (serviceError) {
    await supprimerPieceJointe(envoi.fichierData);

    throw serviceError;
  }
}

async function supprimerPieceJointe(
  fichierData: EnvoiDeMessage["fichierData"],
) {
  if (fichierData) {
    await StorageService.deleteFile(fichierData.cheminFichier);
  }
}

export async function validateRealisation(justificationId: string) {
  return modifierValidation({
    justificationId,
    erreurJournalisee: "Erreur lors de la validation:",
    ecrire: (user, id) =>
      DiscussionService.validateRealisation({
        referentId: user.id,
        referentName: user.name,
        referentRole: user.role,
        justificationId: id,
      }),
  });
}

export async function annulerValidationRealisation(justificationId: string) {
  return modifierValidation({
    justificationId,
    erreurJournalisee: "Erreur lors de l'annulation de la validation:",
    ecrire: (user, id) =>
      DiscussionService.annulerValidation({
        referentId: user.id,
        referentRole: user.role,
        justificationId: id,
      }),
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
