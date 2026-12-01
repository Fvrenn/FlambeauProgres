import "server-only";

import type { NotificationAffichee } from "@/types";
import type { Prisma } from "@prisma/client";

import { destinationDe } from "@/lib/destination-notification";
import { mentionTraitement } from "@/lib/mention-traitement";
import { prisma } from "@/lib/prisma";

const DUREE_AFFICHAGE_NOTIFICATION_LUE_MS = 3 * 24 * 60 * 60 * 1000;

export const NOTIFICATION_SOURCE_SELECT = {
  id: true,
  type: true,
  titre: true,
  message: true,
  lue: true,
  createdAt: true,
  etapeId: true,
  chefConcerneId: true,
  justification: {
    select: {
      id: true,
      chefId: true,
      etapeId: true,
      valideeAt: true,
      etape: { select: { type: true } },
      valideePar: { select: { name: true } },
      messages: {
        select: {
          auteurId: true,
          createdAt: true,
          auteur: { select: { name: true } },
        },
      },
    },
  },
  chefConcerne: {
    select: {
      statutsEtapes: {
        where: { statut: "VALIDE" },
        select: { etapeId: true, valideePar: { select: { name: true } } },
      },
    },
  },
} as const satisfies Prisma.NotificationSelect;

type NotificationSource = Prisma.NotificationGetPayload<{
  select: typeof NOTIFICATION_SOURCE_SELECT;
}>;

export class NotificationService {
  static async getForUser(userId: string): Promise<NotificationAffichee[]> {
    const notifications = await prisma.notification.findMany({
      where: {
        destinataireId: userId,
        OR: [
          { lue: false },
          {
            lueAt: {
              gte: new Date(Date.now() - DUREE_AFFICHAGE_NOTIFICATION_LUE_MS),
            },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: NOTIFICATION_SOURCE_SELECT,
    });

    return notifications.map(versNotificationAffichee);
  }

  static async getSignature(userId: string): Promise<string> {
    const [derniere, nonLues] = await Promise.all([
      prisma.notification.findFirst({
        where: { destinataireId: userId },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      }),
      prisma.notification.count({
        where: { destinataireId: userId, lue: false },
      }),
    ]);

    return `${derniere?.id ?? ""}:${nonLues}`;
  }

  static async markAsRead(notificationId: string, userId: string) {
    await prisma.notification.updateMany({
      where: { id: notificationId, destinataireId: userId },
      data: { lue: true, lueAt: new Date() },
    });
  }

  static async markAllAsRead(userId: string) {
    await prisma.notification.updateMany({
      where: { destinataireId: userId, lue: false },
      data: { lue: true, lueAt: new Date() },
    });
  }

  static async markAsReadForJustification(
    userId: string,
    justificationId: string,
  ) {
    await prisma.notification.updateMany({
      where: { justificationId, destinataireId: userId, lue: false },
      data: { lue: true, lueAt: new Date() },
    });
  }
}

function versNotificationAffichee(
  notification: NotificationSource,
): NotificationAffichee {
  const { id, type, titre, message, lue, createdAt } = notification;

  return {
    id,
    type,
    titre,
    message,
    lue,
    createdAt,
    destination: destinationDe(notification),
    mentionTraitement: mentionTraitement(notification),
  };
}
