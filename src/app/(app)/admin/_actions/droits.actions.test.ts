import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth-server", () => ({ getUser: vi.fn() }));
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

import { getUser } from "@/lib/auth-server";
import { AssignationService } from "@/services/assignation.service";
import { EtapeAdminService } from "@/services/etape-admin.service";
import { FormationService } from "@/services/formation.service";
import { ObjectifService } from "@/services/objectif.service";
import { UserService } from "@/services/user.service";

const sessions = vi.mocked(getUser);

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
  nom: string;
  appeler: () => Promise<unknown>;
  service: () => ReturnType<typeof vi.fn>;
};

const ACTIONS: Action[] = [
  {
    nom: "createEtape",
    appeler: () => createEtape({ ...ETAPE, objectifs: [OBJECTIF] }),
    service: () => vi.mocked(EtapeAdminService.create),
  },
  {
    nom: "updateEtape",
    appeler: () => updateEtape("e1", ETAPE),
    service: () => vi.mocked(EtapeAdminService.update),
  },
  {
    nom: "updateEtapeEcusson",
    appeler: () => updateEtapeEcusson("e1", "#000000"),
    service: () => vi.mocked(EtapeAdminService.updateCouleur),
  },
  {
    nom: "createObjectif",
    appeler: () => createObjectif("e1", OBJECTIF),
    service: () => vi.mocked(ObjectifService.create),
  },
  {
    nom: "updateObjectif",
    appeler: () => updateObjectif("o1", "e1", OBJECTIF),
    service: () => vi.mocked(ObjectifService.update),
  },
  {
    nom: "deleteObjectif",
    appeler: () => deleteObjectif("o1", "e1"),
    service: () => vi.mocked(ObjectifService.remove),
  },
  {
    nom: "createFormation",
    appeler: () => createFormation(FORMATION),
    service: () => vi.mocked(FormationService.create),
  },
  {
    nom: "updateFormation",
    appeler: () => updateFormation("f1", FORMATION),
    service: () => vi.mocked(FormationService.update),
  },
  {
    nom: "deleteFormation",
    appeler: () => deleteFormation("f1"),
    service: () => vi.mocked(FormationService.remove),
  },
  {
    nom: "assignReferentToEtape",
    appeler: () => assignReferentToEtape("r1", "e1"),
    service: () => vi.mocked(AssignationService.assign),
  },
  {
    nom: "removeReferentFromEtape",
    appeler: () => removeReferentFromEtape("r1", "e1"),
    service: () => vi.mocked(AssignationService.remove),
  },
  {
    nom: "updateUserRole",
    appeler: () => updateUserRole("u1", "REFERENT"),
    service: () => vi.mocked(UserService.updateRole),
  },
];

const ACTIONS_NOMMEES = ACTIONS.map((action) => [action.nom, action] as const);

const ROLES_REFUSES = ["COORDINATEUR_NATIONAL", "REFERENT", "CHEF"] as const;
const ROLES_ACCEPTES = ["COMMISSION_FORMATION", "ADMIN"] as const;

function connecterEn(role: string) {
  sessions.mockResolvedValue({ id: "u9", role } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(AssignationService.assign).mockResolvedValue({ success: true });
  vi.mocked(AssignationService.remove).mockResolvedValue({ success: true });
  vi.mocked(ObjectifService.remove).mockResolvedValue({ success: true });
  vi.mocked(UserService.updateRole).mockResolvedValue({ success: true });
  vi.mocked(EtapeAdminService.create).mockResolvedValue({ id: "e1" } as never);
});

describe("actions de /admin — qui peut les appeler (ADR-0005, ligne 35)", () => {
  it.each(
    ACTIONS_NOMMEES.flatMap(([nom, action]) =>
      ROLES_ACCEPTES.map((role) => [nom, role, action] as const),
    ),
  )(
    "ADR-0005 ligne 35 : %s va jusqu'au service pour le rôle %s",
    async (_nom, role, action) => {
      connecterEn(role);

      expect(await action.appeler()).not.toEqual(REFUS);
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
      connecterEn(role);

      expect(await action.appeler()).toEqual(REFUS);
      expect(action.service()).not.toHaveBeenCalled();
    },
  );

  it.each(ACTIONS_NOMMEES)(
    "ADR-0005 ligne 35 : %s refuse une personne non connectée",
    async (_nom, action) => {
      sessions.mockResolvedValue(undefined as never);

      expect(await action.appeler()).toEqual(REFUS);
      expect(action.service()).not.toHaveBeenCalled();
    },
  );

  it("ADR-0005 ligne 37 : la commission supprime un objectif, l'action va jusqu'au service", async () => {
    connecterEn("COMMISSION_FORMATION");

    expect(await deleteObjectif("o1", "e1")).toEqual({ success: true });
    expect(ObjectifService.remove).toHaveBeenCalledWith("o1");
  });

  it("ADR-0005 ligne 36 : l'action renvoie tel quel le refus du service pour un objectif qui a des justifications", async () => {
    connecterEn("ADMIN");
    vi.mocked(ObjectifService.remove).mockResolvedValue({
      success: false,
      error: "motif du service",
    });

    expect(await deleteObjectif("o1", "e1")).toEqual({
      success: false,
      error: "motif du service",
    });
  });
});
