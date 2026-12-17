import type { TypeEtape, TypeNotification } from "@prisma/client";
import type { DestinationNotification } from "@/types";

import { lienAccueil } from "@/lib/espaces-suivi";
import { cheminDossierAValider, cheminEvaluateurThread } from "@/lib/links";

type NotificationPourDestination = {
  type: TypeNotification;
  etapeId: string | null;
  chefConcerneId: string | null;
  justification: {
    id: string;
    etapeId: string;
    etape: { type: TypeEtape };
  } | null;
};

type SousOnglet = Extract<
  DestinationNotification,
  { type: "etape" }
>["sousOnglet"];

const ACCUEIL_DU_CHEF: DestinationNotification = { type: "page", href: "/" };

export function destinationDe(
  notification: NotificationPourDestination,
): DestinationNotification {
  switch (notification.type) {
    case "NOUVELLE_JUSTIFICATION":
    case "NOUVEAU_COMMENTAIRE":
      return destinationDuFilDEvaluateur(notification);
    case "DOSSIER_A_VALIDER":
      return destinationDuDossier(notification);
    case "ETAPE_COMPLETE":
      return destinationDeLEtapeValidee(notification);
    case "DEMANDE_PRECISION":
    case "REPONSE_PRECISION":
      return destinationDeLEtapeDeLaJustification(notification, "realisations");
    case "JUSTIFICATION_VALIDEE":
    case "JUSTIFICATION_REFUSEE":
    case "JUSTIFICATION_URGENTE":
      return destinationDeLEtapeDeLaJustification(notification, null);
  }
}

function destinationDuFilDEvaluateur({
  justification,
}: NotificationPourDestination): DestinationNotification {
  if (!justification) {
    return ACCUEIL_DU_CHEF;
  }

  const etape = { id: justification.etapeId, type: justification.etape.type };

  return page(cheminEvaluateurThread(etape, justification.id));
}

function destinationDuDossier({
  etapeId,
  chefConcerneId,
}: NotificationPourDestination): DestinationNotification {
  return page(
    etapeId && chefConcerneId
      ? cheminDossierAValider(chefConcerneId, etapeId)
      : lienAccueil("coordination"),
  );
}

function destinationDeLEtapeValidee({
  etapeId,
}: NotificationPourDestination): DestinationNotification {
  return etapeId ? etapeDuChef(etapeId, null) : ACCUEIL_DU_CHEF;
}

function destinationDeLEtapeDeLaJustification(
  { justification }: NotificationPourDestination,
  sousOnglet: SousOnglet,
): DestinationNotification {
  return justification
    ? etapeDuChef(justification.etapeId, sousOnglet)
    : ACCUEIL_DU_CHEF;
}

function page(href: string): DestinationNotification {
  return { type: "page", href };
}

function etapeDuChef(
  etapeId: string,
  sousOnglet: SousOnglet,
): DestinationNotification {
  return { type: "etape", etapeId, sousOnglet };
}
