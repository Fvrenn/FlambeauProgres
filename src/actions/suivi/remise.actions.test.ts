import type { UserRole } from "@prisma/client";

import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/suivi.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/suivi.service")>()),
  SuiviService: {
    marquerRemis: vi.fn(),
    retirerDeRemise: vi.fn(),
    supprimerRemise: vi.fn(),
  },
}));

import { verifierRevalidation } from "../../../test/ecrans-revalides";

import {
  marquerEcussonsRemis,
  retirerEcussonDeRemise,
  supprimerRemise,
} from "./remise.actions";

import { ouvrirSession } from "@/lib/auth-server";
import {
  MESSAGE_ECUSSONS_PLUS_A_REMETTRE,
  MESSAGE_REMISE_INTROUVABLE,
  SuiviService,
} from "@/services/suivi.service";

const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };
const PANNE = { success: false, error: "Erreur serveur" };
const REMISE_ENREGISTREE = {
  success: true as const,
  data: { remiseId: "r1", nombre: 2 },
};

const ROLES_SANS_GESTION: UserRole[] = [
  "CHEF",
  "REFERENT",
  "COMMISSION_FORMATION",
];
const ROLES_DE_GESTION: UserRole[] = ["ADMIN", "COORDINATEUR_NATIONAL"];

function session(role: UserRole) {
  vi.mocked(ouvrirSession).mockResolvedValue({
    id: "u1",
    name: "Alex",
    email: "alex@exemple.fr",
    role,
  } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  session("COORDINATEUR_NATIONAL");
});

describe("marquerEcussonsRemis", () => {
  const nouvelleRemise = {
    statutIds: ["s1", "s2"],
    remise: { nom: "Grand rassemblement", date: "2026-12-05" },
  };

  it.each(ROLES_SANS_GESTION)(
    "refuse %s, sans appeler le service ni rien revalider",
    async (role) => {
      session(role);

      expect(await marquerEcussonsRemis(nouvelleRemise)).toEqual(REFUS_DE_ROLE);
      expect(SuiviService.marquerRemis).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("refuse quand la session manque", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await marquerEcussonsRemis(nouvelleRemise)).toEqual(REFUS_DE_ROLE);
  });

  it.each([
    ["aucun écusson", { ...nouvelleRemise, statutIds: [] }],
    [
      "plus de 500 écussons",
      {
        ...nouvelleRemise,
        statutIds: Array.from({ length: 501 }, (_, i) => `s${i}`),
      },
    ],
    ["un identifiant vide", { ...nouvelleRemise, statutIds: [""] }],
    [
      "un nom d'un seul caractère",
      { ...nouvelleRemise, remise: { nom: "A", date: "2026-12-05" } },
    ],
    [
      "un nom de plus de 120 caractères",
      {
        ...nouvelleRemise,
        remise: { nom: "A".repeat(121), date: "2026-12-05" },
      },
    ],
    [
      "une date qui n'en est pas une",
      { ...nouvelleRemise, remise: { nom: "Rassemblement", date: "demain" } },
    ],
  ])("refuse %s", async (_cas, saisie) => {
    expect(await marquerEcussonsRemis(saisie)).toEqual(REFUS_DE_DONNEES);
    expect(SuiviService.marquerRemis).not.toHaveBeenCalled();
  });

  it.each(ROLES_DE_GESTION)(
    "laisse %s enregistrer une remise : l'auteur est celui de la session, la date à midi UTC",
    async (role) => {
      session(role);
      vi.mocked(SuiviService.marquerRemis).mockResolvedValue(
        REMISE_ENREGISTREE,
      );

      expect(await marquerEcussonsRemis(nouvelleRemise)).toEqual(
        REMISE_ENREGISTREE,
      );
      expect(SuiviService.marquerRemis).toHaveBeenCalledWith({
        statutIds: ["s1", "s2"],
        remise: {
          nom: "Grand rassemblement",
          date: new Date("2026-12-05T12:00:00Z"),
        },
        auteurId: "u1",
      });
      verifierRevalidation("ecusson-remis");
    },
  );

  it("accepte l'ajout à une remise existante", async () => {
    vi.mocked(SuiviService.marquerRemis).mockResolvedValue(REMISE_ENREGISTREE);

    await marquerEcussonsRemis({
      statutIds: ["s1"],
      remise: { remiseId: "r1" },
    });

    expect(SuiviService.marquerRemis).toHaveBeenCalledWith({
      statutIds: ["s1"],
      remise: { remiseId: "r1" },
      auteurId: "u1",
    });
  });

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(SuiviService.marquerRemis).mockResolvedValue({
      success: false,
      error: MESSAGE_ECUSSONS_PLUS_A_REMETTRE,
    });

    expect(await marquerEcussonsRemis(nouvelleRemise)).toEqual({
      success: false,
      error: MESSAGE_ECUSSONS_PLUS_A_REMETTRE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("répond par une erreur serveur quand le service lève", async () => {
    vi.mocked(SuiviService.marquerRemis).mockRejectedValue(
      new Error("panne de base"),
    );

    expect(await marquerEcussonsRemis(nouvelleRemise)).toEqual(PANNE);
  });
});

describe.each([
  {
    nom: "retirerEcussonDeRemise",
    action: retirerEcussonDeRemise,
    operation: () => SuiviService.retirerDeRemise,
  },
  {
    nom: "supprimerRemise",
    action: supprimerRemise,
    operation: () => SuiviService.supprimerRemise,
  },
])("$nom", ({ action, operation }) => {
  it.each(ROLES_SANS_GESTION)(
    "refuse %s, sans appeler le service ni rien revalider",
    async (role) => {
      session(role);

      expect(await action("x1")).toEqual(REFUS_DE_ROLE);
      expect(operation()).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("refuse quand la session manque", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await action("x1")).toEqual(REFUS_DE_ROLE);
  });

  it("refuse un identifiant vide", async () => {
    expect(await action("")).toEqual(REFUS_DE_DONNEES);
    expect(operation()).not.toHaveBeenCalled();
  });

  it.each(ROLES_DE_GESTION)(
    "laisse %s modifier une remise, puis revalide",
    async (role) => {
      session(role);
      vi.mocked(operation()).mockResolvedValue({ success: true });

      expect(await action("x1")).toEqual({ success: true });
      expect(operation()).toHaveBeenCalledWith("x1");
      verifierRevalidation("ecusson-remis");
    },
  );

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(operation()).mockResolvedValue({
      success: false,
      error: MESSAGE_REMISE_INTROUVABLE,
    });

    expect(await action("x1")).toEqual({
      success: false,
      error: MESSAGE_REMISE_INTROUVABLE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("répond par une erreur serveur quand le service lève", async () => {
    vi.mocked(operation()).mockRejectedValue(new Error("panne de base"));

    expect(await action("x1")).toEqual(PANNE);
  });
});
