import type { TypeEtape } from "@prisma/client";

type JalonNiveau = { id: string; niveau: number };

type EtapeParcours = {
  id: string;
  niveau: number;
  type: string;
  specialiteId?: string | null;
};

export type ContexteParcours = {
  niveauMax: number;
  specialiteValidee: boolean;
  jalonProfilsValide: boolean;
  etapesValidees: Set<string>;
};

export type MotifRefus =
  | "niveau-bloque"
  | "specialite-manquante"
  | "specialite-de-l-expert-manquante"
  | "livret-servir-non-lu";

export type Accessibilite =
  | { accessible: true }
  | { accessible: false; motif: MotifRefus };

const ACCESSIBLE: Accessibilite = { accessible: true };

export const MESSAGES_REFUS_ACCES: Record<MotifRefus, string> = {
  "niveau-bloque": "Tu dois d'abord valider l'étape précédente",
  "specialite-manquante": "Tu dois d'abord valider une spécialité",
  "specialite-de-l-expert-manquante":
    "Tu dois d'abord valider la spécialité de ce profil",
  "livret-servir-non-lu": "Tu dois d'abord lire le livret « Servir »",
};

export const NIVEAU_SPECIALITES = 2;
export const NIVEAU_PROFILS = 3;

export const TYPES_ETAPE_A_OBTENIR: TypeEtape[] = ["ETAPE2", "ETAPE3"];

export const NUMERO_ETAPE_1 = "1";
export const ILLUSTRATION_ETAPE_1 = {
  src: "/livrets/decouvrir/illustration.png",
  width: 273,
  height: 251,
};

export function niveauMaxDebloque(
  jalons: JalonNiveau[],
  etapesValidees: Set<string>,
): number {
  const bloquants = jalons
    .filter((jalon) => !etapesValidees.has(jalon.id))
    .map((jalon) => jalon.niveau);

  return bloquants.length === 0
    ? Number.POSITIVE_INFINITY
    : Math.min(...bloquants);
}

export function jalonsImplicites(
  etapesDeclarees: JalonNiveau[],
  jalons: JalonNiveau[],
): string[] {
  if (etapesDeclarees.length === 0) {
    return [];
  }

  const niveauMaxDeclare = Math.max(
    ...etapesDeclarees.map((etape) => etape.niveau),
  );
  const declarees = new Set(etapesDeclarees.map((etape) => etape.id));

  return jalons
    .filter(
      (jalon) => jalon.niveau < niveauMaxDeclare && !declarees.has(jalon.id),
    )
    .map((jalon) => jalon.id);
}

export function estEtapeAObtenir(etape: { type: string }): boolean {
  return TYPES_ETAPE_A_OBTENIR.some((type) => type === etape.type);
}

export function etapeEstDebloquee(
  niveauEtape: number,
  niveauMax: number,
): boolean {
  return niveauEtape <= niveauMax;
}

export function auMoinsUneSpecialiteValidee(
  etapes: EtapeParcours[],
  etapesValidees: Set<string>,
): boolean {
  return etapes.some(
    (etape) => etape.type === "ETAPE2" && etapesValidees.has(etape.id),
  );
}

export function jalonProfilsEstValide(
  etapes: EtapeParcours[],
  etapesValidees: Set<string>,
): boolean {
  return etapes
    .filter(
      (etape) => etape.type === "JALON" && etape.niveau === NIVEAU_PROFILS,
    )
    .every((jalon) => etapesValidees.has(jalon.id));
}

export function construireContexteParcours(
  etapes: EtapeParcours[],
  etapesValidees: Set<string>,
): ContexteParcours {
  const jalons = etapes
    .filter((etape) => etape.type === "JALON")
    .map(({ id, niveau }) => ({ id, niveau }));

  return {
    niveauMax: niveauMaxDebloque(jalons, etapesValidees),
    specialiteValidee: auMoinsUneSpecialiteValidee(etapes, etapesValidees),
    jalonProfilsValide: jalonProfilsEstValide(etapes, etapesValidees),
    etapesValidees,
  };
}

export function estProfilExpert(etape: {
  specialiteId?: string | null;
}): boolean {
  return Boolean(etape.specialiteId);
}

export function accessibilite(
  etape: EtapeParcours,
  contexte: ContexteParcours,
): Accessibilite {
  if (contexte.etapesValidees.has(etape.id)) {
    return ACCESSIBLE;
  }

  if (!etapeEstDebloquee(etape.niveau, contexte.niveauMax)) {
    return refus("niveau-bloque");
  }

  if (etape.niveau < NIVEAU_PROFILS) {
    return ACCESSIBLE;
  }

  if (etape.type === "JALON") {
    return contexte.specialiteValidee
      ? ACCESSIBLE
      : refus("specialite-manquante");
  }

  return accessibiliteProfil(etape, contexte);
}

function accessibiliteProfil(
  etape: EtapeParcours,
  contexte: ContexteParcours,
): Accessibilite {
  const { specialiteValidee, jalonProfilsValide, etapesValidees } = contexte;

  if (etape.specialiteId) {
    if (!etapesValidees.has(etape.specialiteId)) {
      return refus("specialite-de-l-expert-manquante");
    }
  } else if (!specialiteValidee) {
    return refus("specialite-manquante");
  }

  return jalonProfilsValide ? ACCESSIBLE : refus("livret-servir-non-lu");
}

function refus(motif: MotifRefus): Accessibilite {
  return { accessible: false, motif };
}

export function estJalonBloquant(etape: {
  type: string;
  niveau: number;
  isValidated?: boolean;
  verrouille?: boolean;
}): boolean {
  return (
    etape.type === "JALON" &&
    etape.niveau < NIVEAU_PROFILS &&
    !etape.isValidated &&
    !etape.verrouille
  );
}
