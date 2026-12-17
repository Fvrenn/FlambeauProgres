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

vi.mock("@/services/dossier.service", () => ({
  getEtatDossier: vi.fn(),
  getDossiersAValider: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import {
  getDossiersAValider,
  getEtatDossier,
} from "@/services/dossier.service";
import {
  MESSAGE_AUTO_VALIDATION,
  MESSAGE_DOSSIER_INCOMPLET,
  MESSAGE_REVALIDATION_REFUSEE,
} from "@/lib/justification";
import {
  MESSAGE_PAS_REFERENT_ETAPE_2,
  messageRefusValidation,
} from "@/lib/roles";
import { USER_RESUME_SELECT } from "@/services/user.service";
import {
  JUSTIFICATION_SUIVIE_INCLUDE,
  MESSAGE_DOSSIER_INACCESSIBLE,
  ReferentService,
} from "@/services/referent.service";

const db = vi.mocked(prisma, true);
const lireEtat = vi.mocked(getEtatDossier);
const lireDossiersAValider = vi.mocked(getDossiersAValider);
const referent = { id: "ref1", role: "REFERENT" as const };
const DOSSIER_INACCESSIBLE = {
  success: false,
  error: MESSAGE_DOSSIER_INACCESSIBLE,
};

function etapeEnBase(type: TypeEtape, estAssigne = true) {
  db.etape.findUnique.mockImplementation((async (args: {
    select?: { type?: boolean };
  }) =>
    args.select?.type
      ? { type }
      : { id: "e1", name: "Étape", niveau: 2 }) as never);
  db.etapeReferent.findFirst.mockResolvedValue(
    (estAssigne ? { id: "a1" } : null) as never,
  );
}

const etapeDuDashboard = {
  id: "e1",
  name: "Étape",
  niveau: 2,
  type: "ETAPE2" as const,
};

beforeEach(() => {
  vi.resetAllMocks();
  db.etape.findUnique.mockResolvedValue(etapeDuDashboard as never);
  db.user.findMany.mockResolvedValue([] as never);
  db.objectif.findMany.mockResolvedValue([] as never);
  db.justification.findMany.mockResolvedValue([] as never);
  lireDossiersAValider.mockResolvedValue([]);
  lireEtat.mockResolvedValue({ estComplet: false, estValidee: false });
});

describe("ReferentService.getDashboard", () => {
  it("demande les dossiers à valider de l'étape, avec son niveau et son type", async () => {
    const dossier = { chef: { id: "complet" }, etape: etapeDuDashboard };

    lireDossiersAValider.mockResolvedValue([dossier] as never);

    const dashboard = await ReferentService.getDashboard("e1");

    expect(lireDossiersAValider).toHaveBeenCalledWith(etapeDuDashboard);
    expect(dashboard.dossiersAValider).toEqual([dossier]);
  });

  it("ne cherche aucun dossier quand l'étape n'existe pas", async () => {
    db.etape.findUnique.mockResolvedValue(null as never);

    const dashboard = await ReferentService.getDashboard("absente");

    expect(dashboard.dossiersAValider).toEqual([]);
    expect(lireDossiersAValider).not.toHaveBeenCalled();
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
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });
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

      if (!peutOuvrir) {
        expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
      }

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

        expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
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

    expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect(db.objectif.findMany).not.toHaveBeenCalled();
    expect(lireEtat).not.toHaveBeenCalled();
  });

  it("refuse un dossier d'Étape 3 dans l'espace des Étapes 2, même à un admin", async () => {
    etapeEnBase("ETAPE3");

    const dossier = await ReferentService.chargerDossier({
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "c1",
      etapeId: "e1",
      type: "ETAPE2",
    });

    expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
  });

  it("refuse un dossier d'Étape 2 dans l'espace des Étapes 3, même à un admin", async () => {
    etapeEnBase("ETAPE2");

    const dossier = await ReferentService.chargerDossier({
      acteur: { id: "admin1", role: "ADMIN" },
      chefId: "c1",
      etapeId: "e1",
      type: "ETAPE3",
    });

    expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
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

    expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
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

    expect(dossier).toEqual(DOSSIER_INACCESSIBLE);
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
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

    const dossier = await ReferentService.chargerDossier(demande);

    expect(db.user.findUnique).toHaveBeenCalledWith({
      where: { id: "c1" },
      select: USER_RESUME_SELECT,
    });
    expect(db.etape.findUnique).toHaveBeenCalledWith({
      where: { id: "e1" },
      select: { id: true, name: true, niveau: true },
    });
    expect(dossier.success && dossier.data.etape).toEqual({
      id: "e1",
      name: "Étape",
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
    lireEtat.mockResolvedValue({ estComplet: false, estValidee: false });

    const dossier = await ReferentService.chargerDossier(demande);

    expect(dossier.success && dossier.data.peutValider).toBe(false);
    expect(dossier.success && dossier.data.refusValidation).toBe(
      MESSAGE_DOSSIER_INCOMPLET,
    );
  });

  it("ADR-0001 ligne 15 : un référent assigné ouvre son propre dossier, selon les lignes 1 à 14", async () => {
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });
    db.user.findUnique.mockResolvedValue({ id: "ref1" } as never);

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      chefId: "ref1",
    });

    expect(dossier.success).toBe(true);
  });

  it("ADR-0001 ligne 15 : bloque la validation de son propre dossier", async () => {
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });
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

  it("ADR-0001 ligne 44 : sur sa propre étape, la page dit qu'un autre encadrant doit valider, avec le texte du refus du serveur", async () => {
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });
    db.user.findUnique.mockResolvedValue({ id: "ref1" } as never);

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      chefId: "ref1",
    });

    expect(dossier.success && dossier.data.refusValidation).toBe(
      MESSAGE_AUTO_VALIDATION,
    );
  });

  const lecteursEnLectureSeule = [
    { ligne: 38, acteur: { id: "cf1", role: "COMMISSION_FORMATION" } },
    { ligne: 39, acteur: { id: "cn1", role: "COORDINATEUR_NATIONAL" } },
  ] as const;

  it.each(lecteursEnLectureSeule)(
    "ADR-0001 ligne $ligne : $acteur.role non assigné ouvre le dossier d'une Étape 2, sans pouvoir le valider",
    async ({ acteur }) => {
      etapeEnBase("ETAPE2", false);
      lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

      const dossier = await ReferentService.chargerDossier({
        ...demande,
        acteur,
      });

      expect(dossier.success).toBe(true);
      expect(dossier.success && dossier.data.peutValider).toBe(false);
    },
  );

  it.each(lecteursEnLectureSeule)(
    "ADR-0001 ligne 45 : sur une Étape 2 dont il n'est pas le référent, $acteur.role lit que seul le référent valide, avec le texte du refus du serveur",
    async ({ acteur }) => {
      etapeEnBase("ETAPE2", false);
      lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

      const dossier = await ReferentService.chargerDossier({
        ...demande,
        acteur,
      });

      expect(dossier.success && dossier.data.refusValidation).toBe(
        MESSAGE_PAS_REFERENT_ETAPE_2,
      );
    },
  );

  it("ADR-0001 ligne 16 : laisse un admin valider son propre dossier", async () => {
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });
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
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });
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
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: true });

    const dossier = await ReferentService.chargerDossier(demande);

    expect(dossier.success && dossier.data.peutValider).toBe(false);
    expect(dossier.success && dossier.data.refusValidation).toBe(
      MESSAGE_REVALIDATION_REFUSEE,
    );
  });

  it("dit d'abord que l'acteur n'a pas le droit, même quand l'étape est déjà validée : le même texte que le refus du serveur", async () => {
    etapeEnBase("ETAPE3");
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: true });

    const dossier = await ReferentService.chargerDossier({
      ...demande,
      acteur: { id: "cf1", role: "COMMISSION_FORMATION" },
      type: "ETAPE3",
    });

    expect(dossier.success && dossier.data.refusValidation).toBe(
      messageRefusValidation("ETAPE3"),
    );
  });

  it("ADR-0001 ligne 12 : ne laisse pas valider la Commission sur l'Étape 3, qu'elle ouvre et évalue seulement", async () => {
    etapeEnBase("ETAPE3");
    lireEtat.mockResolvedValue({ estComplet: true, estValidee: false });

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
