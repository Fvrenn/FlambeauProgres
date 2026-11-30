import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etape: { findUnique: vi.fn() },
    etapeReferent: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
    notification: { createMany: vi.fn() },
  },
}));

vi.mock("@/services/email.service", () => ({
  EmailService: { sendNewRealisation: vi.fn() },
}));

import { prisma } from "@/lib/prisma";
import { EmailService } from "@/services/email.service";
import { NotificationService } from "@/services/notification.service";

const db = vi.mocked(prisma, true);
const email = vi.mocked(EmailService, true);

const justificationSoumise = {
  etapeId: "e1",
  justificationId: "j1",
  chefName: "Chef",
  objectif: { code: "G8", description: "Description", type: "REALISATION" },
} as const;

function etapeEnBase(niveau: number) {
  db.etape.findUnique.mockResolvedValue({
    id: "e1",
    name: "Étape",
    niveau,
  } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  db.notification.createMany.mockResolvedValue({ count: 1 } as never);
  db.etapeReferent.findMany.mockResolvedValue([] as never);
  db.user.findMany.mockResolvedValue([] as never);
});

describe("destinataires d'une justification soumise (ADR-0001, lignes 18 à 20)", () => {
  it("ADR-0001 ligne 18 : ne prévient pas un admin sans assignation sur une Étape 2 : ni cloche, ni email", async () => {
    etapeEnBase(2);

    await NotificationService.notifyReferentsOfNewJustification(
      justificationSoumise,
    );

    expect(db.user.findMany).not.toHaveBeenCalled();
    expect(db.notification.createMany).not.toHaveBeenCalled();
    expect(email.sendNewRealisation).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 19 : prévient un admin qui a une assignation réelle sur cette Étape 2, comme un référent", async () => {
    etapeEnBase(2);
    db.etapeReferent.findMany.mockResolvedValue([
      { referent: { id: "admin1", name: "Admin", email: "admin@x.fr" } },
    ] as never);

    await NotificationService.notifyReferentsOfNewJustification(
      justificationSoumise,
    );

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          destinataireId: "admin1",
          type: "NOUVELLE_JUSTIFICATION",
        }),
      ],
    });
    expect(email.sendNewRealisation).toHaveBeenCalledWith(
      expect.objectContaining({ to: "admin@x.fr" }),
    );
  });

  it("ADR-0001 ligne 20 : prévient la Commission sans assignation sur une Étape 3 : cloche et email", async () => {
    etapeEnBase(3);
    db.user.findMany.mockResolvedValue([
      { id: "cf1", name: "Commission", email: "cf@x.fr" },
    ] as never);

    await NotificationService.notifyReferentsOfNewJustification({
      ...justificationSoumise,
      etapeId: "e3",
    });

    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { role: "COMMISSION_FORMATION" },
      select: { id: true, name: true, email: true },
    });
    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ destinataireId: "cf1" })],
    });
    expect(email.sendNewRealisation).toHaveBeenCalledWith(
      expect.objectContaining({ to: "cf@x.fr" }),
    );
  });

  it("ne prévient pas deux fois un membre de la Commission déjà assigné à l'Étape 3", async () => {
    etapeEnBase(3);
    const membre = { id: "cf1", name: "Commission", email: "cf@x.fr" };

    db.etapeReferent.findMany.mockResolvedValue([
      { referent: membre },
    ] as never);
    db.user.findMany.mockResolvedValue([membre] as never);

    await NotificationService.notifyReferentsOfNewJustification(
      justificationSoumise,
    );

    expect(db.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ destinataireId: "cf1" })],
    });
    expect(email.sendNewRealisation).toHaveBeenCalledTimes(1);
  });
});
