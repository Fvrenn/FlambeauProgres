import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth-server", () => ({ getUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("./users/ClientPage", () => ({ default: () => null }));
vi.mock("./etapes/ClientPage", () => ({ default: () => null }));
vi.mock("./etapes/[id]/ClientPage", () => ({ default: () => null }));
vi.mock("./assignations/ClientPage", () => ({ default: () => null }));
vi.mock("./formations/ClientPage", () => ({ default: () => null }));
vi.mock("@/services/user.service", () => ({
  UserService: {
    listForAdmin: vi.fn().mockResolvedValue([]),
    listReferents: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock("@/services/etape-admin.service", () => ({
  EtapeAdminService: {
    list: vi.fn().mockResolvedValue([]),
    getWithObjectifs: vi.fn().mockResolvedValue({ id: "e1", objectifs: [] }),
  },
}));
vi.mock("@/services/assignation.service", () => ({
  AssignationService: {
    listEtapesAvecReferents: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock("@/services/formation.service", () => ({
  FormationService: { list: vi.fn().mockResolvedValue([]) },
}));
vi.mock("@/services/admin-dashboard.service", () => ({
  AdminDashboardService: {
    getStats: vi.fn().mockResolvedValue({
      chefs: 0,
      referents: 0,
      admins: 0,
      etapes: 0,
      objectifs: 0,
      formations: 0,
      justificationsEnAttente: 0,
    }),
    getEtapesSansDestinataire: vi.fn().mockResolvedValue([]),
    getEmailsEnConflit: vi.fn().mockResolvedValue([]),
    getRattachementsEnAttente: vi.fn().mockResolvedValue([]),
    getReferentsAbsents: vi.fn().mockResolvedValue([]),
  },
}));

import AdminAssignationsPage from "./assignations/page";
import AdminDashboardPage from "./dashboard/page";
import AdminEtapeDetailPage from "./etapes/[id]/page";
import AdminEtapesPage from "./etapes/page";
import AdminFormationsPage from "./formations/page";
import AdminLayout from "./layout";
import AdminUsersPage from "./users/page";

import { getUser } from "@/lib/auth-server";
import { AdminDashboardService } from "@/services/admin-dashboard.service";
import { UserService } from "@/services/user.service";

const sessions = vi.mocked(getUser);

type Page = {
  lignes: [string, string];
  chemin: string;
  ouvrir: () => Promise<unknown>;
};

const PAGES_DE_GESTION: Page[] = [
  {
    lignes: ["27", "28"],
    chemin: "/admin/users",
    ouvrir: () => AdminUsersPage(),
  },
  {
    lignes: ["29", "30"],
    chemin: "/admin/etapes",
    ouvrir: () => AdminEtapesPage(),
  },
  {
    lignes: ["29", "30"],
    chemin: "/admin/etapes/[id]",
    ouvrir: () =>
      AdminEtapeDetailPage({ params: Promise.resolve({ id: "e1" }) }),
  },
  {
    lignes: ["31", "32"],
    chemin: "/admin/assignations",
    ouvrir: () => AdminAssignationsPage(),
  },
  {
    lignes: ["33", "34"],
    chemin: "/admin/formations",
    ouvrir: () => AdminFormationsPage(),
  },
];

const ROLES_OUVRANT = ["COMMISSION_FORMATION", "ADMIN"] as const;
const ROLES_REDIRIGES = ["COORDINATEUR_NATIONAL", "REFERENT", "CHEF"] as const;

function liensDe(noeud: unknown, liens: string[] = []): string[] {
  if (Array.isArray(noeud)) {
    noeud.forEach((enfant) => liensDe(enfant, liens));
  } else if (noeud && typeof noeud === "object" && "props" in noeud) {
    const props = noeud.props as { href?: unknown; children?: unknown };

    if (typeof props.href === "string") {
      liens.push(props.href);
    }

    liensDe(props.children, liens);
  }

  return liens;
}

function connecterEn(role: string) {
  sessions.mockResolvedValue({ id: "u9", role } as never);
}

beforeEach(() => {
  sessions.mockReset();
  vi.mocked(UserService.listForAdmin).mockClear();
  vi.mocked(AdminDashboardService.getStats).mockClear();
});

describe("pages de gestion de /admin — qui les ouvre (ADR-0005)", () => {
  it.each(
    PAGES_DE_GESTION.flatMap((page) =>
      ROLES_OUVRANT.map(
        (role) =>
          [
            `ADR-0005 ligne ${page.lignes[0]} : ${page.chemin} s'ouvre pour le rôle ${role}`,
            { role, page },
          ] as const,
      ),
    ),
  )("%s", async (_titre, { role, page }) => {
    connecterEn(role);

    await expect(page.ouvrir()).resolves.toBeDefined();
  });

  it.each(
    PAGES_DE_GESTION.flatMap((page) =>
      ROLES_REDIRIGES.map(
        (role) =>
          [
            `ADR-0005 ligne ${page.lignes[1]} : ${page.chemin} renvoie le rôle ${role} vers l'accueil, sans rien charger`,
            { role, page },
          ] as const,
      ),
    ),
  )("%s", async (_titre, { role, page }) => {
    connecterEn(role);

    await expect(page.ouvrir()).rejects.toThrow("NEXT_REDIRECT");
    expect(UserService.listForAdmin).not.toHaveBeenCalled();
  });
});

describe("tableau de bord de /admin et espace /admin (ADR-0005)", () => {
  it.each(["COMMISSION_FORMATION", "COORDINATEUR_NATIONAL", "ADMIN"])(
    "ADR-0005 ligne 38 : le tableau de bord s'ouvre pour le rôle %s",
    async (role) => {
      connecterEn(role);

      await expect(AdminDashboardPage()).resolves.toBeDefined();
    },
  );

  it.each(["REFERENT", "CHEF"])(
    "ADR-0005 ligne 38 : le tableau de bord renvoie le rôle %s vers l'accueil, sans rien charger",
    async (role) => {
      connecterEn(role);

      await expect(AdminDashboardPage()).rejects.toThrow("NEXT_REDIRECT");
      expect(AdminDashboardService.getStats).not.toHaveBeenCalled();
    },
  );

  it.each(["COMMISSION_FORMATION", "ADMIN"])(
    "ADR-0005 ligne 38 : le tableau de bord propose les accès rapides de gestion au rôle %s",
    async (role) => {
      connecterEn(role);

      expect(liensDe(await AdminDashboardPage())).toEqual(
        expect.arrayContaining([
          "/admin/users",
          "/admin/etapes",
          "/admin/assignations",
          "/admin/formations",
        ]),
      );
    },
  );

  it("ADR-0005 ligne 38 : le tableau de bord ne propose aucun accès de gestion au coordinateur", async () => {
    connecterEn("COORDINATEUR_NATIONAL");

    expect(
      liensDe(await AdminDashboardPage()).filter((lien) =>
        lien.startsWith("/admin/"),
      ),
    ).toEqual([]);
  });

  it.each([
    ["COMMISSION_FORMATION", true],
    ["ADMIN", true],
    ["COORDINATEUR_NATIONAL", false],
  ])(
    "ADR-0004 cas 4 : le tableau de bord du rôle %s montre l'alerte des étapes sans destinataire (lien vers les assignations : %s)",
    async (role, avecLien) => {
      connecterEn(role);
      vi.mocked(
        AdminDashboardService.getEtapesSansDestinataire,
      ).mockResolvedValueOnce([{ id: "e2", name: "Cuisine", type: "ETAPE2" }]);

      const html = renderToStaticMarkup(await AdminDashboardPage());

      expect(html).toContain("Personne ne sera prévenu pour cette étape");
      expect(html).toContain("Cuisine");
      expect(html.includes('href="/admin/assignations"')).toBe(avecLien);
    },
  );

  it("ADR-0004 cas 5 : le tableau de bord n'affiche aucune alerte quand toutes les étapes ont un destinataire", async () => {
    connecterEn("ADMIN");

    const html = renderToStaticMarkup(await AdminDashboardPage());

    expect(html).not.toContain("Personne ne sera prévenu");
  });

  it.each([
    ["COMMISSION_FORMATION", true],
    ["ADMIN", true],
    ["COORDINATEUR_NATIONAL", false],
  ])(
    "ADR-0008 ligne 16 : le tableau de bord du rôle %s montre l'alerte des emails en conflit (adresses et lien visibles : %s)",
    async (role, avecAdresses) => {
      connecterEn(role);
      vi.mocked(AdminDashboardService.getEmailsEnConflit).mockResolvedValueOnce(
        [
          {
            id: "u1",
            name: "Marie Martin",
            emailGarde: "marie@ancien.fr",
            emailAnnonce: "marie@neuf.fr",
            porteur: "Léa Weber",
          },
        ],
      );

      const html = renderToStaticMarkup(await AdminDashboardPage());

      expect(html).toContain("Marie Martin");
      expect(html).toContain("Léa Weber");
      expect(html.includes("marie@ancien.fr")).toBe(avecAdresses);
      expect(html.includes("marie@neuf.fr")).toBe(avecAdresses);
      expect(html.includes('href="/admin/users"')).toBe(avecAdresses);
    },
  );

  it("ADR-0008 ligne 16 : le tableau de bord n'affiche aucune alerte d'email quand aucune ligne ne porte d'adresse en conflit", async () => {
    connecterEn("ADMIN");

    const html = renderToStaticMarkup(await AdminDashboardPage());

    expect(html).not.toContain("n&#x27;a pas pu être mis à jour");
  });

  it.each([
    ["COMMISSION_FORMATION", true],
    ["ADMIN", true],
    ["COORDINATEUR_NATIONAL", false],
  ])(
    "ADR-0008 ligne 24 : le tableau de bord du rôle %s montre l'alerte de rattachement refusé (adresse et lien visibles : %s)",
    async (role, avecAdresse) => {
      connecterEn(role);
      vi.mocked(
        AdminDashboardService.getRattachementsEnAttente,
      ).mockResolvedValueOnce([
        {
          id: "u9",
          name: "Romane Petit",
          emailAnnonce: "marie@neuf.fr",
          porteur: "Quentin Bruneau",
          rolePorteur: "ADMIN",
        },
      ]);

      const html = renderToStaticMarkup(await AdminDashboardPage());

      expect(html).toContain("Romane Petit");
      expect(html).toContain("Quentin Bruneau");
      expect(html.includes("marie@neuf.fr")).toBe(avecAdresse);
      expect(html.includes('href="/admin/users"')).toBe(avecAdresse);
    },
  );

  it("ADR-0008 ligne 24 : le tableau de bord n'affiche aucune alerte de rattachement quand aucune ligne n'attend", async () => {
    connecterEn("ADMIN");

    const html = renderToStaticMarkup(await AdminDashboardPage());

    expect(html).not.toContain("déjà lié à un autre compte");
  });

  it.each(["COMMISSION_FORMATION", "COORDINATEUR_NATIONAL", "ADMIN"])(
    "ADR-0008 ligne 17 : le tableau de bord du rôle %s montre les référents assignés pas vus depuis six mois",
    async (role) => {
      connecterEn(role);
      vi.mocked(
        AdminDashboardService.getReferentsAbsents,
      ).mockResolvedValueOnce([
        {
          id: "r1",
          name: "Marc Roth",
          etapes: ["Cuisine"],
          moisSansConnexion: 8,
        },
      ]);

      const html = renderToStaticMarkup(await AdminDashboardPage());

      expect(html).toContain("Marc Roth");
      expect(html).toContain("pas vu depuis 8 mois");
    },
  );

  it("ADR-0008 ligne 18 : le tableau de bord n'affiche aucune alerte d'absence quand personne n'est absent", async () => {
    connecterEn("ADMIN");

    const html = renderToStaticMarkup(await AdminDashboardPage());

    expect(html).not.toContain("pas été vu");
  });

  it.each(["REFERENT", "CHEF"])(
    "ADR-0005 ligne 38 : l'espace /admin ne s'ouvre pas au rôle %s",
    async (role) => {
      connecterEn(role);

      await expect(AdminLayout({ children: null })).rejects.toThrow(
        "NEXT_REDIRECT",
      );
    },
  );

  it.each(["COMMISSION_FORMATION", "COORDINATEUR_NATIONAL", "ADMIN"])(
    "ADR-0005 ligne 38 : l'espace /admin s'ouvre au rôle %s",
    async (role) => {
      connecterEn(role);

      await expect(AdminLayout({ children: null })).resolves.toBeDefined();
    },
  );
});
