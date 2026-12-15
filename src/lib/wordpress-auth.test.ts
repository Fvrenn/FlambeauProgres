import { describe, it, expect, vi, beforeEach } from "vitest";

const cookiesCourants = vi.hoisted(() => ({
  valeur: [] as { name: string; value: string }[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => cookiesCourants.valeur }),
}));

import {
  fetchWpProgression,
  getSessionWp,
  oublierSessionWp,
} from "@/lib/wordpress-auth";

const reponseWp = (id: number) =>
  ({ ok: true, json: async () => ({ id, progression: [] }) }) as Response;

const fetchSimule = vi.fn();

function connecter(session: string) {
  cookiesCourants.valeur = [
    { name: "wordpress_logged_in_abc", value: session },
  ];
}

beforeEach(() => {
  fetchSimule.mockReset();
  vi.stubGlobal("fetch", fetchSimule);
});

describe("getSessionWp", () => {
  it("n'interroge WordPress qu'une fois pour deux lectures rapprochées", async () => {
    connecter("session-1");
    fetchSimule.mockResolvedValue(reponseWp(1));

    await getSessionWp();
    const seconde = await getSessionWp();

    expect(seconde).toEqual({
      statut: "connecte",
      wp: expect.objectContaining({ id: 1 }),
    });
    expect(fetchSimule).toHaveBeenCalledTimes(1);
  });

  it("garde une entrée séparée par session", async () => {
    connecter("session-2");
    fetchSimule.mockResolvedValue(reponseWp(2));
    await getSessionWp();

    connecter("session-3");
    fetchSimule.mockResolvedValue(reponseWp(3));

    expect(await getSessionWp()).toEqual({
      statut: "connecte",
      wp: expect.objectContaining({ id: 3 }),
    });
    expect(fetchSimule).toHaveBeenCalledTimes(2);
  });

  it("ne mémorise pas une réponse en échec", async () => {
    connecter("session-4");
    fetchSimule.mockResolvedValueOnce({ ok: false } as Response);
    fetchSimule.mockResolvedValueOnce(reponseWp(4));

    expect(await getSessionWp()).toEqual({ statut: "anonyme" });
    expect(await getSessionWp()).toEqual({
      statut: "connecte",
      wp: expect.objectContaining({ id: 4 }),
    });
  });

  it("relit WordPress après avoir oublié la session", async () => {
    connecter("session-5");
    fetchSimule.mockResolvedValue(reponseWp(5));
    await getSessionWp();

    await oublierSessionWp();
    await getSessionWp();

    expect(fetchSimule).toHaveBeenCalledTimes(2);
  });

  it("ne fait aucun appel sans cookie de session WordPress", async () => {
    cookiesCourants.valeur = [];

    expect(await getSessionWp()).toEqual({ statut: "anonyme" });
    expect(fetchSimule).not.toHaveBeenCalled();
  });
});

describe("getSessionWp - réponses de la plateforme", () => {
  it("envoie l'en-tête X-WP-Nonce et ne suit pas les redirections", async () => {
    connecter("session-7");
    fetchSimule.mockResolvedValue(reponseWp(7));

    await getSessionWp();

    const [url, options] = fetchSimule.mock.calls[0];

    expect(url).not.toContain("_wpnonce");
    expect(options.headers["X-WP-Nonce"]).toBe("x");
    expect(options.redirect).toBe("manual");
  });

  it("reconnaît un compte connecté mais non membre de la plateforme", async () => {
    connecter("session-8");
    fetchSimule.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: "flbx_not_member" }),
    } as Response);

    expect(await getSessionWp()).toEqual({ statut: "non-membre" });
  });

  it("traite la redirection vers la connexion comme une absence de session", async () => {
    connecter("session-9");
    fetchSimule.mockResolvedValue({ ok: false, status: 302 } as Response);

    expect(await getSessionWp()).toEqual({ statut: "anonyme" });
  });
});

describe("fetchWpProgression", () => {
  it("lit toujours WordPress en direct, même quand la session est en cache", async () => {
    connecter("session-6");
    fetchSimule.mockResolvedValue(reponseWp(6));
    await getSessionWp();

    await fetchWpProgression();

    expect(fetchSimule).toHaveBeenCalledTimes(2);
  });
});

describe("getSessionWp - panne de la plateforme", () => {
  beforeEach(() => {
    vi.spyOn(console, "error")
      .mockClear()
      .mockImplementation(() => {});
  });

  it("journalise une panne réseau au lieu de la faire passer pour une session absente", async () => {
    connecter("session-10");
    const panne = new Error("délai dépassé");

    fetchSimule.mockRejectedValue(panne);

    expect(await getSessionWp()).toEqual({ statut: "anonyme" });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("session WordPress"),
      panne,
    );
  });

  it("journalise une réponse d'erreur du serveur de la plateforme", async () => {
    connecter("session-11");
    fetchSimule.mockResolvedValue({ ok: false, status: 503 } as Response);

    expect(await getSessionWp()).toEqual({ statut: "anonyme" });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("session WordPress"),
      503,
    );
  });

  it("ne journalise pas une session simplement absente ou expirée", async () => {
    connecter("session-12");
    fetchSimule.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: "rest_not_logged_in" }),
    } as Response);

    expect(await getSessionWp()).toEqual({ statut: "anonyme" });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("relit la plateforme à l'appel suivant après une panne", async () => {
    connecter("session-13");
    fetchSimule.mockRejectedValueOnce(new Error("réseau"));
    fetchSimule.mockResolvedValueOnce(reponseWp(13));

    await getSessionWp();

    expect(await getSessionWp()).toEqual({
      statut: "connecte",
      wp: expect.objectContaining({ id: 13 }),
    });
  });
});
