import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

const DUREE_AFFICHAGE_NOTIFICATION_LUE_MS = 3 * 24 * 60 * 60 * 1000;

export const NOTIFICATION_AFFICHEE_SELECT = {
  id: true,
  type: true,
  titre: true,
  message: true,
  lue: true,
  createdAt: true,
  justificationId: true,
} as const satisfies Prisma.NotificationSelect;

export class NotificationService {
  static getForUser(userId: string) {
    return prisma.notification.findMany({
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
      select: NOTIFICATION_AFFICHEE_SELECT,
    });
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
