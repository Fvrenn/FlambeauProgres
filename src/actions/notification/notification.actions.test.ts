import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/notification.service", () => ({
  NotificationService: {
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    markAsReadForJustification: vi.fn(),
  },
}));

import { verifierRevalidation } from "../../../test/ecrans-revalides";

import {
  markAllNotificationsAsRead,
  markNotificationAsRead,
  markNotificationsAsReadForJustification,
} from "./notification.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { NotificationService } from "@/services/notification.service";

const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };
const PANNE = { success: false, error: "Erreur serveur" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(ouvrirSession).mockResolvedValue({
    id: "u1",
    name: "Alex",
    role: "REFERENT",
  } as never);
});

describe.each([
  {
    nom: "markNotificationAsRead",
    action: markNotificationAsRead,
    service: () => NotificationService.markAsRead,
    attendu: ["n1", "u1"],
  },
  {
    nom: "markNotificationsAsReadForJustification",
    action: markNotificationsAsReadForJustification,
    service: () => NotificationService.markAsReadForJustification,
    attendu: ["u1", "n1"],
  },
])("$nom", ({ action, service, attendu }) => {
  it("refuse quand la session manque, sans rien écrire", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await action("n1")).toEqual(REFUS_DE_ROLE);
    expect(service()).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuse un identifiant vide", async () => {
    expect(await action("")).toEqual(REFUS_DE_DONNEES);
    expect(service()).not.toHaveBeenCalled();
  });

  it("ne touche que les notifications de la session, puis revalide", async () => {
    vi.mocked(service()).mockResolvedValue(undefined as never);

    expect(await action("n1")).toEqual({ success: true });
    expect(service()).toHaveBeenCalledWith(...attendu);
    verifierRevalidation("notification-lue");
  });

  it("répond par une erreur serveur quand le service lève, sans revalider", async () => {
    vi.mocked(service()).mockRejectedValue(new Error("panne de base"));

    expect(await action("n1")).toEqual(PANNE);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("markAllNotificationsAsRead", () => {
  it("refuse quand la session manque, sans rien écrire", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await markAllNotificationsAsRead()).toEqual(REFUS_DE_ROLE);
    expect(NotificationService.markAllAsRead).not.toHaveBeenCalled();
  });

  it("ne touche que les notifications de la session, puis revalide", async () => {
    vi.mocked(NotificationService.markAllAsRead).mockResolvedValue(
      undefined as never,
    );

    expect(await markAllNotificationsAsRead()).toEqual({ success: true });
    expect(NotificationService.markAllAsRead).toHaveBeenCalledWith("u1");
    verifierRevalidation("notification-lue");
  });

  it("répond par une erreur serveur quand le service lève, sans revalider", async () => {
    vi.mocked(NotificationService.markAllAsRead).mockRejectedValue(
      new Error("panne de base"),
    );

    expect(await markAllNotificationsAsRead()).toEqual(PANNE);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
