import type { UserRole } from "@prisma/client";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/validation-etape.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/services/validation-etape.service")
  >()),
  validerEtape2PourChef: vi.fn(),
  validerEtape3PourChef: vi.fn(),
  autoValiderJalon: vi.fn(),
}));

import { verifierRevalidation } from "../../../test/ecrans-revalides";

import { validerEtape2, validerEtape3, validerJalon } from "./etape.actions";

import { ouvrirSession } from "@/lib/auth-server";
import { lienRetourDossier } from "@/lib/espaces-suivi";
import { MESSAGE_DOSSIER_INCOMPLET } from "@/lib/justification";
import {
  MESSAGE_JALON_INTROUVABLE,
  autoValiderJalon,
  validerEtape2PourChef,
  validerEtape3PourChef,
} from "@/services/validation-etape.service";

const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };
const PANNE = { success: false, error: "Erreur serveur" };

const ROLES_ENCADRANT: UserRole[] = [
  "REFERENT",
  "ADMIN",
  "COMMISSION_FORMATION",
  "COORDINATEUR_NATIONAL",
];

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
  vi.mocked(redirect).mockImplementation(() => {
    throw new Error("NEXT_REDIRECT");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  session("REFERENT");
});

describe.each([
  {
    nom: "validerEtape2",
    action: validerEtape2,
    service: validerEtape2PourChef,
    espace: "referent" as const,
  },
  {
    nom: "validerEtape3",
    action: validerEtape3,
    service: validerEtape3PourChef,
    espace: "coordination" as const,
  },
])("$nom", ({ action, service, espace }) => {
  it("refuse un chef, sans appeler le service ni rien revalider", async () => {
    session("CHEF");

    expect(await action("c1", "e1")).toEqual(REFUS_DE_ROLE);
    expect(service).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("refuse quand la session manque", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await action("c1", "e1")).toEqual(REFUS_DE_ROLE);
    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    ["chefId", "", "e1"],
    ["etapeId", "c1", ""],
  ])("refuse un %s vide", async (_champ, chefId, etapeId) => {
    expect(await action(chefId, etapeId)).toEqual(REFUS_DE_DONNEES);
    expect(service).not.toHaveBeenCalled();
  });

  it.each(ROLES_ENCADRANT)(
    "laisse %s valider : le valideur passé au service est celui de la session",
    async (role) => {
      session(role);
      vi.mocked(service).mockResolvedValue({ success: true });

      await expect(action("c1", "e1")).rejects.toThrow("NEXT_REDIRECT");

      expect(service).toHaveBeenCalledWith({
        chefId: "c1",
        etapeId: "e1",
        valideur: expect.objectContaining({ id: "u1", role }),
      });
    },
  );

  it("revalide les écrans puis revient au dossier de l'espace du valideur", async () => {
    vi.mocked(service).mockResolvedValue({ success: true });

    await expect(action("c1", "e1")).rejects.toThrow("NEXT_REDIRECT");

    verifierRevalidation("etape-validee");
    expect(redirect).toHaveBeenCalledWith(lienRetourDossier(espace, "e1"));
  });

  it("renvoie le refus du service sans rien revalider ni rediriger", async () => {
    vi.mocked(service).mockResolvedValue({
      success: false,
      error: MESSAGE_DOSSIER_INCOMPLET,
    });

    expect(await action("c1", "e1")).toEqual({
      success: false,
      error: MESSAGE_DOSSIER_INCOMPLET,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("répond par une erreur serveur quand le service lève, sans rediriger", async () => {
    vi.mocked(service).mockRejectedValue(new Error("panne de base"));

    expect(await action("c1", "e1")).toEqual(PANNE);
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("validerJalon", () => {
  it("refuse quand la session manque, sans appeler le service", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await validerJalon("e1")).toEqual(REFUS_DE_ROLE);
    expect(autoValiderJalon).not.toHaveBeenCalled();
  });

  it("refuse un identifiant d'étape vide", async () => {
    expect(await validerJalon("")).toEqual(REFUS_DE_DONNEES);
    expect(autoValiderJalon).not.toHaveBeenCalled();
  });

  it.each<UserRole>(["CHEF", ...ROLES_ENCADRANT])(
    "laisse %s franchir son propre jalon : le service reçoit l'identifiant de la session",
    async (role) => {
      session(role);
      vi.mocked(autoValiderJalon).mockResolvedValue({ success: true });

      expect(await validerJalon("e1")).toEqual({ success: true });
      expect(autoValiderJalon).toHaveBeenCalledWith("u1", "e1");
      verifierRevalidation("jalon-franchi");
    },
  );

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(autoValiderJalon).mockResolvedValue({
      success: false,
      error: MESSAGE_JALON_INTROUVABLE,
    });

    expect(await validerJalon("e1")).toEqual({
      success: false,
      error: MESSAGE_JALON_INTROUVABLE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("répond par une erreur serveur quand le service lève", async () => {
    vi.mocked(autoValiderJalon).mockRejectedValue(new Error("panne de base"));

    expect(await validerJalon("e1")).toEqual(PANNE);
  });
});
