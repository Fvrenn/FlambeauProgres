"use server";

import { z } from "zod";

import { ouvrirSession } from "@/lib/auth-server";
import { revaliderApres } from "@/lib/revalidation";
import { NotificationService } from "@/services/notification.service";

const idSchema = z.string().min(1);

export async function markNotificationAsRead(notificationId: string) {
  const user = await ouvrirSession();

  if (!user) {
    return { success: false, error: "Non autorisé" };
  }

  const parsed = idSchema.safeParse(notificationId);

  if (!parsed.success) {
    return { success: false, error: "Données invalides" };
  }

  try {
    await NotificationService.markAsRead(parsed.data, user.id);
    revaliderApres("notification-lue");

    return { success: true };
  } catch (error) {
    console.error("Erreur lors de la mise à jour de la notification:", error);

    return { success: false, error: "Erreur serveur" };
  }
}

export async function markAllNotificationsAsRead() {
  const user = await ouvrirSession();

  if (!user) {
    return { success: false, error: "Non autorisé" };
  }

  try {
    await NotificationService.markAllAsRead(user.id);
    revaliderApres("notification-lue");

    return { success: true };
  } catch (error) {
    console.error(
      "Erreur lors du marquage de toutes les notifications comme lues:",
      error,
    );

    return { success: false, error: "Erreur serveur" };
  }
}

export async function markNotificationsAsReadForJustification(
  justificationId: string,
) {
  const user = await ouvrirSession();

  if (!user) {
    return { success: false, error: "Non autorisé" };
  }

  const parsed = idSchema.safeParse(justificationId);

  if (!parsed.success) {
    return { success: false, error: "Données invalides" };
  }

  try {
    await NotificationService.markAsReadForJustification(user.id, parsed.data);
    revaliderApres("notification-lue");

    return { success: true };
  } catch (error) {
    console.error(
      "Erreur lors du marquage des notifications pour la justification:",
      error,
    );

    return { success: false, error: "Erreur serveur" };
  }
}
