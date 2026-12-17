import type {
  OrigineValidation,
  StatutChefEtape,
  TypeEtape,
} from "@prisma/client";
import type { WpTaxonomyEntry } from "./wordpress-profile";

import { jalonsImplicites } from "./parcours";
import { normalizeWpLabel } from "./wordpress-profile";

type EtapeCorrespondance = {
  id: string;
  name: string;
  wpValue: string | null;
};

type ResolutionProgression = {
  etapeIds: string[];
  nonReconnues: WpTaxonomyEntry[];
};

type EtapeDuParcours = { id: string; niveau: number; type: TypeEtape };

type StatutExistant = {
  id: string;
  etapeId: string;
  statut: StatutChefEtape;
  origine: OrigineValidation;
};

export type PlanDeclaration = {
  etapesACreer: string[];
  statutsAPromouvoir: string[];
  statutsARetirer: string[];
};

export function planifierEtapesDeclarees(demande: {
  etapeIds: string[];
  statuts: StatutExistant[];
  etapes: EtapeDuParcours[];
}): PlanDeclaration {
  const { statuts, etapes } = demande;
  const etapeIds = [
    ...demande.etapeIds,
    ...jalonsImplicitesDe(demande.etapeIds, etapes),
  ];
  const declarees = new Set(etapeIds);
  const dejaEnBase = new Set(statuts.map((statut) => statut.etapeId));

  return {
    etapesACreer: etapeIds.filter((etapeId) => !dejaEnBase.has(etapeId)),
    statutsAPromouvoir: statuts
      .filter(
        (statut) => declarees.has(statut.etapeId) && statut.statut !== "VALIDE",
      )
      .map((statut) => statut.id),
    statutsARetirer: statuts
      .filter(
        (statut) =>
          statut.origine === "PLATEFORME" && !declarees.has(statut.etapeId),
      )
      .map((statut) => statut.id),
  };
}

function jalonsImplicitesDe(
  etapeIds: string[],
  etapes: EtapeDuParcours[],
): string[] {
  const parId = new Map(etapes.map((etape) => [etape.id, etape]));
  const declarees = etapeIds
    .map((etapeId) => parId.get(etapeId))
    .filter((etape) => etape !== undefined);
  const jalons = etapes.filter((etape) => etape.type === "JALON");

  return jalonsImplicites(declarees, jalons);
}

export function resoudreProgressionWp(
  entries: WpTaxonomyEntry[],
  etapes: EtapeCorrespondance[],
): ResolutionProgression {
  const { parValeur, parLibelle } = indexerEtapes(etapes);
  const etapeIds: string[] = [];
  const dejaVues = new Set<string>();
  const nonReconnues: WpTaxonomyEntry[] = [];

  for (const entry of entries) {
    const etapeId =
      parLibelle.get(normalizeWpLabel(entry.label)) ??
      parValeur.get(entry.value);

    if (!etapeId) {
      nonReconnues.push(entry);
      continue;
    }

    if (!dejaVues.has(etapeId)) {
      dejaVues.add(etapeId);
      etapeIds.push(etapeId);
    }
  }

  return { etapeIds, nonReconnues };
}

function indexerEtapes(etapes: EtapeCorrespondance[]) {
  const parValeur = new Map<string, string>();
  const parLibelle = new Map<string, string>();

  for (const etape of etapes) {
    if (etape.wpValue) {
      parValeur.set(etape.wpValue, etape.id);
    }

    parLibelle.set(normalizeWpLabel(etape.name), etape.id);
  }

  return { parValeur, parLibelle };
}

export function avecCategories(valeurs: string[]): string[] {
  const resultat = new Set<string>();

  for (const valeur of valeurs) {
    if (/^\d{3,}$/.test(valeur)) {
      resultat.add(valeur.slice(0, -2));
    }

    resultat.add(valeur);
  }

  return [...resultat];
}

export function valeursWpPourEtapes(
  etapeIds: string[],
  etapes: EtapeCorrespondance[],
): { valeurs: string[]; sansCorrespondance: string[] } {
  const parId = new Map(etapes.map((etape) => [etape.id, etape]));
  const valeurs: string[] = [];
  const sansCorrespondance: string[] = [];

  for (const etapeId of etapeIds) {
    const wpValue = parId.get(etapeId)?.wpValue;

    if (wpValue) {
      valeurs.push(wpValue);
    } else {
      sansCorrespondance.push(etapeId);
    }
  }

  return { valeurs, sansCorrespondance };
}
