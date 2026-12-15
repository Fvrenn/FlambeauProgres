import type { ServiceResult } from "@/types";

import {
  appelerProfilWp,
  getWordpressCookieHeader,
  oublierSessionWp,
} from "@/lib/wordpress-auth";
import { avecCategories } from "@/lib/wordpress-progression";

export const MESSAGE_PLATEFORME_INJOIGNABLE = "Plateforme injoignable.";

export function ecritureProgressionActive(): boolean {
  return process.env.WORDPRESS_PROGRESSION_WRITE === "true";
}

export function pousserProgressionVersWp(
  valeurs: string[],
): Promise<ServiceResult> {
  return ecrireProfilWp({ progression: avecCategories(valeurs) });
}

export function pousserGroupeVersWp(valeur: string): Promise<ServiceResult> {
  return ecrireProfilWp({ groupe: valeur });
}

async function ecrireProfilWp(corps: unknown): Promise<ServiceResult> {
  if (!ecritureProgressionActive()) {
    return {
      success: false,
      error:
        "L'écriture du profil sur la plateforme n'est pas encore disponible.",
    };
  }

  const cookieHeader = await getWordpressCookieHeader();

  if (!cookieHeader) {
    return { success: false, error: "Session WordPress introuvable." };
  }

  return envoyerAuProfilWp(cookieHeader, corps);
}

async function envoyerAuProfilWp(
  cookieHeader: string,
  corps: unknown,
): Promise<ServiceResult> {
  try {
    const res = await appelerProfilWp(cookieHeader, { corps });

    if (!res.ok) {
      return {
        success: false,
        error: `La plateforme a refusé la mise à jour (${res.status}).`,
      };
    }
  } catch (error) {
    console.error("Écriture du profil sur la plateforme impossible:", error);

    return { success: false, error: MESSAGE_PLATEFORME_INJOIGNABLE };
  }

  await oublierSessionEnCache();

  return { success: true };
}

async function oublierSessionEnCache(): Promise<void> {
  try {
    await oublierSessionWp();
  } catch (error) {
    console.error(
      "Session WordPress en cache non oubliée après l'écriture du profil:",
      error,
    );
  }
}
