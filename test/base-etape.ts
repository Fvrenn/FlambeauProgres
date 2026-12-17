import { vi } from "vitest";

export function baseEtape() {
  const prisma = {
    etape: { findMany: vi.fn(), findUnique: vi.fn() },
    chefEtapeStatut: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    justification: { groupBy: vi.fn(), findMany: vi.fn() },
    objectif: { groupBy: vi.fn() },
    user: { findUnique: vi.fn() },
    etapeReferent: { findFirst: vi.fn() },
    notification: {
      createMany: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  return { prisma };
}
