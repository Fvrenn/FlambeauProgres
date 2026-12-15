import type { UserRole } from "@prisma/client";

import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/services/accueil.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/accueil.service")>()),
  AccueilService: { terminer: vi.fn(), passer: vi.fn() },
}));

import { verifierRevalidation } from "../../../test/ecrans-revalides";

import { passerAccueil, terminerAccueil } from "./accueil.actions";

import { ouvrirSession } from "@/lib/auth-server";
import {
  AccueilService,
  MESSAGE_GROUPE_INCONNU,
} from "@/services/accueil.service";

const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };
const PANNE = { success: false, error: "Erreur serveur" };

const TOUS_LES_ROLES: UserRole[] = [
  "CHEF",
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
  vi.spyOn(console, "error").mockImplementation(() => {});
  session("CHEF");
});

describe("terminerAccueil", () => {
  const reponses = { etapeIds: ["e1", "e2"], groupe: "12" };

  it("refuse quand la session manque, sans appeler le service", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await terminerAccueil(reponses)).toEqual(REFUS_DE_ROLE);
    expect(AccueilService.terminer).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["un identifiant d'étape vide", { etapeIds: [""], groupe: null }],
    [
      "plus de 100 étapes",
      {
        etapeIds: Array.from({ length: 101 }, (_, i) => `e${i}`),
        groupe: null,
      },
    ],
    ["un groupe qui n'est pas un nombre", { etapeIds: null, groupe: "BARR" }],
  ])("refuse %s", async (_cas, saisie) => {
    expect(await terminerAccueil(saisie)).toEqual(REFUS_DE_DONNEES);
    expect(AccueilService.terminer).not.toHaveBeenCalled();
  });

  it.each(TOUS_LES_ROLES)(
    "laisse %s terminer son accueil : le service reçoit l'identifiant de la session",
    async (role) => {
      session(role);
      vi.mocked(AccueilService.terminer).mockResolvedValue({ success: true });

      expect(await terminerAccueil(reponses)).toEqual({ success: true });
      expect(AccueilService.terminer).toHaveBeenCalledWith("u1", reponses);
      verifierRevalidation("accueil-termine");
    },
  );

  it("accepte de ne rien changer : ni étapes ni groupe", async () => {
    vi.mocked(AccueilService.terminer).mockResolvedValue({ success: true });

    await terminerAccueil({ etapeIds: null, groupe: null });

    expect(AccueilService.terminer).toHaveBeenCalledWith("u1", {
      etapeIds: null,
      groupe: null,
    });
  });

  it("renvoie le refus du service sans rien revalider", async () => {
    vi.mocked(AccueilService.terminer).mockResolvedValue({
      success: false,
      error: MESSAGE_GROUPE_INCONNU,
    });

    expect(await terminerAccueil(reponses)).toEqual({
      success: false,
      error: MESSAGE_GROUPE_INCONNU,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("répond par une erreur serveur quand le service lève", async () => {
    vi.mocked(AccueilService.terminer).mockRejectedValue(
      new Error("plateforme injoignable"),
    );

    expect(await terminerAccueil(reponses)).toEqual(PANNE);
  });
});

describe("passerAccueil", () => {
  it("refuse quand la session manque, sans rien écrire", async () => {
    vi.mocked(ouvrirSession).mockResolvedValue(null as never);

    expect(await passerAccueil()).toEqual(REFUS_DE_ROLE);
    expect(AccueilService.passer).not.toHaveBeenCalled();
  });

  it.each(TOUS_LES_ROLES)(
    "laisse %s passer son accueil : seul son propre compte est touché",
    async (role) => {
      session(role);
      vi.mocked(AccueilService.passer).mockResolvedValue(undefined);

      expect(await passerAccueil()).toEqual({ success: true });
      expect(AccueilService.passer).toHaveBeenCalledWith("u1");
      verifierRevalidation("accueil-termine");
    },
  );

  it("répond par une erreur serveur quand le service lève, sans revalider", async () => {
    vi.mocked(AccueilService.passer).mockRejectedValue(
      new Error("panne de base"),
    );

    expect(await passerAccueil()).toEqual(PANNE);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
