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
  NOTIFICATION_SOURCE_SELECT,
  NotificationService,
} from "@/services/notification.service";

const db = vi.mocked(prisma, true);

const MAINTENANT = new Date("2026-12-01T12:00:00.000Z");
const TROIS_JOURS_MS = 3 * 24 * 60 * 60 * 1000;

function ligneDeBase(type: string) {
  return {
    id: "n1",
    type,
    titre: "titre",
    message: "message",
    lue: false,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    etapeId: null,
    chefConcerneId: null,
    justification: null,
    chefConcerne: null,
  };
}

function ligneDEtapeValidee() {
  return { ...ligneDeBase("ETAPE_COMPLETE"), etapeId: "e2" };
}

function ligneDeJustificationSoumise(fil: {
  messages: {
    auteurId: string;
    createdAt: Date;
    auteur: { name: string };
  }[];
}) {
  return {
    ...ligneDeBase("NOUVELLE_JUSTIFICATION"),
    justification: {
      id: "j1",
      chefId: "chef",
      etapeId: "e2",
      valideeAt: null,
      etape: { type: "ETAPE2" },
      valideePar: null,
      messages: fil.messages,
    },
  };
}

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
      select: NOTIFICATION_SOURCE_SELECT,
    });
  });

  it("ADR-0006 ligne 23 : « Validé par » ne lit que les étapes validées du chef concerné (invariant posé dans la requête)", () => {
    expect(
      NOTIFICATION_SOURCE_SELECT.chefConcerne.select.statutsEtapes.where,
    ).toEqual({ statut: "VALIDE" });
  });

  it("n'envoie au navigateur que ce que le panneau lit : ni destinataire, ni date de lecture, ni justification, ni noms bruts", async () => {
    db.notification.findMany.mockResolvedValue([ligneDEtapeValidee()] as never);

    const [notification] = await NotificationService.getForUser("u1");

    expect(Object.keys(notification).sort()).toEqual([
      "createdAt",
      "destination",
      "id",
      "lue",
      "mentionTraitement",
      "message",
      "titre",
      "type",
    ]);
  });

  it("ADR-0006 ligne 25 : une étape validée mène à la fiche de cette étape", async () => {
    db.notification.findMany.mockResolvedValue([ligneDEtapeValidee()] as never);

    const [notification] = await NotificationService.getForUser("u1");

    expect(notification.destination).toEqual({
      type: "etape",
      etapeId: "e2",
      sousOnglet: null,
    });
    expect(notification.mentionTraitement).toBe("");
  });

  it("ADR-0006 ligne 19 : une justification soumise répondue après coup mène au fil, « Traité par » le premier évaluateur", async () => {
    db.notification.findMany.mockResolvedValue([
      ligneDeJustificationSoumise({
        messages: [
          {
            auteurId: "referent",
            createdAt: new Date("2026-12-01T10:30:00.000Z"),
            auteur: { name: "Marie" },
          },
        ],
      }),
    ] as never);

    const [notification] = await NotificationService.getForUser("u1");

    expect(notification.destination).toEqual({
      type: "page",
      href: "/referent/dashboard?etapeId=e2&justification=j1",
    });
    expect(notification.mentionTraitement).toBe("Traité par Marie");
  });

  it("ADR-0006 ligne 21 : une justification soumise que personne n'a traitée n'affiche aucune mention", async () => {
    db.notification.findMany.mockResolvedValue([
      ligneDeJustificationSoumise({ messages: [] }),
    ] as never);

    const [notification] = await NotificationService.getForUser("u1");

    expect(notification.mentionTraitement).toBe("");
  });

  it("ADR-0006 ligne 23 : un dossier prêt à valider mène au dossier, « Validé par » le valideur de l'étape", async () => {
    db.notification.findMany.mockResolvedValue([
      {
        ...ligneDeBase("DOSSIER_A_VALIDER"),
        etapeId: "e3",
        chefConcerneId: "c1",
        chefConcerne: {
          statutsEtapes: [{ etapeId: "e3", valideePar: { name: "Coordo" } }],
        },
      },
    ] as never);

    const [notification] = await NotificationService.getForUser("u1");

    expect(notification.destination).toEqual({
      type: "page",
      href: "/coordination/dossier?chefId=c1&etapeId=e3",
    });
    expect(notification.mentionTraitement).toBe("Validé par Coordo");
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
