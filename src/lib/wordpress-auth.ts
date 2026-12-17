import "server-only";

import type { CompteWp, WpTaxonomyEntry } from "@/lib/wordpress-profile";

import { createHash } from "crypto";

import { cookies } from "next/headers";

import { creerCacheMemoire } from "@/lib/cache-memoire";

const WP_URL = process.env.WORDPRESS_URL!;
const DUREE_CACHE_SESSION_MS = 60_000;
const CODE_NON_MEMBRE = "flbx_not_member";
const STATUT_PANNE_SERVEUR = 500;
const MESSAGE_PANNE_SESSION_WP =
  "Lecture de la session WordPress impossible : la personne est traitée comme déconnectée :";
const NOMBRE_MAX_SESSIONS_EN_CACHE = 1000;
const DUREE_CACHE_CHOIX_MS = 10 * 60_000;
const CLE_CHOIX = "choix";

const sessionsWp = creerCacheMemoire<WpUser>({
  dureeMs: DUREE_CACHE_SESSION_MS,
  tailleMax: NOMBRE_MAX_SESSIONS_EN_CACHE,
});

const choixWp = creerCacheMemoire<ChoixWp>({
  dureeMs: DUREE_CACHE_CHOIX_MS,
  tailleMax: 1,
});

export type ChoixWp = {
  groupe: WpTaxonomyEntry[];
  progression: WpTaxonomyEntry[];
};

type WpUser = CompteWp & {
  group: string;
  group_value?: string | number | null;
  fonction: { value: string; label: string }[];
  progression: { value: string; label: string }[];
  logout_nonce?: string;
  logout_url?: string;
};

export async function getWordpressCookieHeader(): Promise<string | null> {
  const store = await cookies();
  const all = store.getAll();

  if (!all.some((c) => c.name.startsWith("wordpress_logged_in"))) return null;

  return all
    .filter((c) => c.name.startsWith("wordpress") || c.name.startsWith("wfwaf"))
    .map((c) => `${c.name}=${encodeURIComponent(c.value)}`)
    .join("; ");
}

type SessionWp =
  | { statut: "connecte"; wp: WpUser }
  | { statut: "non-membre" }
  | { statut: "anonyme" };

export async function getSessionWp(): Promise<SessionWp> {
  const cookieHeader = await getWordpressCookieHeader();

  if (!cookieHeader) return { statut: "anonyme" };

  const cle = cleDeSession(cookieHeader);
  const enCache = sessionsWp.get(cle);

  if (enCache) return { statut: "connecte", wp: enCache };

  const session = await lireSessionWp(cookieHeader);

  if (session.statut === "connecte") sessionsWp.set(cle, session.wp);

  return session;
}

export async function fetchWpProgression(): Promise<WpTaxonomyEntry[] | null> {
  const cookieHeader = await getWordpressCookieHeader();

  if (!cookieHeader) return null;

  const session = await lireSessionWp(cookieHeader);

  return session.statut === "connecte" && Array.isArray(session.wp.progression)
    ? session.wp.progression
    : null;
}

export async function oublierSessionWp(): Promise<void> {
  const cookieHeader = await getWordpressCookieHeader();

  if (cookieHeader) sessionsWp.delete(cleDeSession(cookieHeader));
}

export async function fetchWpChoix(): Promise<ChoixWp | null> {
  const enCache = choixWp.get(CLE_CHOIX);

  if (enCache) return enCache;

  const cookieHeader = await getWordpressCookieHeader();

  if (!cookieHeader) return null;

  try {
    const res = await requeteProfilWp(cookieHeader, "/choices");

    if (!res.ok) return null;

    const choix = await res.json();

    if (!Array.isArray(choix?.groupe) || !Array.isArray(choix?.progression)) {
      return null;
    }

    choixWp.set(CLE_CHOIX, choix);

    return choix;
  } catch {
    return null;
  }
}

export function appelerProfilWp(
  cookieHeader: string,
  ecriture?: { corps: unknown },
): Promise<Response> {
  return requeteProfilWp(cookieHeader, "", ecriture);
}

function requeteProfilWp(
  cookieHeader: string,
  chemin: string,
  ecriture?: { corps: unknown },
): Promise<Response> {
  return fetch(`${WP_URL}/wp-json/flbx/v1/user-info${chemin}`, {
    method: ecriture ? "POST" : "GET",
    headers: {
      cookie: cookieHeader,
      "X-WP-Nonce": "x",
      ...(ecriture ? { "content-type": "application/json" } : {}),
    },
    body: ecriture ? JSON.stringify(ecriture.corps) : undefined,
    redirect: "manual",
    cache: "no-store",
  });
}

async function lireSessionWp(cookieHeader: string): Promise<SessionWp> {
  try {
    const res = await appelerProfilWp(cookieHeader);

    if (res.ok) {
      return { statut: "connecte", wp: await res.json() };
    }

    if (res.status === 401) {
      const erreur = await res.json().catch(() => null);

      if (erreur?.code === CODE_NON_MEMBRE) {
        return { statut: "non-membre" };
      }
    }

    if (res.status >= STATUT_PANNE_SERVEUR) {
      console.error(MESSAGE_PANNE_SESSION_WP, res.status);
    }

    return { statut: "anonyme" };
  } catch (error) {
    console.error(MESSAGE_PANNE_SESSION_WP, error);

    return { statut: "anonyme" };
  }
}

function cleDeSession(cookieHeader: string): string {
  return createHash("sha256").update(cookieHeader).digest("hex");
}
