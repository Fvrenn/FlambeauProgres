import type { TypeEtape, UserRole } from "@prisma/client";

import { Prisma } from "@prisma/client";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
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
});

vi.mock("@/services/prevenir.service", () => ({ prevenir: vi.fn() }));

import { prisma } from "@/lib/prisma";
import {
  MESSAGE_AUTO_VALIDATION,
  MESSAGE_DOSSIER_INCOMPLET,
  MESSAGE_REVALIDATION_REFUSEE,
} from "@/lib/justification";
import { MESSAGES_REFUS_ACCES } from "@/lib/parcours";
import {
  MESSAGE_PAS_REFERENT_ETAPE_2,
  messageRefusValidation,
} from "@/lib/roles";
import {
  EtapeService,
  MESSAGE_ETAPE_INTROUVABLE,
  MESSAGE_JALON_DEJA_VALIDE,
  MESSAGE_ETAPE_OU_CHEF_INTROUVABLE,
} from "@/services/etape.service";
import { prevenir } from "@/services/prevenir.service";

const db = vi.mocked(prisma, true);

const ROLES: UserRole[] = [
  "CHEF",
  "REFERENT",
  "COMMISSION_FORMATION",
  "COORDINATEUR_NATIONAL",
  "ADMIN",
];
const prevenirDe = vi.mocked(prevenir);

const etapes = [
  {
    id: "af",
    number: "0",
    name: "Allume-feu",
    image_src: null,
    couleur: null,
    niveau: 0,
    type: "JALON",
    objectifs: [],
  },
  {
    id: "e1",
    number: "1",
    name: "Découvrir",
    image_src: null,
    couleur: null,
    niveau: 1,
    type: "JALON",
    objectifs: [],
  },
  {
    id: "b1",
    number: "2b",
    name: "Branche PF",
    image_src: null,
    couleur: null,
    niveau: 2,
    type: "ETAPE2",
    objectifs: [],
  },
];

beforeEach(() => {
  vi.resetAllMocks();
  db.etape.findMany.mockResolvedValue(etapes as never);
  db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 1 } as never);
});

describe("EtapeService.getDashboardEtapesForChef - déverrouillage", () => {
  it("ne débloque que l'Allume-feu pour un chef sans validation", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const byId = Object.fromEntries(result.map((e) => [e.id, e]));

    expect(byId.af.verrouille).toBe(false);
    expect(byId.e1.verrouille).toBe(true);
    expect(byId.b1.verrouille).toBe(true);
  });

  it("débloque l'Étape 1 une fois l'Allume-feu validé, mais pas les étapes 2", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([{ etapeId: "af" }] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const byId = Object.fromEntries(result.map((e) => [e.id, e]));

    expect(byId.af.verrouille).toBe(false);
    expect(byId.e1.verrouille).toBe(false);
    expect(byId.b1.verrouille).toBe(true);
  });

  it("débloque les étapes 2 une fois l'Allume-feu et l'Étape 1 validés", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const byId = Object.fromEntries(result.map((e) => [e.id, e]));

    expect(byId.b1.verrouille).toBe(false);
    expect(byId.af.isValidated).toBe(true);
  });
});

describe("EtapeService.getDashboardEtapesForChef - spécialité déclarée sur la plateforme", () => {
  it("compte une spécialité cochée sur la plateforme pour débloquer le Jalon Servir (docs/sync-progression-plateforme.md)", async () => {
    db.etape.findMany.mockResolvedValue([
      { id: "af", niveau: 0, type: "JALON", objectifs: [] },
      { id: "e1", niveau: 1, type: "JALON", objectifs: [] },
      { id: "b1", niveau: 2, type: "ETAPE2", objectifs: [] },
      { id: "servir", niveau: 3, type: "JALON", objectifs: [] },
    ] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af", origine: "APP" },
      { etapeId: "e1", origine: "APP" },
      { etapeId: "b1", origine: "PLATEFORME" },
    ] as never);

    const result = await EtapeService.getDashboardEtapesForChef("c1");
    const servir = result.find((etape) => etape.id === "servir");

    expect(servir?.verrouille).toBe(false);
  });
});

describe("EtapeService.verifierAcces", () => {
  it("refuse une étape verrouillée, avec le texte de son motif", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    expect(await EtapeService.verifierAcces("c1", "b1")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["niveau-bloque"],
    });
  });

  it("accepte une étape débloquée", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    expect(await EtapeService.verifierAcces("c1", "b1")).toEqual({
      success: true,
    });
  });

  it("refuse une étape inexistante", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    expect(await EtapeService.verifierAcces("c1", "inconnue")).toEqual({
      success: false,
      error: MESSAGE_ETAPE_INTROUVABLE,
    });
  });

  it("traduit chaque motif de refus de lib/parcours en son texte", async () => {
    const parcours = [
      { id: "af", niveau: 0, type: "JALON" },
      { id: "e1", niveau: 1, type: "JALON" },
      { id: "servir", niveau: 3, type: "JALON" },
      { id: "b1", niveau: 2, type: "ETAPE2" },
      { id: "expert", niveau: 3, type: "ETAPE3", specialiteId: "b1" },
    ];

    db.etape.findMany.mockResolvedValue(parcours as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    expect(await EtapeService.verifierAcces("c1", "servir")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["specialite-manquante"],
    });
    expect(await EtapeService.verifierAcces("c1", "expert")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["specialite-de-l-expert-manquante"],
    });

    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
      { etapeId: "b1" },
    ] as never);

    expect(await EtapeService.verifierAcces("c1", "expert")).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["livret-servir-non-lu"],
    });
  });
});

describe("EtapeService.autoValiderJalon", () => {
  const catalogue = [
    { id: "af", niveau: 0, type: "JALON" },
    { id: "e1", niveau: 1, type: "JALON" },
    { id: "b1", niveau: 2, type: "ETAPE2" },
    { id: "servir", niveau: 3, type: "JALON" },
  ];

  it("refuse une étape qui n'est pas un jalon", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const result = await EtapeService.autoValiderJalon("c1", "b1");

    expect(result.success).toBe(false);
    expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
  });

  it("refuse un Jalon déjà validé, sans le réécrire", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([{ etapeId: "af" }] as never);

    const result = await EtapeService.autoValiderJalon("c1", "af");

    expect(result).toEqual({
      success: false,
      error: MESSAGE_JALON_DEJA_VALIDE,
    });
    expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
  });

  it("refuse l'Étape 1 tant que l'Allume-feu n'est pas validé, avec le texte du motif niveau-bloque", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const result = await EtapeService.autoValiderJalon("c1", "e1");

    expect(result).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["niveau-bloque"],
    });
    expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
  });

  it("valide l'Allume-feu en auto-déclaré (valideeParId null) pour un chef qui débute", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const result = await EtapeService.autoValiderJalon("c1", "af");

    expect(result.success).toBe(true);
    expect(db.chefEtapeStatut.updateMany).toHaveBeenCalledWith({
      where: { chefId: "c1", etapeId: "af", statut: { not: "VALIDE" } },
      data: expect.objectContaining({ statut: "VALIDE", valideeParId: null }),
    });
  });

  it("refuse le jalon Servir tant qu'aucune spécialité n'est validée", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    const result = await EtapeService.autoValiderJalon("c1", "servir");

    expect(result).toEqual({
      success: false,
      error: MESSAGES_REFUS_ACCES["specialite-manquante"],
    });
    expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
  });

  it("valide le jalon Servir dès qu'une spécialité est validée", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
      { etapeId: "b1" },
    ] as never);

    const result = await EtapeService.autoValiderJalon("c1", "servir");

    expect(result.success).toBe(true);
    expect(db.chefEtapeStatut.updateMany).toHaveBeenCalled();
  });
});

describe("validation d'une étape", () => {
  const justificationsCompletes = [
    { chefId: "c1", statut: "VALIDEE", objectif: { type: "REALISATION" } },
  ];

  function etapeEnBase(type: TypeEtape, estAssigne: boolean) {
    db.etape.findUnique.mockResolvedValue({
      id: "e1",
      name: "Étape",
      type,
      niveau: type === "ETAPE3" ? 3 : 2,
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue(
      (estAssigne ? { id: "a1" } : null) as never,
    );
  }

  beforeEach(() => {
    db.user.findUnique.mockResolvedValue({
      id: "c1",
      email: "chef@x.fr",
    } as never);
    db.objectif.groupBy.mockResolvedValue([
      { type: "REALISATION", _count: { id: 1 } },
    ] as never);
    db.justification.findMany.mockResolvedValue(
      justificationsCompletes as never,
    );
  });

  describe("EtapeService.validerEtape3", () => {
    const validation = {
      chefId: "c1",
      etapeId: "e1",
      valideur: { id: "cn1", role: "COORDINATEUR_NATIONAL" as const },
    };

    beforeEach(() => etapeEnBase("ETAPE3", false));

    it("refuse de valider un dossier que la commission n'a pas fini d'évaluer", async () => {
      db.justification.findMany.mockResolvedValue([] as never);

      const result = await EtapeService.validerEtape3(validation);

      expect(result).toEqual({
        success: false,
        error: MESSAGE_DOSSIER_INCOMPLET,
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
      expect(prevenirDe).not.toHaveBeenCalled();
    });

    it("ADR-0001 ligne 36 : refuse une étape déjà validée pour ce chef, sans la réécrire ni prévenir une seconde fois", async () => {
      db.chefEtapeStatut.findUnique.mockResolvedValue({
        statut: "VALIDE",
      } as never);

      const result = await EtapeService.validerEtape3(validation);

      expect(result).toEqual({
        success: false,
        error: MESSAGE_REVALIDATION_REFUSEE,
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
      expect(prevenirDe).not.toHaveBeenCalled();
    });

    it("ADR-0006 ligne 6 : valide un dossier complet et prévient le chef par notification et par email", async () => {
      const result = await EtapeService.validerEtape3(validation);

      expect(result.success).toBe(true);
      expect(db.chefEtapeStatut.updateMany).toHaveBeenCalled();
      expect(prevenirDe).toHaveBeenCalledWith({
        nom: "ETAPE_VALIDEE",
        chef: { id: "c1", email: "chef@x.fr" },
        etape: { id: "e1", name: "Étape" },
      });
    });

    it("ADR-0006 ligne 24 : valider un dossier ne modifie ni ne supprime aucune notification, celles des autres Coordinateurs restent intactes", async () => {
      const result = await EtapeService.validerEtape3(validation);

      expect(result.success).toBe(true);
      expect(db.notification.updateMany).not.toHaveBeenCalled();
      expect(db.notification.deleteMany).not.toHaveBeenCalled();
    });

    it("ADR-0001 ligne 15 : refuse de valider sa propre étape", async () => {
      const result = await EtapeService.validerEtape3({
        ...validation,
        chefId: "cn1",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_AUTO_VALIDATION,
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("ADR-0001 ligne 16 : laisse un admin valider sa propre étape, pour essayer l'app de bout en bout", async () => {
      db.user.findUnique.mockResolvedValue({ id: "admin1" } as never);
      db.justification.findMany.mockResolvedValue([
        {
          chefId: "admin1",
          statut: "VALIDEE",
          objectif: { type: "REALISATION" },
        },
      ] as never);

      const result = await EtapeService.validerEtape3({
        chefId: "admin1",
        etapeId: "e1",
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(true);
    });

    it("laisse un admin valider une étape 3 sans assignation", async () => {
      const result = await EtapeService.validerEtape3({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(true);
    });

    it("ADR-0001 ligne 12 : refuse à la commission de valider : elle évalue seulement", async () => {
      const result = await EtapeService.validerEtape3({
        ...validation,
        valideur: { id: "cf1", role: "COMMISSION_FORMATION" },
      });

      expect(result).toEqual({
        success: false,
        error: messageRefusValidation("ETAPE3"),
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("refuse une étape inexistante", async () => {
      db.etape.findUnique.mockResolvedValue(null as never);

      const result = await EtapeService.validerEtape3(validation);

      expect(result).toEqual({
        success: false,
        error: MESSAGE_ETAPE_OU_CHEF_INTROUVABLE,
      });
    });

    it.each(ROLES)(
      "ADR-0001 ligne 17 : validerEtape3 refuse un Jalon, même pour le rôle %s",
      async (role) => {
        etapeEnBase("JALON", true);

        const result = await EtapeService.validerEtape3({
          ...validation,
          valideur: { id: "u1", role },
        });

        expect(result).toEqual({
          success: false,
          error: MESSAGE_ETAPE_OU_CHEF_INTROUVABLE,
        });
        expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
      },
    );

    it("refuse une étape 2", async () => {
      etapeEnBase("ETAPE2", true);

      const result = await EtapeService.validerEtape3({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(false);
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });
  });

  describe("EtapeService.validerEtape2", () => {
    const validation = {
      chefId: "c1",
      etapeId: "e1",
      valideur: { id: "ref1", role: "REFERENT" as const },
    };

    beforeEach(() => etapeEnBase("ETAPE2", true));

    it("ADR-0001 ligne 36 : refuse une étape déjà validée pour ce chef, sans la réécrire ni prévenir une seconde fois", async () => {
      db.chefEtapeStatut.findUnique.mockResolvedValue({
        statut: "VALIDE",
      } as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result).toEqual({
        success: false,
        error: MESSAGE_REVALIDATION_REFUSEE,
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
      expect(prevenirDe).not.toHaveBeenCalled();
    });

    it("dit d'abord que le référent n'a pas le droit, même quand l'étape est déjà validée (même priorité que l'écran)", async () => {
      etapeEnBase("ETAPE2", false);
      db.chefEtapeStatut.findUnique.mockResolvedValue({
        statut: "VALIDE",
      } as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result).toEqual({
        success: false,
        error: messageRefusValidation("ETAPE2"),
      });
    });

    it("laisse le référent assigné valider un dossier complet et prévient le chef", async () => {
      const result = await EtapeService.validerEtape2(validation);

      expect(result.success).toBe(true);
      expect(db.chefEtapeStatut.updateMany).toHaveBeenCalled();
      expect(prevenirDe).toHaveBeenCalledWith({
        nom: "ETAPE_VALIDEE",
        chef: { id: "c1", email: "chef@x.fr" },
        etape: { id: "e1", name: "Étape" },
      });
    });

    it("ADR-0006 ligne 11 : l'étape reste validée, avec un succès, quand la notification échoue (avec la vraie interface de notification)", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const vrai = await vi.importActual<
        typeof import("@/services/prevenir.service")
      >("@/services/prevenir.service");
      const panne = new Error("panne de base");

      prevenirDe.mockImplementation(vrai.prevenir);
      db.notification.createMany.mockRejectedValue(panne);

      const result = await EtapeService.validerEtape2(validation);

      expect(result).toEqual({ success: true });
      expect(db.chefEtapeStatut.updateMany).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining("ETAPE_VALIDEE, chef c1, étape e1"),
        panne,
      );
    });

    it("refuse un dossier incomplet", async () => {
      db.justification.findMany.mockResolvedValue([] as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result.success).toBe(false);
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("refuse un référent non assigné", async () => {
      etapeEnBase("ETAPE2", false);

      const result = await EtapeService.validerEtape2(validation);

      expect(result).toEqual({
        success: false,
        error: messageRefusValidation("ETAPE2"),
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("laisse un admin valider une étape 2 sans assignation", async () => {
      etapeEnBase("ETAPE2", false);

      const result = await EtapeService.validerEtape2({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(true);
    });

    it.each(["COMMISSION_FORMATION", "COORDINATEUR_NATIONAL"] as const)(
      "ADR-0001 ligne 45 : %s non assigné lit l'étape 2 mais ne peut pas la valider, avec le texte « pas référent » de l'écran",
      async (role) => {
        etapeEnBase("ETAPE2", false);

        const result = await EtapeService.validerEtape2({
          ...validation,
          valideur: { id: "u1", role },
        });

        expect(result).toEqual({
          success: false,
          error: MESSAGE_PAS_REFERENT_ETAPE_2,
        });
        expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
        expect(prevenirDe).not.toHaveBeenCalled();
      },
    );

    it("ADR-0001 ligne 4 : la Commission assignée à l'étape 2 la valide toujours", async () => {
      etapeEnBase("ETAPE2", true);

      const result = await EtapeService.validerEtape2({
        ...validation,
        valideur: { id: "cf1", role: "COMMISSION_FORMATION" },
      });

      expect(result.success).toBe(true);
    });

    it("ADR-0001 ligne 15 : refuse de valider sa propre étape", async () => {
      const result = await EtapeService.validerEtape2({
        ...validation,
        chefId: "ref1",
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_AUTO_VALIDATION,
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("ADR-0001 ligne 16 : laisse un admin valider sa propre étape 2", async () => {
      etapeEnBase("ETAPE2", false);
      db.user.findUnique.mockResolvedValue({ id: "admin1" } as never);
      db.justification.findMany.mockResolvedValue([
        {
          chefId: "admin1",
          statut: "VALIDEE",
          objectif: { type: "REALISATION" },
        },
      ] as never);

      const result = await EtapeService.validerEtape2({
        chefId: "admin1",
        etapeId: "e1",
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(true);
    });

    it("refuse une étape inexistante", async () => {
      db.etape.findUnique.mockResolvedValue(null as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result).toEqual({
        success: false,
        error: MESSAGE_ETAPE_OU_CHEF_INTROUVABLE,
      });
    });

    it.each(ROLES)(
      "ADR-0001 ligne 17 : validerEtape2 refuse un Jalon, même pour le rôle %s",
      async (role) => {
        etapeEnBase("JALON", true);

        const result = await EtapeService.validerEtape2({
          ...validation,
          valideur: { id: "u1", role },
        });

        expect(result).toEqual({
          success: false,
          error: MESSAGE_ETAPE_OU_CHEF_INTROUVABLE,
        });
        expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
      },
    );

    it("refuse une étape 3, même à un admin", async () => {
      etapeEnBase("ETAPE3", false);

      const result = await EtapeService.validerEtape2({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(false);
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("ADR-0005 ligne 44 : assignée à l'étape, la commission ne valide pas son propre dossier", async () => {
      const result = await EtapeService.validerEtape2({
        chefId: "cf1",
        etapeId: "e1",
        valideur: { id: "cf1", role: "COMMISSION_FORMATION" },
      });

      expect(result).toEqual({
        success: false,
        error: MESSAGE_AUTO_VALIDATION,
      });
      expect(db.chefEtapeStatut.updateMany).not.toHaveBeenCalled();
    });

    it("refuse un chef inexistant", async () => {
      db.user.findUnique.mockResolvedValue(null as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result.success).toBe(false);
    });
  });
});

describe("deux validations simultanées (double clic)", () => {
  const unicite = () =>
    new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "test",
    });

  function laBaseAccepteUneSeuleEcriture() {
    let dejaEcrite = false;

    db.chefEtapeStatut.updateMany.mockResolvedValue({ count: 0 } as never);
    db.chefEtapeStatut.create.mockImplementation((async () => {
      if (dejaEcrite) {
        throw unicite();
      }

      dejaEcrite = true;
    }) as never);
  }

  beforeEach(() => {
    db.etape.findUnique.mockResolvedValue({
      id: "e1",
      name: "Étape",
      type: "ETAPE2",
      niveau: 2,
    } as never);
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);
    db.user.findUnique.mockResolvedValue({
      id: "c1",
      email: "chef@x.fr",
    } as never);
    db.objectif.groupBy.mockResolvedValue([
      { type: "REALISATION", _count: { id: 1 } },
    ] as never);
    db.justification.findMany.mockResolvedValue([
      { chefId: "c1", statut: "VALIDEE", objectif: { type: "REALISATION" } },
    ] as never);
    laBaseAccepteUneSeuleEcriture();
  });

  it("ADR-0001 ligne 36 : deux validations d'étape qui passent la lecture ensemble n'en écrivent qu'une, et le chef n'est prévenu qu'une fois", async () => {
    const validation = {
      chefId: "c1",
      etapeId: "e1",
      valideur: { id: "ref1", role: "REFERENT" as const },
    };

    const resultats = await Promise.all([
      EtapeService.validerEtape2(validation),
      EtapeService.validerEtape2(validation),
    ]);

    expect(resultats).toContainEqual({ success: true });
    expect(resultats).toContainEqual({
      success: false,
      error: MESSAGE_REVALIDATION_REFUSEE,
    });
    expect(prevenirDe).toHaveBeenCalledTimes(1);
  });

  it("ADR-0001 ligne 36 : deux validations d'un Jalon simultanées n'en écrivent qu'une", async () => {
    db.etape.findMany.mockResolvedValue([
      { id: "af", niveau: 0, type: "JALON" },
    ] as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const resultats = await Promise.all([
      EtapeService.autoValiderJalon("c1", "af"),
      EtapeService.autoValiderJalon("c1", "af"),
    ]);

    expect(resultats).toContainEqual({ success: true });
    expect(resultats).toContainEqual({
      success: false,
      error: MESSAGE_JALON_DEJA_VALIDE,
    });
  });

  it("ne masque pas une autre panne de base : seule la violation d'unicité est lue comme « déjà validée »", async () => {
    db.chefEtapeStatut.create.mockRejectedValue(new Error("panne de base"));

    await expect(
      EtapeService.validerEtape2({
        chefId: "c1",
        etapeId: "e1",
        valideur: { id: "ref1", role: "REFERENT" },
      }),
    ).rejects.toThrow("panne de base");
    expect(prevenirDe).not.toHaveBeenCalled();
  });
});
