"use server";

import type { Acteur, ServiceResult } from "@/types";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authorizeRole } from "@/lib/auth-guards";
import { type EspaceSuivi, lienRetourDossier } from "@/lib/espaces-suivi";
import { ROLES_ENCADRANT } from "@/lib/roles";
import { EtapeService } from "@/services/etape.service";

const validerEtapeSchema = z.object({
  chefId: z.string().min(1),
  etapeId: z.string().min(1),
});

type Validation = (input: {
  chefId: string;
  etapeId: string;
  valideur: Acteur;
}) => Promise<ServiceResult>;

export async function validerEtape2(chefId: string, etapeId: string) {
  return executerValidation({
    chefId,
    etapeId,
    espace: "referent",
    valider: (input) => EtapeService.validerEtape2(input),
  });
}

export async function validerEtape3(chefId: string, etapeId: string) {
  return executerValidation({
    chefId,
    etapeId,
    espace: "coordination",
    valider: (input) => EtapeService.validerEtape3(input),
  });
}

async function executerValidation(input: {
  chefId: string;
  etapeId: string;
  espace: EspaceSuivi;
  valider: Validation;
}) {
  const { chefId, etapeId, espace, valider } = input;
  const result = await tenterValidation({ chefId, etapeId, valider });

  if (!result.success) {
    return result;
  }

  redirect(lienRetourDossier(espace, etapeId));
}

async function tenterValidation(input: {
  chefId: string;
  etapeId: string;
  valider: Validation;
}): Promise<ServiceResult> {
  try {
    const user = await authorizeRole(...ROLES_ENCADRANT);

    if (!user) {
      return { success: false, error: "Non autorisé" };
    }

    const parsed = validerEtapeSchema.safeParse({
      chefId: input.chefId,
      etapeId: input.etapeId,
    });

    if (!parsed.success) {
      return { success: false, error: "Données invalides" };
    }

    const result = await input.valider({ ...parsed.data, valideur: user });

    if (result.success) {
      revalidatePath("/", "layout");
    }

    return result;
  } catch (error) {
    console.error("Erreur lors de la validation finale de l'étape:", error);

    return { success: false, error: "Erreur serveur" };
  }
}

const validerJalonSchema = z.object({
  etapeId: z.string().min(1),
});

export async function validerJalon(etapeId: string) {
  try {
    const user = await authorizeRole("CHEF", ...ROLES_ENCADRANT);

    if (!user) {
      return { success: false, error: "Non autorisé" };
    }

    const parsed = validerJalonSchema.safeParse({ etapeId });

    if (!parsed.success) {
      return { success: false, error: "Données invalides" };
    }

    const result = await EtapeService.autoValiderJalon(
      user.id,
      parsed.data.etapeId,
    );

    if (!result.success) {
      return result;
    }

    revalidatePath("/");
    revalidatePath("/progression");

    return { success: true };
  } catch (error) {
    console.error("Erreur lors de la validation du jalon:", error);

    return { success: false, error: "Erreur serveur" };
  }
}
