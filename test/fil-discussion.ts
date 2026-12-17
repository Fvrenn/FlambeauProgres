import type { prisma } from "@/lib/prisma";

import { vi } from "vitest";

export function baseDeTest() {
  const donnees = {
    justification: { findUnique: vi.fn(), updateMany: vi.fn() },
    etape: { findUnique: vi.fn() },
    etapeReferent: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findMany: vi.fn() },
    notification: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
    },
    message: { create: vi.fn() },
    $transaction: vi.fn(),
  };

  return { prisma: donnees };
}

export function simulerFil(client: typeof prisma) {
  const db = vi.mocked(client, true);

  function preparerFil() {
    db.$transaction.mockImplementation(async (cb: (tx: typeof db) => unknown) =>
      cb(db),
    );
    db.message.create.mockResolvedValue({ id: "m1" } as never);
    db.justification.updateMany.mockResolvedValue({ count: 1 });
  }

  function justificationEnBase<
    T extends { etape?: { type?: string; niveau?: number; name?: string } },
  >(justification: T | null) {
    db.justification.findUnique.mockResolvedValue(justification as never);
    if (justification?.etape?.type) {
      db.etape.findUnique.mockResolvedValue({
        id: "e1",
        ...justification.etape,
      } as never);
    }
  }

  return { db, preparerFil, justificationEnBase };
}
