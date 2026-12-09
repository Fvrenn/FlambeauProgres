import type { Justification } from "@prisma/client";

import { StatutJustification, TypeObjectif } from "@prisma/client";

import { estIdTemporaire } from "@/lib/justification";
import { competenceSoumiseAEvaluation, estNiveauEtape3 } from "@/lib/roles";

type ObjectifSaisi = {
  type: TypeObjectif;
  texteRequis: boolean;
  justifications: Pick<Justification, "id" | "statut">[];
};

export type EtatSaisieJustification = {
  estCompetence: boolean;
  competenceAEvaluer: boolean;
  destinataire: string;
  texteObligatoire: boolean;
  estModification: boolean;
  peutAnnulerCompetence: boolean;
  aUnFil: boolean;
};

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
  const estCompetence = objectif.type === TypeObjectif.COMPETENCE;
  const competenceAEvaluer =
    estCompetence && competenceSoumiseAEvaluation(niveauEtape);

  return {
    estCompetence,
    competenceAEvaluer,
    destinataire: destinataireDe(niveauEtape),
    texteObligatoire: objectif.texteRequis || competenceAEvaluer,
    estModification: objectif.justifications.length > 0,
    peutAnnulerCompetence:
      estCompetence &&
      !etapeValidee &&
      statut === StatutJustification.AUTO_VALIDEE,
    aUnFil:
      (!estCompetence || competenceAEvaluer) &&
      statut !== null &&
      statut !== StatutJustification.BROUILLON,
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

export function peutSoumettre(
  etat: EtatSaisieJustification,
  saisie: { contenu: string; aUnFichier: boolean },
): boolean {
  const texteManquant = etat.texteObligatoire && !saisie.contenu.trim();

  return !texteManquant && (etat.estCompetence || saisie.aUnFichier);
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
