import {
  NIVEAUX_PASSANTS,
  type NiveauChemise,
  type NiveauPassant,
} from "@/lib/chemise-parts";

export function lireNiveauVu(valeur: string | null): NiveauChemise | null {
  if (valeur === "0") return 0;

  return NIVEAUX_PASSANTS.find((niveau) => String(niveau) === valeur) ?? null;
}

export function passantACelebrer(
  niveau: NiveauChemise,
  vu: NiveauChemise | null,
  animationReduite: boolean,
): NiveauPassant | null {
  if (animationReduite || vu === null || niveau === 0 || niveau <= vu)
    return null;

  return niveau;
}

export function niveauAvantCelebration(niveau: NiveauPassant): NiveauChemise {
  return NIVEAUX_PASSANTS[NIVEAUX_PASSANTS.indexOf(niveau) - 1] ?? 0;
}
