import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    notification: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  NOTIFICATION_AFFICHEE_SELECT,
  NotificationService,
} from "@/services/notification.service";

const db = vi.mocked(prisma, true);

const MAINTENANT = new Date("2026-12-01T12:00:00.000Z");
const TROIS_JOURS_MS = 3 * 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(MAINTENANT);
  db.notification.findMany.mockResolvedValue([] as never);
  db.notification.updateMany.mockResolvedValue({ count: 1 } as never);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("NotificationService.getForUser", () => {
  it("ne lit que les notifications de la personne : non lues, ou lues depuis moins de 3 jours", async () => {
    await NotificationService.getForUser("u1");

    expect(db.notification.findMany).toHaveBeenCalledWith({
      where: {
        destinataireId: "u1",
        OR: [
          { lue: false },
          { lueAt: { gte: new Date(MAINTENANT.getTime() - TROIS_JOURS_MS) } },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: NOTIFICATION_AFFICHEE_SELECT,
    });
  });

  it("n'envoie au navigateur que ce que le panneau lit : ni destinataire, ni date de lecture, ni justification liée", () => {
    expect(NOTIFICATION_AFFICHEE_SELECT).toEqual({
      id: true,
      type: true,
      titre: true,
      message: true,
      lue: true,
      createdAt: true,
      justificationId: true,
    });
  });
});

describe("NotificationService.getSignature", () => {
  it("compose la dernière notification et le nombre de non lues", async () => {
    db.notification.findFirst.mockResolvedValue({ id: "n9" } as never);
    db.notification.count.mockResolvedValue(3 as never);

    expect(await NotificationService.getSignature("u1")).toBe("n9:3");
    expect(db.notification.count).toHaveBeenCalledWith({
      where: { destinataireId: "u1", lue: false },
    });
  });

  it("donne une signature vide quand la personne n'a aucune notification", async () => {
    db.notification.findFirst.mockResolvedValue(null as never);
    db.notification.count.mockResolvedValue(0 as never);

    expect(await NotificationService.getSignature("u1")).toBe(":0");
  });
});

describe("marquage comme lue", () => {
  it("markAsRead ne touche que la notification de la personne qui la lit", async () => {
    await NotificationService.markAsRead("n1", "u1");

    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: { id: "n1", destinataireId: "u1" },
      data: { lue: true, lueAt: MAINTENANT },
    });
  });

  it("markAllAsRead ne touche que les non lues de la personne", async () => {
    await NotificationService.markAllAsRead("u1");

    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: { destinataireId: "u1", lue: false },
      data: { lue: true, lueAt: MAINTENANT },
    });
  });

  it("markAsReadForJustification ne touche que les non lues de la personne sur cette justification", async () => {
    await NotificationService.markAsReadForJustification("u1", "j1");

    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: { justificationId: "j1", destinataireId: "u1", lue: false },
      data: { lue: true, lueAt: MAINTENANT },
    });
  });
});
