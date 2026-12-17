import type { TypeEtape } from "@prisma/client";
import type { AvisRedige, Evenement } from "@/types";

import {
  dossierAValiderEmail,
  etapeValideeEmail,
  newMessageEmail,
  newRealisationEmail,
  texteEtapeValidee,
  validationEmail,
} from "@/lib/email-templates";
import { LIBELLE_TYPE_OBJECTIF, TITRE_VALIDATION } from "@/lib/justification";
import {
  chefThreadUrl,
  dossierAValiderUrl,
  etapeChefUrl,
  evaluateurThreadUrl,
} from "@/lib/links";
import { estEtape3 } from "@/lib/roles";

type EvenementNomme<Nom extends Evenement["nom"]> = Extract<
  Evenement,
  { nom: Nom }
>;

export function redigerAvis(evenement: Evenement): AvisRedige {
  switch (evenement.nom) {
    case "JUSTIFICATION_SOUMISE":
      return redigerJustificationSoumise(evenement);
    case "DOSSIER_A_VALIDER":
      return redigerDossierAValider(evenement);
    case "MESSAGE_DU_CHEF":
      return redigerMessageDuChef(evenement);
    case "MESSAGE_D_EVALUATEUR":
      return redigerMessageDEvaluateur(evenement);
    case "OBJECTIF_VALIDE":
      return redigerObjectifValide(evenement);
    case "ETAPE_VALIDEE":
      return redigerEtapeValidee(evenement);
  }
}

export function identifiantDe(evenement: Evenement): string {
  switch (evenement.nom) {
    case "JUSTIFICATION_SOUMISE":
      return `justification ${evenement.justificationId}`;
    case "DOSSIER_A_VALIDER":
      return `chef ${evenement.chefId}, étape ${evenement.etape.id}`;
    case "ETAPE_VALIDEE":
      return `chef ${evenement.chef.id}, étape ${evenement.etape.id}`;
    default:
      return `justification ${evenement.justification.id}`;
  }
}

function redigerJustificationSoumise(
  evenement: EvenementNomme<"JUSTIFICATION_SOUMISE">,
): AvisRedige {
  const { justificationId, chefName, objectif, etape } = evenement;
  const libelle = LIBELLE_TYPE_OBJECTIF[objectif.type];

  return {
    notification: {
      type: "NOUVELLE_JUSTIFICATION",
      titre: `Nouvelle ${libelle} à valider`,
      message: `${chefName} a soumis une nouvelle ${libelle} pour l'étape "${etape.name}".`,
      justificationId,
    },
    email: {
      contenu: newRealisationEmail({
        chefName,
        etapeName: etape.name,
        objectifCode: objectif.code,
        objectifDescription: objectif.description,
        libelle,
        reviewUrl: evaluateurThreadUrl(etape, justificationId),
      }),
      messageId: idMessageDuFil(justificationId),
    },
  };
}

function redigerDossierAValider(
  evenement: EvenementNomme<"DOSSIER_A_VALIDER">,
): AvisRedige {
  const { chefId, chefName, etape } = evenement;

  return {
    notification: {
      type: "DOSSIER_A_VALIDER",
      titre: "Dossier prêt à valider",
      message: `La commission Formation a évalué tout le dossier de ${chefName} pour l'étape "${etape.name}".`,
      etapeId: etape.id,
      chefConcerneId: chefId,
    },
    email: {
      contenu: dossierAValiderEmail({
        chefName,
        etapeName: etape.name,
        dossierUrl: dossierAValiderUrl(chefId, etape.id),
      }),
    },
  };
}

function redigerMessageDuChef(
  evenement: EvenementNomme<"MESSAGE_DU_CHEF">,
): AvisRedige {
  const { justification, message } = evenement;

  return {
    notification: {
      type: "NOUVEAU_COMMENTAIRE",
      titre: "Nouveau message du chef",
      message: `${message.auteur} a répondu pour "${justification.objectif.code}".`,
      justificationId: justification.id,
    },
    email: {
      contenu: newMessageEmail({
        authorName: message.auteur,
        etapeName: justification.etape.name,
        objectifCode: justification.objectif.code,
        messageText: message.texte,
        replyUrl: evaluateurThreadUrl(
          { id: justification.etapeId, type: justification.etape.type },
          justification.id,
        ),
      }),
      headers: enReponseAuFil(justification.id),
    },
  };
}

function redigerMessageDEvaluateur(
  evenement: EvenementNomme<"MESSAGE_D_EVALUATEUR">,
): AvisRedige {
  const { justification, message } = evenement;

  return {
    notification: {
      type: "DEMANDE_PRECISION",
      titre: "Demande de précisions",
      message: `Nouveau message de ${evaluateurDe(justification.etape.type)} au sujet de "${justification.objectif.code}".`,
      justificationId: justification.id,
    },
    email: {
      contenu: newMessageEmail({
        authorName: message.auteur,
        etapeName: justification.etape.name,
        objectifCode: justification.objectif.code,
        messageText: message.texte,
        replyUrl: chefThreadUrl(justification.id),
      }),
      headers: enReponseAuFil(justification.id),
    },
  };
}

function redigerObjectifValide(
  evenement: EvenementNomme<"OBJECTIF_VALIDE">,
): AvisRedige {
  const { justification, valideurName } = evenement;
  const { type, code, description } = justification.objectif;
  const libelle = LIBELLE_TYPE_OBJECTIF[type];

  return {
    notification: {
      type: "JUSTIFICATION_VALIDEE",
      titre: `${TITRE_VALIDATION[type]} !`,
      message: `Votre ${libelle} "${code}" a été validée par ${evaluateurDe(justification.etape.type)}.`,
      justificationId: justification.id,
    },
    email: {
      contenu: validationEmail({
        chefName: justification.chef.name,
        valideurName,
        etapeName: justification.etape.name,
        objectifCode: code,
        objectifDescription: description,
        libelle,
        viewUrl: chefThreadUrl(justification.id),
      }),
      headers: enReponseAuFil(justification.id),
    },
  };
}

function redigerEtapeValidee(
  evenement: EvenementNomme<"ETAPE_VALIDEE">,
): AvisRedige {
  const { etape } = evenement;

  return {
    notification: {
      type: "ETAPE_COMPLETE",
      titre: "Étape validée !",
      message: texteEtapeValidee({ etapeName: etape.name }),
      etapeId: etape.id,
    },
    email: {
      contenu: etapeValideeEmail({
        etapeName: etape.name,
        viewUrl: etapeChefUrl(etape.id),
      }),
    },
  };
}

function evaluateurDe(type: TypeEtape): string {
  return estEtape3(type) ? "la commission Formation" : "votre référent";
}

function idMessageDuFil(justificationId: string): string {
  return `<justification-${justificationId}@flambeau-progres.app>`;
}

function enReponseAuFil(justificationId: string): Record<string, string> {
  const idDuFil = idMessageDuFil(justificationId);

  return { "In-Reply-To": idDuFil, References: idDuFil };
}
