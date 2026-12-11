import { describe, it, expect, vi, beforeEach } from "vitest";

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
import { ouvrirSession } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { etapesSuivies } from "@/services/acces.service";
import { WpProgressionService } from "@/services/wp-progression.service";

const db = vi.mocked(prisma, true);
const suivies = vi.mocked(etapesSuivies);
const synchroniser = vi.mocked(WpProgressionService.synchroniserSiNecessaire);
const fetchSimule = vi.fn();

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
  vi.stubGlobal("fetch", fetchSimule);
  suivies.mockResolvedValue([]);
});

describe("ouvrirSession", () => {
  it("ADR-0001 ligne 21 : joint au compte les étapes que l'acteur suit (ADR-0001)", async () => {
    const etape = { id: "e1", name: "Pionnier", image_src: null };

    connecterAvec(wpMarie);
    baseAvec(compteMarie);
    suivies.mockResolvedValue([etape]);

    expect(await ouvrirSession()).toEqual(
      expect.objectContaining({ id: "u1", etapesSuivies: [etape] }),
    );
    expect(suivies).toHaveBeenCalledWith(expect.objectContaining({ id: "u1" }));
  });

  it("joint au compte le profil de la plateforme, sans en faire un champ de la base", async () => {
    connecterAvec(wpMarie);
    baseAvec(compteMarie);

    const user = await ouvrirSession();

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

    const user = await ouvrirSession();

    expect(Object.keys(user ?? {}).sort()).toEqual([
      "accueilTermineAt",
      "email",
      "etapesSuivies",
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

    await ouvrirSession();

    expect(synchroniser).toHaveBeenCalledWith({
      chefId: "u1",
      entries: [{ value: "101", label: "--- Découvrir" }],
      dernierSync: null,
    });
  });

  it("ne synchronise rien quand la plateforme ne donne aucune liste de progression", async () => {
    connecterAvec({ ...wpMarie, progression: undefined });
    baseAvec(compteMarie);

    await ouvrirSession();

    expect(synchroniser).not.toHaveBeenCalled();
  });

  it("ADR-0003 ligne 4 : un rôle changé dans /admin/users est effectif à la requête suivante, puisque ouvrirSession relit la ligne", async () => {
    connecterAvec(wpMarie);
    baseAvec({ ...compteMarie, role: "REFERENT" });
    expect((await ouvrirSession())?.role).toBe("REFERENT");

    baseAvec({ ...compteMarie, role: "ADMIN" });

    expect((await ouvrirSession())?.role).toBe("ADMIN");
  });

  it("ADR-0008 ligne 7 : un non-membre est renvoyé vers /non-membre avant tout accès à la base", async () => {
    connecterAvec(wpMarie);
    fetchSimule.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: "flbx_not_member" }),
    });

    await expect(ouvrirSession()).rejects.toThrow(
      `REDIRECTION:${ROUTE_NON_MEMBRE}`,
    );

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
      ...data,
    })) as never);

    const user = await ouvrirSession();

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

    expect(await ouvrirSession()).toBeUndefined();

    expect(db.user.findUnique).not.toHaveBeenCalled();
    aucuneEcritureSurLesComptes();
    expect(synchroniser).not.toHaveBeenCalled();
    expect(suivies).not.toHaveBeenCalled();
  });
});
