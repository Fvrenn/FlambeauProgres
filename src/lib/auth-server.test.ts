import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const cookiesCourants = vi.hoisted(() => ({
  valeur: [] as { name: string; value: string }[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => cookiesCourants.valeur }),
}));

vi.mock("next/navigation", () => ({
  redirect: (adresse: string) => {
    throw new Error(`REDIRECTION:${adresse}`);
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() } },
}));

vi.mock("@/services/wp-progression.service", () => ({
  WpProgressionService: { synchroniserSiNecessaire: vi.fn() },
}));

vi.mock("@/services/acces.service", () => ({
  etapesSuivies: vi.fn(),
}));

import { ROUTE_NON_MEMBRE } from "@/config/navigation";
import { getUser } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { etapesSuivies } from "@/services/acces.service";
import { WpProgressionService } from "@/services/wp-progression.service";

const db = vi.mocked(prisma, true);
const suivies = vi.mocked(etapesSuivies);
const synchroniser = vi.mocked(WpProgressionService.synchroniserSiNecessaire);
const fetchSimule = vi.fn();
const MAINTENANT = new Date("2026-12-02T12:00:00.000Z");
const IL_Y_A_UNE_HEURE = new Date("2026-12-02T11:00:00.000Z");
const IL_Y_A_UN_JOUR = new Date("2026-12-01T12:00:00.000Z");

const wpMarie = {
  id: 7,
  nickname: "marie",
  first_name: "Marie",
  last_name: "Martin",
  email: "marie@neuf.fr",
  avatar_url: "https://plateforme.test/marie.png",
  group: "Groupe Saint-Michel",
  fonction: [],
  progression: [{ value: "101", label: "--- Découvrir" }],
};

const compteMarie = {
  id: "u1",
  wpUserId: 7,
  email: "marie@neuf.fr",
  name: "Marie Martin",
  image: "https://plateforme.test/marie.png",
  role: "REFERENT",
  groupe: "Groupe Saint-Michel",
  wpProgressionSyncAt: null,
  emailPlateformeEnConflit: null as string | null,
  derniereConnexionAt: IL_Y_A_UNE_HEURE as Date | null,
};

let numeroSession = 0;

function connecterAvec(wp: object) {
  numeroSession += 1;
  cookiesCourants.valeur = [
    { name: "wordpress_logged_in_abc", value: `session-${numeroSession}` },
  ];
  fetchSimule.mockResolvedValue({ ok: true, json: async () => wp });
}

function baseAvec(compte: typeof compteMarie) {
  db.user.findUnique.mockResolvedValue(compte as never);
}

function aucuneEcritureSurLesComptes() {
  expect(db.user.create).not.toHaveBeenCalled();
  expect(db.user.update).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(MAINTENANT);
  vi.stubGlobal("fetch", fetchSimule);
  suivies.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getUser", () => {
  it("ADR-0001 ligne 21 : joint au compte les étapes que l'acteur suit (ADR-0001)", async () => {
    const etape = { id: "e1", name: "Pionnier", image_src: null };

    connecterAvec(wpMarie);
    baseAvec(compteMarie);
    suivies.mockResolvedValue([etape]);

    expect(await getUser()).toEqual(
      expect.objectContaining({ id: "u1", etapesReferent: [etape] }),
    );
    expect(suivies).toHaveBeenCalledWith(expect.objectContaining({ id: "u1" }));
  });

  it("joint au compte le profil de la plateforme, sans en faire un champ de la base", async () => {
    connecterAvec(wpMarie);
    baseAvec(compteMarie);

    const user = await getUser();

    expect(user?.wp).toEqual(
      expect.objectContaining({ group: "Groupe Saint-Michel" }),
    );
  });

  it("ne renvoie à l'application que les champs de la session, jamais la ligne entière de la base", async () => {
    connecterAvec(wpMarie);
    db.user.findUnique.mockImplementation((async ({
      where,
    }: {
      where: { wpUserId?: number };
    }) =>
      where.wpUserId
        ? {
            ...compteMarie,
            email: "marie@ancien.fr",
            emailPlateformeEnConflit: "marie@neuf.fr",
            createdAt: new Date(),
            updatedAt: new Date(),
          }
        : { id: "u2" }) as never);

    const user = await getUser();

    expect(Object.keys(user ?? {}).sort()).toEqual([
      "accueilTermineAt",
      "email",
      "etapesReferent",
      "groupe",
      "id",
      "image",
      "name",
      "role",
      "wp",
    ]);
  });

  it("synchronise la progression de la plateforme après avoir réconcilié le compte", async () => {
    connecterAvec(wpMarie);
    baseAvec(compteMarie);

    await getUser();

    expect(synchroniser).toHaveBeenCalledWith({
      chefId: "u1",
      entries: [{ value: "101", label: "--- Découvrir" }],
      dernierSync: null,
    });
  });

  it("ne synchronise rien quand la plateforme ne donne aucune liste de progression", async () => {
    connecterAvec({ ...wpMarie, progression: undefined });
    baseAvec(compteMarie);

    await getUser();

    expect(synchroniser).not.toHaveBeenCalled();
  });

  it("ADR-0003 ligne 4 : un rôle changé dans /admin/users est effectif à la requête suivante, puisque getUser relit la ligne", async () => {
    connecterAvec(wpMarie);
    baseAvec({ ...compteMarie, role: "REFERENT" });
    expect((await getUser())?.role).toBe("REFERENT");

    baseAvec({ ...compteMarie, role: "ADMIN" });

    expect((await getUser())?.role).toBe("ADMIN");
  });

  it("ADR-0008 ligne 7 : un non-membre est renvoyé vers /non-membre avant tout accès à la base", async () => {
    connecterAvec(wpMarie);
    fetchSimule.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: "flbx_not_member" }),
    });

    await expect(getUser()).rejects.toThrow(`REDIRECTION:${ROUTE_NON_MEMBRE}`);

    expect(db.user.findUnique).not.toHaveBeenCalled();
    aucuneEcritureSurLesComptes();
    expect(synchroniser).not.toHaveBeenCalled();
  });

  it("ADR-0008 ligne 19 : de bout en bout, une personne qui reprend l'adresse d'un administrateur reste chef et ne devient pas cet administrateur", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    connecterAvec({ ...wpMarie, id: 20 });
    db.user.findUnique.mockImplementation((async ({
      where,
    }: {
      where: { wpUserId?: number };
    }) =>
      where.wpUserId
        ? null
        : { id: "q1", wpUserId: 9, role: "ADMIN" }) as never);
    db.user.create.mockImplementation((async ({ data }: { data: object }) => ({
      id: "nouveau",
      role: "CHEF",
      wpProgressionSyncAt: null,
      emailPlateformeEnConflit: null,
      derniereConnexionAt: null,
      ...data,
    })) as never);

    const user = await getUser();

    expect(user).toEqual(
      expect.objectContaining({ id: "nouveau", role: "CHEF" }),
    );
    expect(db.user.create.mock.calls[0][0].data).not.toHaveProperty("role");
    expect(db.user.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ email: "attente-20@email-provisoire.invalid" }),
    );
    expect(db.user.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "q1" } }),
    );
  });

  it("ADR-0008 ligne 8 : sans session, aucun utilisateur et aucune écriture", async () => {
    cookiesCourants.valeur = [];

    expect(await getUser()).toBeUndefined();

    expect(db.user.findUnique).not.toHaveBeenCalled();
    aucuneEcritureSurLesComptes();
    expect(synchroniser).not.toHaveBeenCalled();
    expect(suivies).not.toHaveBeenCalled();
  });
});

describe("getUser - dernière connexion (alerte « pas vu depuis »)", () => {
  it("ADR-0008 ligne 26 : note la première connexion d'une personne, quand aucune n'est enregistrée", async () => {
    connecterAvec(wpMarie);
    baseAvec({ ...compteMarie, derniereConnexionAt: null });

    await getUser();

    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { derniereConnexionAt: MAINTENANT },
    });
  });

  it("ADR-0008 ligne 26 : ne la note qu'une fois par jour : une connexion d'il y a une heure n'est pas réécrite", async () => {
    connecterAvec(wpMarie);
    baseAvec({ ...compteMarie, derniereConnexionAt: IL_Y_A_UNE_HEURE });

    await getUser();

    aucuneEcritureSurLesComptes();
  });

  it("ADR-0008 ligne 26 : la note de nouveau dès que vingt-quatre heures se sont écoulées", async () => {
    connecterAvec(wpMarie);
    baseAvec({ ...compteMarie, derniereConnexionAt: IL_Y_A_UN_JOUR });

    await getUser();

    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { derniereConnexionAt: MAINTENANT },
    });
  });

  it("ADR-0008 ligne 26 : ne note rien sans session", async () => {
    cookiesCourants.valeur = [];

    await getUser();

    aucuneEcritureSurLesComptes();
  });

  it("ADR-0008 ligne 26 : ne note rien pour un non-membre, renvoyé avant tout accès à la base", async () => {
    connecterAvec(wpMarie);
    fetchSimule.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: "flbx_not_member" }),
    });

    await expect(getUser()).rejects.toThrow(`REDIRECTION:${ROUTE_NON_MEMBRE}`);

    aucuneEcritureSurLesComptes();
  });

  it("ADR-0008 ligne 26 : une panne d'écriture de la connexion ne fait pas échouer la requête, et se journalise", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});

    connecterAvec(wpMarie);
    baseAvec({ ...compteMarie, derniereConnexionAt: null });
    db.user.update.mockRejectedValue(new Error("connexion perdue"));

    const user = await getUser();

    expect(user).toEqual(expect.objectContaining({ id: "u1" }));
    expect(journal).toHaveBeenCalledTimes(1);
    expect(journal.mock.calls[0]).toEqual(
      expect.arrayContaining([expect.objectContaining({ compteId: "u1" })]),
    );
  });
});
