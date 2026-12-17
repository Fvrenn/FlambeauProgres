import type { Etape } from "@prisma/client";

import { tableauCsv } from "@/lib/csv";
import {
  type EspaceSuivi,
  lienDiscussion,
  lienDossier,
} from "@/lib/espaces-suivi";
import { estEtape3 } from "@/lib/roles";
import { libelleEmail } from "@/lib/email-provisoire";

const UN_JOUR_MS = 24 * 60 * 60 * 1000;

export const SANS_GROUPE = "Sans groupe";

export type EtapeSuivie = Pick<Etape, "id" | "name" | "niveau" | "type">;

export type LigneSynthese = EtapeSuivie & {
  aEvaluer: number;
  enAttenteDuChef: number;
  aValider: number;
};

export type TypeAttente = "a-evaluer" | "attente-chef" | "a-valider";

export type ChefSuivi = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  groupe: string | null;
};

export type LigneAttente = {
  id: string;
  type: TypeAttente;
  chef: ChefSuivi;
  etape: EtapeSuivie;
  objet: string;
  jours: number | null;
  lien: string;
};

type JustificationEnAttente = {
  id: string;
  soumiseAt: Date | null;
  updatedAt: Date;
  chef: ChefSuivi;
  etape: EtapeSuivie;
  objectif: { code: string; description: string };
};

export type EcussonARemettre = {
  id: string;
  valideeAt: Date | null;
  chef: { name: string; email: string; groupe: string | null };
  etape: { name: string };
  valideePar: { name: string } | null;
};

export function joursDepuis(date: Date, maintenant: Date = new Date()): number {
  return Math.max(
    0,
    Math.floor((maintenant.getTime() - date.getTime()) / UN_JOUR_MS),
  );
}

export function syntheseParEtape(
  etapes: EtapeSuivie[],
  enAttente: {
    aEvaluer: { etape: { id: string } }[];
    enAttenteDuChef: { etape: { id: string } }[];
    aValider: { etape: { id: string } }[];
  },
): LigneSynthese[] {
  const compter = (ids: string[]) =>
    ids.reduce(
      (compte, id) => compte.set(id, (compte.get(id) ?? 0) + 1),
      new Map<string, number>(),
    );
  const aEvaluer = compter(enAttente.aEvaluer.map(({ etape }) => etape.id));
  const enAttenteDuChef = compter(
    enAttente.enAttenteDuChef.map(({ etape }) => etape.id),
  );
  const aValider = compter(enAttente.aValider.map(({ etape }) => etape.id));

  return etapes
    .map((etape) => ({
      ...etape,
      aEvaluer: aEvaluer.get(etape.id) ?? 0,
      enAttenteDuChef: enAttenteDuChef.get(etape.id) ?? 0,
      aValider: aValider.get(etape.id) ?? 0,
    }))
    .filter(
      (ligne) => ligne.aEvaluer + ligne.enAttenteDuChef + ligne.aValider > 0,
    );
}

export function nomGroupe(chef: { groupe: string | null }): string {
  return chef.groupe?.trim() || SANS_GROUPE;
}

export function comparerGroupes(a: string, b: string): number {
  if (a === b) {
    return 0;
  }

  if (a === SANS_GROUPE || b === SANS_GROUPE) {
    return a === SANS_GROUPE ? 1 : -1;
  }

  return a.localeCompare(b, "fr");
}

export function parGroupe<T extends { chef: { groupe: string | null } }>(
  elements: T[],
): [string, T[]][] {
  const groupes = new Map<string, T[]>();

  for (const element of elements) {
    const groupe = nomGroupe(element.chef);

    groupes.set(groupe, [...(groupes.get(groupe) ?? []), element]);
  }

  return [...groupes.entries()].sort(([a], [b]) => comparerGroupes(a, b));
}

export function versCsvARemettre(ecussons: EcussonARemettre[]): string {
  return tableauCsv(
    ["Groupe", "Chef", "Email", "Écusson", "Valide le", "Valide par"],
    parGroupe(ecussons).flatMap(([groupe, ecussonsDuGroupe]) =>
      ecussonsDuGroupe.map((ecusson) => [
        groupe,
        ecusson.chef.name,
        libelleEmail(ecusson.chef.email),
        ecusson.etape.name,
        ecusson.valideeAt ? ecusson.valideeAt.toISOString().slice(0, 10) : "",
        ecusson.valideePar?.name ?? "",
      ]),
    ),
  );
}

export function lignesEnAttente(
  enAttente: {
    aEvaluer: JustificationEnAttente[];
    enAttenteDuChef: JustificationEnAttente[];
    aValider: { chef: ChefSuivi; etape: EtapeSuivie }[];
  },
  espace: EspaceSuivi,
  maintenant: Date,
): LigneAttente[] {
  const contexte = { espace, maintenant };

  return [
    ...enAttente.aEvaluer.map((j) =>
      ligneDeJustification(j, "a-evaluer", contexte),
    ),
    ...enAttente.enAttenteDuChef.map((j) =>
      ligneDeJustification(j, "attente-chef", contexte),
    ),
    ...enAttente.aValider.map((dossier) =>
      ligneDossierAValider(dossier, espace),
    ),
  ];
}

function ligneDeJustification(
  j: JustificationEnAttente,
  type: "a-evaluer" | "attente-chef",
  { espace, maintenant }: { espace: EspaceSuivi; maintenant: Date },
): LigneAttente {
  const depuis = type === "a-evaluer" ? j.soumiseAt : j.updatedAt;

  return {
    id: `${type}-${j.id}`,
    type,
    chef: j.chef,
    etape: j.etape,
    objet: `${j.objectif.code} - ${j.objectif.description}`,
    jours: depuis ? joursDepuis(depuis, maintenant) : null,
    lien: lienDiscussion(espaceQuiOuvre(j.etape, espace), j.etape.id, j.id),
  };
}

function espaceQuiOuvre(etape: EtapeSuivie, espace: EspaceSuivi): EspaceSuivi {
  return estEtape3(etape.type) ? espace : "referent";
}

function ligneDossierAValider(
  { chef, etape }: { chef: ChefSuivi; etape: EtapeSuivie },
  espace: EspaceSuivi,
): LigneAttente {
  return {
    id: `a-valider-${etape.id}-${chef.id}`,
    type: "a-valider",
    chef,
    etape,
    objet: "Dossier complet",
    jours: null,
    lien: lienDossier(espaceQuiOuvre(etape, espace), chef.id, etape.id),
  };
}
