import "server-only";

import type { Evenement, EnvoyerEmail } from "@/types";

import { estEmailProvisoire } from "@/lib/email-provisoire";
import { identifiantDe, redigerAvis } from "@/lib/prevenir";
import { prisma } from "@/lib/prisma";
import {
  getCoordinateursNationaux,
  getEvaluateursEtape,
  type Destinataire,
} from "@/services/destinataires.service";
import { envoyerParSmtp } from "@/services/email.service";

export async function prevenir(
  evenement: Evenement,
  envoyer: EnvoyerEmail = envoyerParSmtp,
): Promise<void> {
  await sansEchouer(contexteDe(evenement), () => notifier(evenement, envoyer));
}

export async function prevenirSi(
  condition: () => Promise<boolean>,
  evenement: Evenement,
  envoyer: EnvoyerEmail = envoyerParSmtp,
): Promise<void> {
  await sansEchouer(contexteDe(evenement), async () => {
    if (await condition()) {
      await notifier(evenement, envoyer);
    }
  });
}

export function marquerTraiteePourEvaluateurs(
  justificationId: string,
  chefId: string,
): Promise<void> {
  return sansEchouer(`traitée, justification ${justificationId}`, async () => {
    await prisma.notification.updateMany({
      where: { justificationId, destinataireId: { not: chefId }, lue: false },
      data: { lue: true, lueAt: new Date() },
    });
  });
}

export function supprimerPourEvaluateurs(
  justificationId: string,
  chefId: string,
): Promise<void> {
  return sansEchouer(`retirée, justification ${justificationId}`, async () => {
    await prisma.notification.deleteMany({
      where: { justificationId, destinataireId: { not: chefId } },
    });
  });
}

function contexteDe(evenement: Evenement): string {
  return `${evenement.nom}, ${identifiantDe(evenement)}`;
}

async function notifier(
  evenement: Evenement,
  envoyer: EnvoyerEmail,
): Promise<void> {
  const destinataires = await getDestinataires(evenement);

  if (destinataires.length === 0) {
    console.warn(`Aucun destinataire à prévenir (${contexteDe(evenement)})`);

    return;
  }

  const avis = redigerAvis(evenement);

  await prisma.notification.createMany({
    data: destinataires.map(({ id }) => ({
      destinataireId: id,
      ...avis.notification,
    })),
  });

  for (const { id, email } of destinatairesJoignables(destinataires)) {
    await sansEchouer(`email à ${id}, ${contexteDe(evenement)}`, async () =>
      envoyer({ to: email, ...avis.email }),
    );
  }
}

function destinatairesJoignables(
  destinataires: Destinataire[],
): Destinataire[] {
  return destinataires.filter(({ email }) => !estEmailProvisoire(email));
}

function getDestinataires(evenement: Evenement): Promise<Destinataire[]> {
  switch (evenement.nom) {
    case "JUSTIFICATION_SOUMISE":
      return getEvaluateursEtape(evenement.etape);
    case "DOSSIER_A_VALIDER":
      return getCoordinateursNationaux();
    case "MESSAGE_DU_CHEF":
      return getEvaluateursEtape({
        id: evenement.justification.etapeId,
        type: evenement.justification.etape.type,
      });
    case "MESSAGE_D_EVALUATEUR":
    case "OBJECTIF_VALIDE":
      return Promise.resolve([
        {
          id: evenement.justification.chefId,
          email: evenement.justification.chef.email,
        },
      ]);
    case "ETAPE_VALIDEE":
      return Promise.resolve([evenement.chef]);
  }
}

async function sansEchouer(
  contexte: string,
  operation: () => Promise<void>,
): Promise<void> {
  try {
    await operation();
  } catch (error) {
    console.error(`Notification impossible (${contexte}) :`, error);
  }
}
