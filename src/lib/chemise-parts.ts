import type { Branche } from "@/lib/wordpress-profile";

import {
  estEtapeAObtenir,
  NUMERO_ETAPE_1,
  NIVEAU_SPECIALITES,
  NIVEAU_PROFILS,
} from "@/lib/parcours";

export const MODELE_CHEMISE = "/chemise/chemise.glb?v=6f7ef4908d7c";

const EPAULETTES_PAR_BRANCHE: Record<Branche, string[]> = {
  F: ["Epaulette branche F gauche", "Epaulette branche F droite"],
  PF: ["Epaulette branche PF gauche", "Epaulette branche PF droite"],
};

const PREFIXE_ECUSSON = "badge_";

export const NIVEAUX_PASSANTS = [
  1,
  NIVEAU_SPECIALITES,
  NIVEAU_PROFILS,
] as const;
export type NiveauPassant = (typeof NIVEAUX_PASSANTS)[number];
export type NiveauChemise = 0 | NiveauPassant;

const EPAULETTE_NODES = Object.values(EPAULETTES_PAR_BRANCHE).flat();

export type EtapeAvancement = {
  number: string;
  type: string;
  isValidated?: boolean;
};

export function toSceneNodeName(name: string): string {
  return name.replace(/\s/g, "_").replace(/[[\].:/]/g, "");
}

export function niveauChemise(etapes: EtapeAvancement[]): NiveauChemise {
  const validees = etapes.filter((etape) => etape.isValidated);
  const decouvrir = validees.some(
    (etape) => etape.type === "JALON" && etape.number === NUMERO_ETAPE_1,
  );

  if (!decouvrir) return 0;
  if (validees.some((etape) => etape.type === "ETAPE3")) return NIVEAU_PROFILS;

  return validees.some(estEtapeAObtenir) ? NIVEAU_SPECIALITES : 1;
}

export function estNoeudEcusson(nom: string): boolean {
  return nom.startsWith(PREFIXE_ECUSSON);
}

export function ecussonsAllumes(
  etapes: EtapeAvancement[],
  selection?: string,
): Set<string> {
  const numeros = etapes
    .filter((etape) => estEtapeAObtenir(etape) && etape.isValidated)
    .map((etape) => etape.number);

  if (selection) numeros.push(selection);

  return new Set(
    numeros.map((numero) => PREFIXE_ECUSSON + numero.toLowerCase()),
  );
}

export function getEpauletteVisibility(
  branche: Branche | null,
): Map<string, boolean> {
  const visibles = new Set(
    branche ? EPAULETTES_PAR_BRANCHE[branche].map(toSceneNodeName) : [],
  );

  return new Map(
    EPAULETTE_NODES.map((name) => {
      const sceneName = toSceneNodeName(name);

      return [sceneName, visibles.has(sceneName)];
    }),
  );
}

export function nomPassant(niveau: NiveauPassant): string {
  return toSceneNodeName("Etape " + niveau);
}

export function visibiliteChemise(
  branche: Branche | null,
  niveau: NiveauChemise,
  celebration: NiveauPassant | null = null,
): Map<string, boolean> {
  const visibles = getEpauletteVisibility(branche);

  visibles.set(toSceneNodeName("Etape 1.001"), false);
  for (const passant of NIVEAUX_PASSANTS) {
    if (passant !== celebration) {
      visibles.set(nomPassant(passant), passant <= niveau);
    }
  }

  return visibles;
}
