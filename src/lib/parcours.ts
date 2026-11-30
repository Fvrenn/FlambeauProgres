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

export function etapeEstAccessible(
  etape: EtapeParcours,
  contexte: ContexteParcours,
): boolean {
  const { niveauMax, specialiteValidee, jalonProfilsValide, etapesValidees } =
    contexte;

  if (etapesValidees.has(etape.id)) {
    return true;
  }

  if (!etapeEstDebloquee(etape.niveau, niveauMax)) {
    return false;
  }

  if (etape.niveau < NIVEAU_PROFILS) {
    return true;
  }

  if (etape.type === "JALON") {
    return specialiteValidee;
  }

  if (etape.specialiteId) {
    return etapesValidees.has(etape.specialiteId) && jalonProfilsValide;
  }

  return specialiteValidee && jalonProfilsValide;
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
