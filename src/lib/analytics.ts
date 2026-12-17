import type { UserRole } from "@prisma/client";
import type { SensDeTri } from "@/lib/tableau";

import { tableauCsv } from "@/lib/csv";

export type AnalyticsPeriode = "30j" | "3m" | "12m" | "tout";

export const PERIODES: { key: AnalyticsPeriode; label: string }[] = [
  { key: "30j", label: "30 jours" },
  { key: "3m", label: "3 mois" },
  { key: "12m", label: "12 mois" },
  { key: "tout", label: "Depuis le début" },
];

const JOURS_PAR_PERIODE: Record<AnalyticsPeriode, number | null> = {
  "30j": 30,
  "3m": 90,
  "12m": 365,
  tout: null,
};

export function parsePeriode(value: string | undefined): AnalyticsPeriode {
  return value === "30j" ||
    value === "3m" ||
    value === "12m" ||
    value === "tout"
    ? value
    : "tout";
}

export function debutPeriode(
  periode: AnalyticsPeriode,
  maintenant: Date,
): Date | null {
  const jours = JOURS_PAR_PERIODE[periode];

  if (jours === null) {
    return null;
  }

  return new Date(maintenant.getTime() - jours * 24 * 60 * 60 * 1000);
}

type TypeValidation = "REALISATION" | "ETAPE";

export type ValidationEvent = {
  id: string;
  type: TypeValidation;
  date: Date;
  valideurId: string;
  valideurName: string;
  valideurRole: UserRole;
  chefId: string;
  chefName: string;
  etapeId: string;
  etapeName: string;
  etapeNiveau: number;
  objet: string;
  justificationId: string | null;
};

type ValidationLue = {
  valideeAt: Date | null;
  valideeParId: string | null;
  valideePar: { name: string; role: UserRole } | null;
  chefId: string;
  chef: { name: string };
  etapeId: string;
  etape: { name: string; niveau: number };
};

export function construireJournal(validations: {
  realisations: (ValidationLue & {
    id: string;
    objectif: { code: string; description: string };
  })[];
  statutsValides: (ValidationLue & { id: string })[];
}): ValidationEvent[] {
  return [
    ...validations.realisations.map((realisation) => ({
      ...toEvenement(realisation),
      id: `r-${realisation.id}`,
      type: "REALISATION" as const,
      objet: `${realisation.objectif.code} - ${realisation.objectif.description}`,
      justificationId: realisation.id,
    })),
    ...validations.statutsValides.map((statut) => ({
      ...toEvenement(statut),
      id: `e-${statut.id}`,
      type: "ETAPE" as const,
      objet: "Étape validée",
      justificationId: null,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
}

function toEvenement(validation: ValidationLue) {
  return {
    date: validation.valideeAt ?? new Date(0),
    valideurId: validation.valideeParId ?? "",
    valideurName: validation.valideePar?.name ?? "Inconnu",
    valideurRole: validation.valideePar?.role ?? "REFERENT",
    chefId: validation.chefId,
    chefName: validation.chef.name,
    etapeId: validation.etapeId,
    etapeName: validation.etape.name,
    etapeNiveau: validation.etape.niveau,
  };
}

export type StatComptee = {
  id: string;
  label: string;
  total: number;
};

function compter(
  evenements: ValidationEvent[],
  cle: (evenement: ValidationEvent) => { id: string; label: string },
): StatComptee[] {
  const compteurs = new Map<string, StatComptee>();

  for (const evenement of evenements) {
    const { id, label } = cle(evenement);
    const stat = compteurs.get(id) ?? { id, label, total: 0 };

    stat.total += 1;
    compteurs.set(id, stat);
  }

  return [...compteurs.values()].sort(
    (a, b) => b.total - a.total || a.label.localeCompare(b.label),
  );
}

export function agregerParReferent(
  evenements: ValidationEvent[],
): StatComptee[] {
  return compter(evenements, (evenement) => ({
    id: evenement.valideurId,
    label: evenement.valideurName,
  }));
}

export function agregerParEtape(evenements: ValidationEvent[]): StatComptee[] {
  return compter(evenements, (evenement) => ({
    id: evenement.etapeId,
    label: evenement.etapeName,
  }));
}

export type Kpis = {
  total: number;
  realisations: number;
  etapesValidees: number;
  referentsActifs: number;
  chefsConcernes: number;
  etapesConcernees: number;
};

export function calculerKpis(evenements: ValidationEvent[]): Kpis {
  return {
    total: evenements.length,
    realisations: evenements.filter(
      (evenement) => evenement.type === "REALISATION",
    ).length,
    etapesValidees: evenements.filter((evenement) => evenement.type === "ETAPE")
      .length,
    referentsActifs: new Set(evenements.map((e) => e.valideurId)).size,
    chefsConcernes: new Set(evenements.map((e) => e.chefId)).size,
    etapesConcernees: new Set(evenements.map((e) => e.etapeId)).size,
  };
}

const ENTETES_CSV = [
  "Date",
  "Type",
  "Valide par",
  "Role",
  "Chef",
  "Etape",
  "Objet",
];

export function versCsv(evenements: ValidationEvent[]): string {
  return tableauCsv(
    ENTETES_CSV,
    evenements.map((evenement) => [
      evenement.date.toISOString(),
      evenement.type,
      evenement.valideurName,
      evenement.valideurRole,
      evenement.chefName,
      evenement.etapeName,
      evenement.objet,
    ]),
  );
}

export type FiltreTypeJournal = "TOUT" | TypeValidation;

export type ColonneJournal = "date" | "valideurName" | "chefName" | "etapeName";

export function filtrerJournal(
  evenements: ValidationEvent[],
  { recherche, type }: { recherche: string; type: FiltreTypeJournal },
): ValidationEvent[] {
  const terme = recherche.trim().toLowerCase();

  return evenements.filter((evenement) => {
    if (type !== "TOUT" && evenement.type !== type) {
      return false;
    }

    if (!terme) {
      return true;
    }

    return [
      evenement.valideurName,
      evenement.chefName,
      evenement.etapeName,
      evenement.objet,
    ]
      .join(" ")
      .toLowerCase()
      .includes(terme);
  });
}

export function trierJournal(
  evenements: ValidationEvent[],
  colonne: ColonneJournal,
  sens: SensDeTri,
): ValidationEvent[] {
  return [...evenements].sort((a, b) => {
    const comparaison =
      colonne === "date"
        ? a.date.getTime() - b.date.getTime()
        : a[colonne].localeCompare(b[colonne]);

    return sens === "descending" ? -comparaison : comparaison;
  });
}
