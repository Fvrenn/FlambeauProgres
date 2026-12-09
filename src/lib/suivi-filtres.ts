import type { LigneAttente, TypeAttente } from "@/lib/suivi";

import { comparerGroupes, nomGroupe } from "@/lib/suivi";

export const TOUS = "tous";

export type FiltresEnAttente = {
  statut: TypeAttente | typeof TOUS;
  etapeId: string;
  groupe: string;
  recherche: string;
};

type AvecChef = { chef: { name: string; groupe: string | null } };

export function listerGroupes(elements: AvecChef[]): string[] {
  return [...new Set(elements.map(({ chef }) => nomGroupe(chef)))].sort(
    comparerGroupes,
  );
}

export function filtrerEnAttente(
  lignes: LigneAttente[],
  { statut, etapeId, groupe, recherche }: FiltresEnAttente,
): LigneAttente[] {
  return lignes
    .filter(
      (ligne) =>
        (statut === TOUS || ligne.type === statut) &&
        (etapeId === TOUS || ligne.etape.id === etapeId) &&
        estDuGroupe(ligne, groupe) &&
        contientTerme(
          [ligne.chef.name, ligne.etape.name, ligne.objet],
          recherche,
        ),
    )
    .sort((a, b) => (b.jours ?? -1) - (a.jours ?? -1));
}

export function filtrerARemettre<
  T extends AvecChef & { etape: { name: string } },
>(
  ecussons: T[],
  { groupe, recherche }: { groupe: string; recherche: string },
): T[] {
  return ecussons
    .filter(
      (ecusson) =>
        estDuGroupe(ecusson, groupe) &&
        contientTerme([ecusson.chef.name, ecusson.etape.name], recherche),
    )
    .sort(
      (a, b) =>
        comparerGroupes(nomGroupe(a.chef), nomGroupe(b.chef)) ||
        a.chef.name.localeCompare(b.chef.name, "fr"),
    );
}

function estDuGroupe(element: AvecChef, groupe: string): boolean {
  return groupe === TOUS || nomGroupe(element.chef) === groupe;
}

function contientTerme(textes: string[], recherche: string): boolean {
  const terme = recherche.trim().toLowerCase();

  return !terme || textes.some((texte) => texte.toLowerCase().includes(terme));
}
