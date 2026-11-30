import type { TypeEtape } from "@prisma/client";

import { describe, it, expect, vi, beforeEach } from "vitest";

import { CAS_DROITS_ADR_0001 } from "../../test/cas-droits-etape";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    objectif: { groupBy: vi.fn(), findMany: vi.fn() },
    justification: { findMany: vi.fn() },
    chefEtapeStatut: { findMany: vi.fn() },
    etape: { findUnique: vi.fn(), findMany: vi.fn() },
    etapeReferent: { findFirst: vi.fn() },
    user: { findMany: vi.fn(), findUnique: vi.fn() },
  },
}));

vi.mock("@/services/etape.service", () => ({
  EtapeService: { estDossierComplet: vi.fn(), estValideePourChef: vi.fn() },
}));

import { prisma } from "@/lib/prisma";
import { EtapeService } from "@/services/etape.service";
import {
  MESSAGE_AUTO_VALIDATION,
  MESSAGE_DOSSIER_INCOMPLET,
} from "@/lib/justification";
import { messageRefusValidation } from "@/lib/roles";
import { USER_RESUME_SELECT } from "@/services/user.service";
import {
  JUSTIFICATION_SUIVIE_INCLUDE,
  MESSAGE_ETAPE_VALIDEE,
  ReferentService,
} from "@/services/referent.service";

const db = vi.mocked(prisma, true);
const etapeService = vi.mocked(EtapeService, true);
const referent = { id: "ref1", role: "REFERENT" as const };

function etapeEnBase(type: TypeEtape, estAssigne = true) {
  db.etape.findUnique.mockImplementation((async (args: {
    select?: { type?: boolean };
  }) => (args.select?.type ? { type } : { id: "e1", name: "Étape" })) as never);
  db.etapeReferent.findFirst.mockResolvedValue(
    (estAssigne ? { id: "a1" } : null) as never,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  db.objectif.groupBy.mockResolvedValue([
    { type: "COMPETENCE", _count: { id: 1 } },
    { type: "REALISATION", _count: { id: 1 } },
  ] as never);
  db.justification.findMany.mockImplementation((async (args: {
    select?: unknown;
  }) =>
    args.select
      ? [
          { chefId: "complet", objectif: { type: "COMPETENCE" } },
          { chefId: "complet", objectif: { type: "REALISATION" } },
          { chefId: "dejaValide", objectif: { type: "COMPETENCE" } },
          { chefId: "dejaValide", objectif: { type: "REALISATION" } },
          { chefId: "incomplet", objectif: { type: "COMPETENCE" } },
        ]
      : []) as never);
  db.chefEtapeStatut.findMany.mockResolvedValue([
    { chefId: "dejaValide" },
  ] as never);
  db.etape.findUnique.mockResolvedValue({ niveau: 2 } as never);
  db.user.findMany.mockResolvedValue([] as never);
  db.objectif.findMany.mockResolvedValue([] as never);
  etapeService.estValideePourChef.mockResolvedValue(false);
});

describe("ReferentService.getDashboard", () => {
  it("ne propose à la révision que les chefs complets pas encore validés", async () => {
    await ReferentService.getDashboard("e1");

    expect(db.user.findMany).toHaveBeenCalledTimes(1);
    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["complet"] } },
      select: USER_RESUME_SELECT,
    });
  });

  it("ne cherche aucun chef quand personne n'est à réviser", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { chefId: "complet" },
      { chefId: "dejaValide" },
    ] as never);

    const dashboard = await ReferentService.getDashboard("e1");

    expect(dashboard.chefsAReviser).toEqual([]);
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("liste les réalisations en attente du chef, les plus anciennes d'abord", async () => {
    await ReferentService.getDashboard("e1");

    expect(db.justification.findMany).toHaveBeenCalledWith({
      where: { etapeId: "e1", statut: "DEMANDE_PRECISION" },
      include: JUSTIFICATION_SUIVIE_INCLUDE,
      orderBy: { updatedAt: "asc" },
    });
  });
});

describe("ReferentService.chargerDossier — qui peut ouvrir un dossier (ADR-0001)", () => {
  beforeEach(() => {
    db.user.findUnique.mockResolvedValue({ id: "c1" } as never);
    etapeService.estDossierComplet.mockResolvedValue(true);
  });

  it.each(CAS_DROITS_ADR_0001)(
    "%s",
    async (_libelle, { role, type, estAssigne, peutOuvrir, peutValider }) => {
      etapeEnBase(type, estAssigne);

      const dossier = await ReferentService.chargerDossier({
        acteur: { id: "u1", role },
        chefId: "c1",
        etapeId: "e1",
        type: type === "ETAPE3" ? "ETAPE3" : "ETAPE2",
      });

      expect(dossier.success).toBe(peutOuvrir);
      expect(dossier.success && dossier.data.peutValider).toBe(peutValider);
    },
  );

  it("n'ouvre jamais le dossier d'un Jalon, quel que soit le rôle ou le type demandé", async () => {
    etapeEnBase("JALON", true);

    for (const role of [
      "CHEF",
      "REFERENT",
      "COMMISSION_FORMATION",
      "COORDINATEUR_NATIONAL",
      "ADMIN",
    ] as const) {
      for (const type of ["ETAPE2", "ETAPE3"] as const) {
        const dossier = await ReferentService.chargerDossier({
          acteur: { id: "u1", role },
          chefId: "c1",
          etapeId: "e1",
          type,
        });

        expect(dossier.success).toBe(false);
      }
    }
  });

  it("ne charge rien tant que le droit d'ouvrir n'est pas établi", async () => {
    etapeEnBase("ETAPE2", false);

    const dossier = await ReferentService.chargerDossier({
      acteur: referent,
      chefId: "c1",
      etapeId: "e1",
      type: "ETAPE2",
    });

    expect(dossier.success).toBe(false);
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect(db.objectif.findMany).not.toHaveBeenCalled();
    expect(etapeService.estDossierComplet).not.toHaveBeenCalled();
  });

  it("refuse un dossier d'Étape 3 dans l'espace des Étapes 2, même à un admin", async () => {
    etapeEnBase("ETAPE3");

    const dossier = await ReferentService.chargerDossier({
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "c1",
      etapeId: "e1",
      type: "ETAPE2",
    });

    expect(dossier.success).toBe(false);
  });

  it("refuse un dossier d'Étape 2 dans l'espace des Étapes 3, même à un admin", async () => {
    etapeEnBase("ETAPE2");

    const dossier = await ReferentService.chargerDossier({
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "c1",
      etapeId: "e1",
      type: "ETAPE3",
    });

    expect(dossier.success).toBe(false);
  });

  it("refuse une étape inexistante sans erreur serveur", async () => {
    db.etape.findUnique.mockResolvedValue(null as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    const dossier = await ReferentService.chargerDossier({
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "c1",
      etapeId: "absente",
      type: "ETAPE2",
    });

    expect(dossier.success).toBe(false);
  });

  it("refuse un chef inexistant sans erreur serveur", async () => {
    etapeEnBase("ETAPE2");
    db.user.findUnique.mockResolvedValue(null as never);

    const dossier = await ReferentService.chargerDossier({
      acteur: referent,
      chefId: "absent",
      etapeId: "e1",
      type: "ETAPE2",
    });

    expect(dossier.success).toBe(false);
  });
});

describe("ReferentService.chargerDossier — contenu du dossier", () => {
  const demande = {
    acteur: referent,
    chefId: "c1",
    etapeId: "e1",
    type: "ETAPE2" as const,
  };

  beforeEach(() => {
    etapeEnBase("ETAPE2");
    db.user.findUnique.mockResolvedValue({ id: "c1" } as never);
  });

  it("ADR-0001 ligne 33 : ne charge que le résumé du chef et l'identité de l'étape", async () => {
    etapeService.estDossierComplet.mockResolvedValue(true);

    const dossier = await ReferentService.chargerDossier(demande);

    expect(db.user.findUnique).toHaveBeenCalledWith({
      where: { id: "c1" },
      select: USER_RESUME_SELECT,
    });
    expect(db.etape.findUnique).toHaveBeenCalledWith({
      where: { id: "e1" },
      select: { id: true, name: true },
    });
    expect(dossier.success && dossier.data.peutValider).toBe(true);
  });

  it("liste tous les objectifs de l'étape avec la justification du chef", async () => {
    await ReferentService.chargerDossier(demande);

    expect(db.objectif.findMany).toHaveBeenCalledWith({
      where: { etapeId: "e1" },
      include: { justifications: { where: { chefId: "c1" } } },
      orderBy: { code: "asc" },
    });
  });

  it("bloque la validation tant que le dossier est incomplet", async () => {
    etapeService.estDossierComplet.mockResolvedValue(false);

    const dossier = await ReferentService.chargerDossier(demande);

    expect(dossier.success && dossier.data.peutValider).toBe(false);
    expect(dossier.success && dossier.data.refusValidation).toBe(
      MESSAGE_DOSSIER_INCOMPLET,
    );
  });

  it("ADR-0001 ligne 15 : un référent assigné ouvre son propre dossier, selon les lignes 1 à 14", async () => {
    etapeService.estDossierComplet.mockResolvedValue(true);
    db.user.findUnique.mockResolvedValue({ id: "ref1" } as never);

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      chefId: "ref1",
    });

    expect(dossier.success).toBe(true);
  });

  it("ADR-0001 ligne 15 : bloque la validation de son propre dossier", async () => {
    etapeService.estDossierComplet.mockResolvedValue(true);
    db.user.findUnique.mockResolvedValue({ id: "ref1" } as never);

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      chefId: "ref1",
    });

    expect(dossier.success && dossier.data.peutValider).toBe(false);
    expect(dossier.success && dossier.data.refusValidation).toBe(
      MESSAGE_AUTO_VALIDATION,
    );
  });

  it("ADR-0001 ligne 16 : laisse un admin valider son propre dossier", async () => {
    etapeService.estDossierComplet.mockResolvedValue(true);
    db.user.findUnique.mockResolvedValue({ id: "admin1" } as never);

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "admin1",
    });

    expect(dossier.success && dossier.data.peutValider).toBe(true);
  });

  it("ADR-0001 ligne 16 : laisse un admin valider son propre dossier d'Étape 3", async () => {
    etapeEnBase("ETAPE3");
    etapeService.estDossierComplet.mockResolvedValue(true);
    db.user.findUnique.mockResolvedValue({ id: "admin1" } as never);

    const dossier = await ReferentService.chargerDossier({
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "admin1",
      etapeId: "e1",
      type: "ETAPE3",
    });

    expect(dossier.success && dossier.data.peutValider).toBe(true);
  });

  it("bloque la validation d'une étape déjà validée", async () => {
    etapeService.estDossierComplet.mockResolvedValue(true);
    etapeService.estValideePourChef.mockResolvedValue(true);

    const dossier = await ReferentService.chargerDossier(demande);

    expect(dossier.success && dossier.data.peutValider).toBe(false);
    expect(dossier.success && dossier.data.refusValidation).toBe(
      MESSAGE_ETAPE_VALIDEE,
    );
  });

  it("ADR-0001 ligne 12 : ne laisse pas valider la Commission sur l'Étape 3, qu'elle ouvre et évalue seulement", async () => {
    etapeEnBase("ETAPE3");
    etapeService.estDossierComplet.mockResolvedValue(true);

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      acteur: { id: "cf1", role: "COMMISSION_FORMATION" },
      type: "ETAPE3",
    });

    expect(dossier.success && dossier.data.peutValider).toBe(false);
    expect(dossier.success && dossier.data.refusValidation).toBe(
      messageRefusValidation("ETAPE3"),
    );
  });
});
