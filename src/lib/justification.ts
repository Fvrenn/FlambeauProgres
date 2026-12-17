import type {
  StatutJustification,
  TypeEtape,
  TypeObjectif,
} from "@prisma/client";
import type { Acteur, DroitsSurLeFil } from "@/types";

import {
  competenceSoumiseAEvaluation,
  messageRefusEvaluation,
  messageRefusValidation,
  peutTraiterDossierDe,
  type TypeEtapeAObtenir,
} from "@/lib/roles";

export const LONGUEUR_MAX_CONTENU = 5000;

export const MESSAGE_JUSTIFICATION_INTROUVABLE = "Justification introuvable";

export const MESSAGE_ACCES_REFUSE = "Accès refusé";

export const MESSAGE_DOSSIER_INCOMPLET =
  "Toutes les compétences et réalisations doivent être validées avant de valider l'étape";

export const MESSAGE_AUTO_VALIDATION =
  "Vous ne pouvez pas valider votre propre étape : un autre encadrant doit le faire à votre place.";

export const MESSAGE_AUTO_EVALUATION_VALIDER =
  "Vous ne pouvez pas valider votre propre travail : un autre encadrant doit le faire à votre place.";

export const MESSAGE_AUTO_EVALUATION_ANNULER =
  "Vous ne pouvez pas annuler la validation de votre propre travail";

export const MESSAGE_RETOUR_EN_ARRIERE_REFUSE =
  "L'étape est déjà validée, on ne peut plus revenir en arrière";

export const MESSAGE_REVALIDATION_REFUSEE =
  "Cette étape est déjà validée pour ce chef";

export const STATUTS_EN_ATTENTE: StatutJustification[] = [
  "SOUMISE",
  "DEMANDE_PRECISION",
];

export const STATUTS_VALIDES: StatutJustification[] = [
  "AUTO_VALIDEE",
  "VALIDEE",
];

export function estJustificationValidee(statut: StatutJustification): boolean {
  return STATUTS_VALIDES.includes(statut);
}

export function aCommenceAValider(
  objectifs: { justifications: { statut: StatutJustification }[] }[],
): boolean {
  return objectifs.some(({ justifications }) =>
    justifications.some(({ statut }) => estJustificationValidee(statut)),
  );
}

export const LIBELLE_TYPE_OBJECTIF: Record<TypeObjectif, string> = {
  COMPETENCE: "compétence",
  REALISATION: "réalisation",
};

export const TITRE_VALIDATION: Record<TypeObjectif, string> = {
  COMPETENCE: "Compétence validée",
  REALISATION: "Réalisation validée",
};

function estAutoValidee(type: TypeObjectif, niveau: number): boolean {
  return type === "COMPETENCE" && !competenceSoumiseAEvaluation(niveau);
}

export function statutValidant(
  type: TypeObjectif,
  niveau: number,
): StatutJustification {
  return estAutoValidee(type, niveau) ? "AUTO_VALIDEE" : "VALIDEE";
}

export function justificationALaSoumission(
  type: TypeObjectif,
  niveau: number,
  maintenant: Date,
): {
  statut: StatutJustification;
  valideeAt: Date | null;
  soumiseAt: Date | null;
} {
  return estAutoValidee(type, niveau)
    ? { statut: "AUTO_VALIDEE", valideeAt: maintenant, soumiseAt: null }
    : { statut: "SOUMISE", valideeAt: null, soumiseAt: maintenant };
}

const PREFIXE_ID_TEMPORAIRE = "temp-";

export function creerIdTemporaire(horodatage: number): string {
  return `${PREFIXE_ID_TEMPORAIRE}${horodatage}`;
}

export function estIdTemporaire(id: string): boolean {
  return id.startsWith(PREFIXE_ID_TEMPORAIRE);
}

export function estJustificationValidante(
  justification: { statut: StatutJustification; type: TypeObjectif },
  niveau: number,
): boolean {
  return justification.statut === statutValidant(justification.type, niveau);
}

export type EtatDossier = { estComplet: boolean; estValidee: boolean };

export function estAValider({ estComplet, estValidee }: EtatDossier): boolean {
  return estComplet && !estValidee;
}

export function refusDeValidation(input: {
  type: TypeEtapeAObtenir;
  aLeDroit: boolean;
  peutTraiterCeChef: boolean;
  etat: EtatDossier;
}): string | null {
  const { type, aLeDroit, peutTraiterCeChef, etat } = input;

  if (!aLeDroit) {
    return messageRefusValidation(type);
  }

  if (!peutTraiterCeChef) {
    return MESSAGE_AUTO_VALIDATION;
  }

  if (estAValider(etat)) {
    return null;
  }

  return etat.estValidee
    ? MESSAGE_REVALIDATION_REFUSEE
    : MESSAGE_DOSSIER_INCOMPLET;
}

export function refusDeEvaluation(input: {
  type: TypeEtape;
  aLeDroit: boolean;
  peutTraiterCeChef: boolean;
}): string | null {
  const { type, aLeDroit, peutTraiterCeChef } = input;

  if (!aLeDroit) {
    return messageRefusEvaluation(type);
  }

  return peutTraiterCeChef ? null : MESSAGE_AUTO_EVALUATION_VALIDER;
}

export function peutEcrireDansLeFil(input: {
  estProprietaire: boolean;
  aLeDroit: boolean;
}): boolean {
  return input.estProprietaire || input.aLeDroit;
}

export function buildJustificationAvecDroits<T extends { chefId: string }>(
  justification: T,
  contexte: { acteur: Acteur; type: TypeEtape; aLeDroit: boolean },
): T & DroitsSurLeFil {
  const { acteur, type, aLeDroit } = contexte;
  const refus = refusDeEvaluation({
    type,
    aLeDroit,
    peutTraiterCeChef: peutTraiterDossierDe(
      acteur.role,
      acteur.id,
      justification.chefId,
    ),
  });

  return {
    ...justification,
    peutEcrire: peutEcrireDansLeFil({
      estProprietaire: justification.chefId === acteur.id,
      aLeDroit,
    }),
    peutValider: refus === null,
    refusEvaluation: refus ?? "",
  };
}

type ObjectifValide = { chefId: string; type: TypeObjectif };

type TotalObjectifs = { competences: number; realisations: number };

export function chefsAyantToutValide(
  validations: ObjectifValide[],
  total: TotalObjectifs,
): string[] {
  const parChef = new Map<string, TotalObjectifs>();

  for (const { chefId, type } of validations) {
    const compte = parChef.get(chefId) ?? { competences: 0, realisations: 0 };

    if (type === "COMPETENCE") {
      compte.competences += 1;
    } else {
      compte.realisations += 1;
    }

    parChef.set(chefId, compte);
  }

  return [...parChef.entries()]
    .filter(
      ([, compte]) =>
        compte.competences === total.competences &&
        compte.realisations === total.realisations,
    )
    .map(([chefId]) => chefId);
}

export function compterParType(
  totaux: { type: TypeObjectif; _count: { id: number } }[],
  type: TypeObjectif,
): number {
  return totaux.find((total) => total.type === type)?._count.id ?? 0;
}

export type SuiviReferent = "nouveau" | "reponse-du-chef" | "attente-du-chef";

type JustificationASuivre = {
  statut: StatutJustification;
  chefId: string;
  messages: { auteurId: string }[];
};

export function suiviReferent(
  justification: JustificationASuivre,
): SuiviReferent {
  if (justification.statut === "DEMANDE_PRECISION") {
    return "attente-du-chef";
  }

  const aDejaEchangeAvecUnReferent = justification.messages.some(
    (message) => message.auteurId !== justification.chefId,
  );

  return aDejaEchangeAvecUnReferent ? "reponse-du-chef" : "nouveau";
}
