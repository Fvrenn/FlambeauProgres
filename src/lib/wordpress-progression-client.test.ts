import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/wordpress-auth", () => ({
  appelerProfilWp: vi.fn(),
  getWordpressCookieHeader: vi.fn(),
  oublierSessionWp: vi.fn(),
}));

import {
  pousserGroupeVersWp,
  pousserProgressionVersWp,
} from "@/lib/wordpress-progression-client";
import {
  appelerProfilWp,
  getWordpressCookieHeader,
  oublierSessionWp,
} from "@/lib/wordpress-auth";

const appeler = vi.mocked(appelerProfilWp);
const cookie = vi.mocked(getWordpressCookieHeader);
const oublier = vi.mocked(oublierSessionWp);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("WORDPRESS_PROGRESSION_WRITE", "true");
});

describe("pousserGroupeVersWp", () => {
  it("refuse sans appeler la plateforme quand l'écriture est désactivée, avec un message toujours chaîne", async () => {
    vi.stubEnv("WORDPRESS_PROGRESSION_WRITE", "false");

    const resultat = await pousserGroupeVersWp("12");

    if (resultat.success) {
      throw new Error("Le refus attendu n'a pas eu lieu.");
    }

    const message: string = resultat.error;

    expect(message).toContain("pas encore disponible");
    expect(appeler).not.toHaveBeenCalled();
  });

  it("refuse quand la session WordPress est introuvable", async () => {
    cookie.mockResolvedValue(null);

    expect(await pousserGroupeVersWp("12")).toEqual({
      success: false,
      error: "Session WordPress introuvable.",
    });
  });

  it("refuse en donnant le statut quand la plateforme répond par une erreur", async () => {
    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockResolvedValue({ ok: false, status: 403 } as Response);

    expect(await pousserGroupeVersWp("12")).toEqual({
      success: false,
      error: "La plateforme a refusé la mise à jour (403).",
    });
  });

  it("refuse quand la plateforme est injoignable", async () => {
    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockRejectedValue(new Error("réseau"));

    expect(await pousserGroupeVersWp("12")).toEqual({
      success: false,
      error: "Plateforme injoignable.",
    });
  });

  it("journalise la cause quand la plateforme est injoignable, sans la renvoyer à l'écran", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = new Error("réseau");

    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockRejectedValue(cause);

    expect(await pousserGroupeVersWp("12")).toEqual({
      success: false,
      error: "Plateforme injoignable.",
    });
    expect(journal).toHaveBeenCalledWith(
      expect.stringContaining("Écriture du profil"),
      cause,
    );
  });

  it("ADR-0006 : une écriture réussie reste un succès quand l'oubli de la session en cache échoue, et la cause est journalisée", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = new Error("cache illisible");

    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockResolvedValue({ ok: true } as Response);
    oublier.mockRejectedValue(cause);

    expect(await pousserGroupeVersWp("12")).toEqual({ success: true });
    expect(journal).toHaveBeenCalledTimes(1);
    expect(journal).toHaveBeenCalledWith(
      expect.stringContaining("Session WordPress en cache"),
      cause,
    );
  });

  it("ne tente pas d'oublier la session quand la plateforme refuse l'écriture", async () => {
    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockResolvedValue({ ok: false, status: 403 } as Response);

    await pousserGroupeVersWp("12");

    expect(oublier).not.toHaveBeenCalled();
  });

  it("réussit et oublie la session mise en cache pour relire le profil à jour", async () => {
    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockResolvedValue({ ok: true } as Response);

    expect(await pousserGroupeVersWp("12")).toEqual({ success: true });
    expect(oublier).toHaveBeenCalledTimes(1);
  });
});

describe("pousserProgressionVersWp", () => {
  it("envoie la progression à la plateforme", async () => {
    cookie.mockResolvedValue("wordpress_logged_in=x");
    appeler.mockResolvedValue({ ok: true } as Response);

    await pousserProgressionVersWp(["101"]);

    expect(appeler).toHaveBeenCalledWith(
      "wordpress_logged_in=x",
      expect.objectContaining({
        corps: expect.objectContaining({ progression: expect.anything() }),
      }),
    );
  });
});
