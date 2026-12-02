import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { formationCard: { findMany: vi.fn() } },
}));

import { prisma } from "@/lib/prisma";
import {
  FORMATION_SELECT,
  FormationService,
} from "@/services/formation.service";

const db = vi.mocked(prisma, true);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("FormationService.list", () => {
  it("ne lit que ce que les écrans affichent, dans l'ordre de création", async () => {
    db.formationCard.findMany.mockResolvedValue([] as never);

    await FormationService.list();

    expect(db.formationCard.findMany).toHaveBeenCalledWith({
      select: FORMATION_SELECT,
      orderBy: { createdAt: "asc" },
    });
  });

  it("n'envoie aucune date : la sélection est exactement l'identifiant, le titre, l'image et le lien", () => {
    expect(FORMATION_SELECT).toEqual({
      id: true,
      titre: true,
      imageUrl: true,
      lien: true,
    });
  });
});
