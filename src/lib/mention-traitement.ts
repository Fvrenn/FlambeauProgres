import type { TypeNotification } from "@prisma/client";

type MessageDuFil = {
  auteurId: string;
  createdAt: Date;
  auteur: { name: string };
};

type NotificationPourMention = {
  type: TypeNotification;
  createdAt: Date;
  etapeId: string | null;
  justification: {
    chefId: string;
    valideeAt: Date | null;
    valideePar: { name: string } | null;
    messages: MessageDuFil[];
  } | null;
  chefConcerne: {
    statutsEtapes: { etapeId: string; valideePar: { name: string } | null }[];
  } | null;
};

export function mentionTraitement(
  notification: NotificationPourMention,
): string {
  switch (notification.type) {
    case "NOUVELLE_JUSTIFICATION":
    case "NOUVEAU_COMMENTAIRE":
      return mentionDeJustification(notification);
    case "DOSSIER_A_VALIDER":
      return mentionDeDossier(notification);
    default:
      return "";
  }
}

function mentionDeJustification({
  createdAt,
  justification,
}: NotificationPourMention): string {
  if (!justification) {
    return "";
  }

  const premiereReponse = premierMessageDEvaluateurDepuis(
    justification,
    createdAt,
  );

  if (premiereReponse) {
    return `Traité par ${premiereReponse.auteur.name}`;
  }

  const estValideeDepuis =
    justification.valideeAt !== null &&
    justification.valideeAt.getTime() >= createdAt.getTime();

  return estValideeDepuis && justification.valideePar
    ? `Traité par ${justification.valideePar.name}`
    : "";
}

function premierMessageDEvaluateurDepuis(
  justification: { chefId: string; messages: MessageDuFil[] },
  depuis: Date,
): MessageDuFil | undefined {
  const reponses = justification.messages.filter(
    (message) =>
      message.auteurId !== justification.chefId &&
      message.createdAt.getTime() >= depuis.getTime(),
  );

  return reponses.sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  )[0];
}

function mentionDeDossier({
  etapeId,
  chefConcerne,
}: NotificationPourMention): string {
  const statut = chefConcerne?.statutsEtapes.find(
    (candidat) => candidat.etapeId === etapeId,
  );

  return statut?.valideePar ? `Validé par ${statut.valideePar.name}` : "";
}
