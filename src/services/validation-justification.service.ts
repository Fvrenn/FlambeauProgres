import "server-only";

import type { Acteur, ServiceResult } from "@/types";
import type { ThreadMessage } from "@/services/discussion.service";

import {
  estEtape3,
  messageRefusEvaluation,
  peutTraiterDossierDe,
} from "@/lib/roles";
import {
  LIBELLE_TYPE_OBJECTIF,
  MESSAGE_AUTO_EVALUATION_ANNULER,
  MESSAGE_JUSTIFICATION_INTROUVABLE,
  MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
  TITRE_VALIDATION,
  estAValider,
  refusDeEvaluation,
} from "@/lib/justification";
import { refusDeStatutDeDepart } from "@/lib/statut-de-depart";
import {
  DiscussionService,
  estEvaluateur,
  getJustificationANotifier,
  type JustificationANotifier,
} from "@/services/discussion.service";
import { estValideePourChef, getEtatDossier } from "@/services/dossier.service";
import {
  marquerTraiteePourEvaluateurs,
  prevenir,
  prevenirSi,
} from "@/services/prevenir.service";

const STATUT_APRES_ANNULATION = {
  statut: "SOUMISE",
  valideeAt: null,
  valideeParId: null,
} as const;

export async function validerJustification(input: {
  acteur: Acteur;
  valideurName: string;
  justificationId: string;
}): Promise<ServiceResult<ThreadMessage>> {
  const { acteur, valideurName, justificationId } = input;
  const justification = await getJustificationANotifier(justificationId);

  if (!justification) {
    return { success: false, error: MESSAGE_JUSTIFICATION_INTROUVABLE };
  }

  const refus = await refusDeValidationDeJustification(acteur, justification);

  if (refus) {
    return { success: false, error: refus };
  }

  const resultat = await ecrireValidation(acteur, justification);

  if (!resultat.success) return resultat;

  await marquerTraiteePourEvaluateurs(justificationId, justification.chefId);
  await prevenir({ nom: "OBJECTIF_VALIDE", justification, valideurName });
  await prevenirSiDossierAValider(justification);

  return resultat;
}

export async function annulerValidation(input: {
  acteur: Acteur;
  justificationId: string;
}): Promise<ServiceResult<ThreadMessage>> {
  const { acteur, justificationId } = input;
  const justification = await getJustificationANotifier(justificationId);

  if (!justification) {
    return { success: false, error: MESSAGE_JUSTIFICATION_INTROUVABLE };
  }

  const refus = await refusDAnnulationDeValidation(acteur, justification);

  if (refus) {
    return { success: false, error: refus };
  }

  return DiscussionService.ajouterMessageEtChangerStatut({
    statutLu: justification.statut,
    message: {
      justificationId,
      auteurId: acteur.id,
      contenu: "↺ Validation annulée",
      type: "SYSTEM",
    },
    miseAJour: STATUT_APRES_ANNULATION,
  });
}

function ecrireValidation(
  acteur: Acteur,
  justification: JustificationANotifier,
): Promise<ServiceResult<ThreadMessage>> {
  return DiscussionService.ajouterMessageEtChangerStatut({
    statutLu: justification.statut,
    message: {
      justificationId: justification.id,
      auteurId: acteur.id,
      contenu: `✓ ${TITRE_VALIDATION[justification.objectif.type]}`,
      type: "SYSTEM",
    },
    miseAJour: {
      statut: "VALIDEE",
      valideeAt: new Date(),
      valideeParId: acteur.id,
    },
  });
}

async function refusDeValidationDeJustification(
  acteur: Acteur,
  justification: JustificationANotifier,
): Promise<string | null> {
  const refus = refusDeEvaluation({
    type: justification.etape.type,
    aLeDroit: await estEvaluateur(acteur, justification),
    peutTraiterCeChef: peutTraiterDossierDe(
      acteur.role,
      acteur.id,
      justification.chefId,
    ),
  });

  if (refus) {
    return refus;
  }

  return refusDeStatutDeDepart(
    justification.statut,
    justification.objectif.type,
  );
}

async function refusDAnnulationDeValidation(
  acteur: Acteur,
  justification: JustificationANotifier,
): Promise<string | null> {
  if (!(await estEvaluateur(acteur, justification))) {
    return messageRefusEvaluation(justification.etape.type);
  }

  if (!peutTraiterDossierDe(acteur.role, acteur.id, justification.chefId)) {
    return MESSAGE_AUTO_EVALUATION_ANNULER;
  }

  if (justification.statut !== "VALIDEE") {
    return `Cette ${LIBELLE_TYPE_OBJECTIF[justification.objectif.type]} n'est pas validée`;
  }

  return (await estValideePourChef(justification.chefId, justification.etapeId))
    ? MESSAGE_RETOUR_EN_ARRIERE_REFUSE
    : null;
}

async function prevenirSiDossierAValider(
  justification: JustificationANotifier,
): Promise<void> {
  if (!estEtape3(justification.etape.type)) {
    return;
  }

  const { chefId, etapeId, etape } = justification;

  await prevenirSi(
    async () =>
      estAValider(
        await getEtatDossier(chefId, { id: etapeId, niveau: etape.niveau }),
      ),
    {
      nom: "DOSSIER_A_VALIDER",
      chefId,
      chefName: justification.chef.name,
      etape: { id: etapeId, name: etape.name },
    },
  );
}
