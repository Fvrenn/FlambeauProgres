import type { TypeEtape, UserRole } from "@prisma/client";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => {
  const prisma = {
    etape: { findMany: vi.fn(), findUnique: vi.fn() },
    chefEtapeStatut: { findMany: vi.fn(), upsert: vi.fn() },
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
} from "@/lib/justification";
import { messageRefusValidation } from "@/lib/roles";
import {
  EtapeService,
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

describe("EtapeService.estAccessiblePourChef", () => {
  it("refuse une étape verrouillée", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    expect(await EtapeService.estAccessiblePourChef("c1", "b1")).toBe(false);
  });

  it("accepte une étape débloquée", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    expect(await EtapeService.estAccessiblePourChef("c1", "b1")).toBe(true);
  });

  it("refuse une étape inexistante", async () => {
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    expect(await EtapeService.estAccessiblePourChef("c1", "inconnue")).toBe(
      false,
    );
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
    expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
  });

  it("refuse l'Étape 1 tant que l'Allume-feu n'est pas validé", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);

    const result = await EtapeService.autoValiderJalon("c1", "e1");

    expect(result.success).toBe(false);
    expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
  });

  it("valide l'Allume-feu en auto-déclaré (valideeParId null) pour un chef qui débute", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([] as never);
    db.chefEtapeStatut.upsert.mockResolvedValue({} as never);

    const result = await EtapeService.autoValiderJalon("c1", "af");

    expect(result.success).toBe(true);
    expect(db.chefEtapeStatut.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          statut: "VALIDE",
          valideeParId: null,
        }),
      }),
    );
  });

  it("refuse le jalon Servir tant qu'aucune spécialité n'est validée", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
    ] as never);

    const result = await EtapeService.autoValiderJalon("c1", "servir");

    expect(result.success).toBe(false);
    expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
  });

  it("valide le jalon Servir dès qu'une spécialité est validée", async () => {
    db.etape.findMany.mockResolvedValue(catalogue as never);
    db.chefEtapeStatut.findMany.mockResolvedValue([
      { etapeId: "af" },
      { etapeId: "e1" },
      { etapeId: "b1" },
    ] as never);
    db.chefEtapeStatut.upsert.mockResolvedValue({} as never);

    const result = await EtapeService.autoValiderJalon("c1", "servir");

    expect(result.success).toBe(true);
    expect(db.chefEtapeStatut.upsert).toHaveBeenCalled();
  });
});

describe("EtapeService.estDossierComplet", () => {
  beforeEach(() => {
    db.objectif.groupBy.mockResolvedValue([
      { type: "COMPETENCE", _count: { id: 1 } },
      { type: "REALISATION", _count: { id: 1 } },
    ] as never);
  });

  it("exige pour l'étape 3 des compétences validées par la commission", async () => {
    db.etape.findUnique.mockResolvedValue({ niveau: 3 } as never);
    db.justification.findMany.mockResolvedValue([
      { chefId: "c1", objectif: { type: "COMPETENCE" } },
      { chefId: "c1", objectif: { type: "REALISATION" } },
    ] as never);

    expect(await EtapeService.estDossierComplet("c1", "e3")).toBe(true);
    expect(db.justification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { statut: "VALIDEE", objectif: { type: "COMPETENCE" } },
          ]),
        }),
      }),
    );
  });

  it("considère incomplet un dossier auquel il manque une réalisation", async () => {
    db.etape.findUnique.mockResolvedValue({ niveau: 2 } as never);
    db.justification.findMany.mockResolvedValue([
      { chefId: "c1", objectif: { type: "COMPETENCE" } },
    ] as never);

    expect(await EtapeService.estDossierComplet("c1", "e1")).toBe(false);
  });
});

describe("validation d'une étape", () => {
  const justificationsCompletes = [
    { chefId: "c1", objectif: { type: "REALISATION" } },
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
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
      expect(prevenirDe).not.toHaveBeenCalled();
    });

    it("ADR-0006 ligne 6 : valide un dossier complet et prévient le chef par notification et par email", async () => {
      const result = await EtapeService.validerEtape3(validation);

      expect(result.success).toBe(true);
      expect(db.chefEtapeStatut.upsert).toHaveBeenCalled();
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
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
    });

    it("ADR-0001 ligne 16 : laisse un admin valider sa propre étape, pour essayer l'app de bout en bout", async () => {
      db.user.findUnique.mockResolvedValue({ id: "admin1" } as never);
      db.justification.findMany.mockResolvedValue([
        { chefId: "admin1", objectif: { type: "REALISATION" } },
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
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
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
        expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
      },
    );

    it("refuse une étape 2", async () => {
      etapeEnBase("ETAPE2", true);

      const result = await EtapeService.validerEtape3({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(false);
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
    });
  });

  describe("EtapeService.validerEtape2", () => {
    const validation = {
      chefId: "c1",
      etapeId: "e1",
      valideur: { id: "ref1", role: "REFERENT" as const },
    };

    beforeEach(() => etapeEnBase("ETAPE2", true));

    it("laisse le référent assigné valider un dossier complet et prévient le chef", async () => {
      const result = await EtapeService.validerEtape2(validation);

      expect(result.success).toBe(true);
      expect(db.chefEtapeStatut.upsert).toHaveBeenCalled();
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
      expect(db.chefEtapeStatut.upsert).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining("ETAPE_VALIDEE, chef c1, étape e1"),
        panne,
      );
    });

    it("refuse un dossier incomplet", async () => {
      db.justification.findMany.mockResolvedValue([] as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result.success).toBe(false);
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
    });

    it("refuse un référent non assigné", async () => {
      etapeEnBase("ETAPE2", false);

      const result = await EtapeService.validerEtape2(validation);

      expect(result).toEqual({
        success: false,
        error: messageRefusValidation("ETAPE2"),
      });
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
    });

    it("laisse un admin valider une étape 2 sans assignation", async () => {
      etapeEnBase("ETAPE2", false);

      const result = await EtapeService.validerEtape2({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(true);
    });

    it("exige une assignation de la commission sur une étape 2", async () => {
      etapeEnBase("ETAPE2", false);

      const result = await EtapeService.validerEtape2({
        ...validation,
        valideur: { id: "cf1", role: "COMMISSION_FORMATION" },
      });

      expect(result.success).toBe(false);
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
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
    });

    it("ADR-0001 ligne 16 : laisse un admin valider sa propre étape 2", async () => {
      etapeEnBase("ETAPE2", false);
      db.user.findUnique.mockResolvedValue({ id: "admin1" } as never);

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
        expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
      },
    );

    it("refuse une étape 3, même à un admin", async () => {
      etapeEnBase("ETAPE3", false);

      const result = await EtapeService.validerEtape2({
        ...validation,
        valideur: { id: "admin1", role: "ADMIN" },
      });

      expect(result.success).toBe(false);
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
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
      expect(db.chefEtapeStatut.upsert).not.toHaveBeenCalled();
    });

    it("refuse un chef inexistant", async () => {
      db.user.findUnique.mockResolvedValue(null as never);

      const result = await EtapeService.validerEtape2(validation);

      expect(result.success).toBe(false);
    });
  });
});
