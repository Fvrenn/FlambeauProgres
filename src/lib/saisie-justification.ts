import type { Justification, Objectif } from "@prisma/client";

import { type StatutJustification, TypeObjectif } from "@prisma/client";

import { retraitPossible } from "@/lib/statut-de-depart";
import { estIdTemporaire } from "@/lib/justification";
import { competenceSoumiseAEvaluation, estNiveauEtape3 } from "@/lib/roles";

type ObjectifSaisi = Pick<
  Objectif,
  "type" | "texteRequis" | "fichiersRequis"
> & {
  justifications: Pick<Justification, "id" | "statut">[];
};

export const MESSAGE_TEXTE_OBLIGATOIRE =
  "La description est obligatoire pour cet objectif";
export const MESSAGE_COMPETENCE_A_DECRIRE =
  "Décris ta compétence avant de la soumettre";
export const MESSAGE_SOUMISSION_VIDE = "Ajoute une description ou un fichier";
export const MESSAGE_PREUVE_OBLIGATOIRE =
  "Ajoute un fichier de preuve pour ta réalisation";

export function reglesSoumission(
  objectif: Omit<ObjectifSaisi, "justifications">,
  niveau: number,
) {
  const estCompetence = objectif.type === TypeObjectif.COMPETENCE;
  const competenceAEvaluer =
    estCompetence && competenceSoumiseAEvaluation(niveau);

  return {
    estCompetence,
    competenceAEvaluer,
    texteObligatoire: objectif.texteRequis || competenceAEvaluer,
    texteRequis: objectif.texteRequis,
    fichierObligatoire: !estCompetence && objectif.fichiersRequis,
  };
}

type ReglesSoumission = ReturnType<typeof reglesSoumission>;
export type EtatSaisieJustification = ReglesSoumission & {
  destinataire: string;
  estModification: boolean;
  peutAnnulerCompetence: boolean;
  aUnFil: boolean;
};

export function filDisponible(statut: StatutJustification | null) {
  return statut !== null && statut !== "BROUILLON" && statut !== "AUTO_VALIDEE";
}

export function etatSaisieJustification({
  objectif,
  niveauEtape,
  etapeValidee,
}: {
  objectif: ObjectifSaisi;
  niveauEtape: number;
  etapeValidee: boolean;
}): EtatSaisieJustification {
  const statut = statutEnregistre(objectif.justifications[0]);
  const regles = reglesSoumission(objectif, niveauEtape);
  const { estCompetence, competenceAEvaluer } = regles;

  return {
    ...regles,
    destinataire: destinataireDe(niveauEtape),
    estModification: objectif.justifications.length > 0,
    peutAnnulerCompetence:
      estCompetence &&
      retraitPossible(statut, etapeValidee) === "auto-validation",
    aUnFil: (!estCompetence || competenceAEvaluer) && filDisponible(statut),
  };
}

function statutEnregistre(
  justification: ObjectifSaisi["justifications"][number] | undefined,
): StatutJustification | null {
  return justification && !estIdTemporaire(justification.id)
    ? justification.statut
    : null;
}

function destinataireDe(niveauEtape: number): string {
  return estNiveauEtape3(niveauEtape) ? "à la commission" : "au référent";
}

type Saisie = { contenu: string; aUnFichier: boolean };

export function refusSoumission(
  regles: ReglesSoumission,
  saisie: Saisie,
): string | null {
  const vide = !saisie.contenu.trim();

  if (regles.texteObligatoire && vide) {
    return regles.texteRequis
      ? MESSAGE_TEXTE_OBLIGATOIRE
      : MESSAGE_COMPETENCE_A_DECRIRE;
  }
  if (!saisie.aUnFichier && !regles.estCompetence) {
    if (regles.fichierObligatoire) return MESSAGE_PREUVE_OBLIGATOIRE;
    if (vide) return MESSAGE_SOUMISSION_VIDE;
  }

  return null;
}

export function peutSoumettre(etat: EtatSaisieJustification, saisie: Saisie) {
  return refusSoumission(etat, saisie) === null;
}

export function libelleSoumission(etat: EtatSaisieJustification): string {
  if (etat.competenceAEvaluer) {
    return "Soumettre à la commission";
  }

  if (etat.estCompetence) {
    return etat.estModification ? "Mettre à jour" : "Valider la compétence";
  }

  return `${etat.estModification ? "Resoumettre" : "Soumettre"} ${etat.destinataire}`;
}
