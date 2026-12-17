import type { Ecriture } from "@/lib/revalidation";

import { revalidatePath } from "next/cache";
import { describe, it, expect, vi, beforeEach } from "vitest";

import { session } from "../../../../../test/session";
import { verifierRevalidation } from "../../../../../test/ecrans-revalides";

vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/services/etape-admin.service", () => ({
  EtapeAdminService: {
    create: vi.fn(),
    update: vi.fn(),
    updateCouleur: vi.fn(),
  },
}));
vi.mock("@/services/etape-icone.service", () => ({ EtapeIconeService: {} }));
vi.mock("@/services/objectif.service", () => ({
  ObjectifService: { create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock("@/services/formation.service", () => ({
  FormationService: { create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock("@/services/assignation.service", () => ({
  AssignationService: { assign: vi.fn(), remove: vi.fn() },
}));
vi.mock("@/services/user.service", () => ({
  UserService: { updateRole: vi.fn() },
}));

import {
  assignReferentToEtape,
  removeReferentFromEtape,
} from "./assignation.actions";
import { createEtape, updateEtape, updateEtapeEcusson } from "./etape.actions";
import {
  createFormation,
  deleteFormation,
  updateFormation,
} from "./formation.actions";
import {
  createObjectif,
  deleteObjectif,
  updateObjectif,
} from "./objectif.actions";
import { updateUserRole } from "./user.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { AssignationService } from "@/services/assignation.service";
import { EtapeAdminService } from "@/services/etape-admin.service";
import { FormationService } from "@/services/formation.service";
import { ObjectifService } from "@/services/objectif.service";
import { UserService } from "@/services/user.service";

const sessions = vi.mocked(ouvrirSession);

const REFUS = { success: false, error: "Non autorisé" };

const ETAPE = {
  number: "2.1",
  name: "Pionnier",
  description: "Une étape",
  ordre: 1,
};
const OBJECTIF = {
  code: "C1",
  description: "Animer un jeu",
  type: "COMPETENCE" as const,
  fichiersRequis: false,
  texteRequis: true,
};
const FORMATION = {
  titre: "Camp",
  imageUrl: "https://exemple.fr/image.png",
  lien: "https://exemple.fr",
};

type Action = {
  ecriture: Ecriture;
  nom: string;
  appeler: () => Promise<unknown>;
  service: () => ReturnType<typeof vi.fn>;
};

const ACTIONS: Action[] = [
  {
    nom: "createEtape",
    ecriture: "etape-modifiee",
    appeler: () => createEtape({ ...ETAPE, objectifs: [OBJECTIF] }),
    service: () => vi.mocked(EtapeAdminService.create),
  },
  {
    nom: "updateEtape",
    ecriture: "etape-modifiee",
    appeler: () => updateEtape("e1", ETAPE),
    service: () => vi.mocked(EtapeAdminService.update),
  },
  {
    nom: "updateEtapeEcusson",
    ecriture: "etape-modifiee",
    appeler: () => updateEtapeEcusson("e1", "#000000"),
    service: () => vi.mocked(EtapeAdminService.updateCouleur),
  },
  {
    nom: "createObjectif",
    ecriture: "objectif-modifie",
    appeler: () => createObjectif("e1", OBJECTIF),
    service: () => vi.mocked(ObjectifService.create),
  },
  {
    nom: "updateObjectif",
    ecriture: "objectif-modifie",
    appeler: () => updateObjectif("o1", OBJECTIF),
    service: () => vi.mocked(ObjectifService.update),
  },
  {
    nom: "deleteObjectif",
    ecriture: "objectif-modifie",
    appeler: () => deleteObjectif("o1"),
    service: () => vi.mocked(ObjectifService.remove),
  },
  {
    nom: "createFormation",
    ecriture: "formation-modifiee",
    appeler: () => createFormation(FORMATION),
    service: () => vi.mocked(FormationService.create),
  },
  {
    nom: "updateFormation",
    ecriture: "formation-modifiee",
    appeler: () => updateFormation("f1", FORMATION),
    service: () => vi.mocked(FormationService.update),
  },
  {
    nom: "deleteFormation",
    ecriture: "formation-modifiee",
    appeler: () => deleteFormation("f1"),
    service: () => vi.mocked(FormationService.remove),
  },
  {
    nom: "assignReferentToEtape",
    ecriture: "assignation-modifiee",
    appeler: () => assignReferentToEtape("r1", "e1"),
    service: () => vi.mocked(AssignationService.assign),
  },
  {
    nom: "removeReferentFromEtape",
    ecriture: "assignation-modifiee",
    appeler: () => removeReferentFromEtape("r1", "e1"),
    service: () => vi.mocked(AssignationService.remove),
  },
  {
    nom: "updateUserRole",
    ecriture: "role-modifie",
    appeler: () => updateUserRole("u1", "REFERENT"),
    service: () => vi.mocked(UserService.updateRole),
  },
];

const ACTIONS_NOMMEES = ACTIONS.map((action) => [action.nom, action] as const);

const ROLES_REFUSES = ["COORDINATEUR_NATIONAL", "REFERENT", "CHEF"] as const;
const ROLES_ACCEPTES = ["COMMISSION_FORMATION", "ADMIN"] as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(AssignationService.assign).mockResolvedValue({ success: true });
  vi.mocked(AssignationService.remove).mockResolvedValue({ success: true });
  vi.mocked(ObjectifService.remove).mockResolvedValue({ success: true });
  vi.mocked(UserService.updateRole).mockResolvedValue({ success: true });
  vi.mocked(EtapeAdminService.create).mockResolvedValue({ id: "e1" });
});

describe("actions de /admin — qui peut les appeler (ADR-0005, ligne 35)", () => {
  it.each(
    ACTIONS_NOMMEES.flatMap(([nom, action]) =>
      ROLES_ACCEPTES.map((role) => [nom, role, action] as const),
    ),
  )(
    "ADR-0005 ligne 35 : %s va jusqu'au service pour le rôle %s",
    async (_nom, role, action) => {
      session(role);

      expect(await action.appeler()).toEqual({ success: true });
      verifierRevalidation(action.ecriture);
      expect(action.service()).toHaveBeenCalledTimes(1);
    },
  );

  it.each(
    ACTIONS_NOMMEES.flatMap(([nom, action]) =>
      ROLES_REFUSES.map((role) => [nom, role, action] as const),
    ),
  )(
    "ADR-0005 ligne 35 : %s refuse le rôle %s avec « Non autorisé », sans appeler le service",
    async (_nom, role, action) => {
      session(role);

      expect(await action.appeler()).toEqual(REFUS);
      expect(action.service()).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each(ACTIONS_NOMMEES)(
    "ADR-0005 ligne 35 : %s refuse une personne non connectée",
    async (_nom, action) => {
      sessions.mockResolvedValue(undefined);

      expect(await action.appeler()).toEqual(REFUS);
      expect(action.service()).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each([
    { ordre: 0 },
    { ordre: 1.5 },
    { description: "" },
    { name: "x".repeat(121) },
  ])("rejette les informations invalides %o", async (champs) => {
    session("ADMIN");
    expect(await updateEtape("e1", { ...ETAPE, ...champs })).toEqual({
      success: false,
      error: "Données invalides",
    });
    expect(EtapeAdminService.update).not.toHaveBeenCalled();
  });

  it("ne transmet que les informations modifiables de l'étape et normalise wpValue", async () => {
    session("ADMIN");
    const saisie = {
      ...ETAPE,
      wpValue: "  ",
      objectifs: [OBJECTIF],
      id: "autre",
      actif: false,
    };

    expect(await updateEtape("e1", saisie)).toEqual({ success: true });
    expect(EtapeAdminService.update).toHaveBeenCalledWith("e1", {
      ...ETAPE,
      wpValue: null,
    });
    verifierRevalidation("etape-modifiee");
  });

  it("conserve le motif en cas de panne sans revalider", async () => {
    session("ADMIN");
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.mocked(FormationService.remove).mockRejectedValue(new Error("panne"));
    try {
      expect(await deleteFormation("f1")).toEqual({
        success: false,
        error: "Échec de la suppression de la carte",
      });
      expect(revalidatePath).not.toHaveBeenCalled();
    } finally {
      journal.mockRestore();
    }
  });

  it("ADR-0005 ligne 37 : la commission supprime un objectif, l'action va jusqu'au service", async () => {
    session("COMMISSION_FORMATION");

    expect(await deleteObjectif("o1")).toEqual({ success: true });
    expect(ObjectifService.remove).toHaveBeenCalledWith("o1");
  });

  it("ADR-0005 ligne 36 : l'action renvoie tel quel le refus du service pour un objectif qui a des justifications", async () => {
    session("ADMIN");
    vi.mocked(ObjectifService.remove).mockResolvedValue({
      success: false,
      error: "motif du service",
    });

    expect(await deleteObjectif("o1")).toEqual({
      success: false,
      error: "motif du service",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
