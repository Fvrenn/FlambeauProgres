import { NextRequest } from "next/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  justification: { findUnique: vi.fn() },
  etape: { findUnique: vi.fn() },
  etapeReferent: { findFirst: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/fichier.service", () => ({
  FichierService: { getById: vi.fn() },
}));
vi.mock("@/services/storage.service", () => ({
  StorageService: { read: vi.fn() },
}));

import { GET } from "./route";

import { ouvrirSession } from "@/lib/auth-server";
import { FichierService } from "@/services/fichier.service";
import { StorageService } from "@/services/storage.service";

const lireUtilisateur = vi.mocked(ouvrirSession);
const lireFichier = vi.mocked(FichierService.getById);
const lireStockage = vi.mocked(StorageService.read);

function telecharger() {
  return GET(new NextRequest("http://localhost/api/files/f1"), {
    params: Promise.resolve({ id: "f1" }),
  });
}

function connecte(role: string, id = "u1") {
  lireUtilisateur.mockResolvedValue({ id, role } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  lireFichier.mockResolvedValue({
    justificationId: "j1",
    cheminFichier: "justifications/piece.pdf",
    mimeType: "application/pdf",
    nomOriginal: "piece.pdf",
  } as never);
  lireStockage.mockResolvedValue(Buffer.from("contenu"));
  db.justification.findUnique.mockResolvedValue({
    chefId: "c1",
    etapeId: "e2",
  } as never);
  db.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
  db.etapeReferent.findFirst.mockResolvedValue(null as never);
});

describe("GET /api/files/[id] — fichier joint d'une justification d'Étape 2", () => {
  it.each(["COMMISSION_FORMATION", "COORDINATEUR_NATIONAL"] as const)(
    "ADR-0001 ligne 40 : %s non assigné lit le fichier joint d'une justification d'Étape 2",
    async (role) => {
      connecte(role);

      const reponse = await telecharger();

      expect(reponse.status).toBe(200);
      expect(Buffer.from(await reponse.arrayBuffer()).toString()).toBe(
        "contenu",
      );
    },
  );

  it.each([
    [3, "REFERENT"],
    [25, "CHEF"],
  ] as const)(
    "ADR-0001 ligne %s : un %s qui n'est ni assigné ni propriétaire n'a pas le fichier joint",
    async (_ligne, role) => {
      connecte(role);

      const reponse = await telecharger();

      expect(reponse.status).toBe(403);
      expect(lireStockage).not.toHaveBeenCalled();
    },
  );

  it("refuse l'accès sans session", async () => {
    lireUtilisateur.mockResolvedValue(undefined);

    const reponse = await telecharger();

    expect(reponse.status).toBe(401);
  });
});
