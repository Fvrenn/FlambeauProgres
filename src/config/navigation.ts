import type { SessionUser } from "@/types";
import type {
  SidebarItem,
  SidebarNavItemClassNames,
} from "@/components/application/sidebar/sidebar";

export const ROUTE_DECONNEXION = "/deconnexion";

export const ROUTE_NON_MEMBRE = "/non-membre";

export const BUG_REPORT_EMAIL = "timothehege@gmail.com";

export const BUG_REPORT_NAV_ITEM = {
  key: "bug-report",
  href: "/signaler-un-bug",
  icon: "solar:bug-linear",
  title: "Remonter un bug",
} as const;

export const chefSidebarItems: SidebarItem[] = [
  {
    key: "dashboard",
    href: "/",
    icon: "solar:home-2-linear",
    title: "Tableau de bord",
  },
  {
    key: "progression",
    href: "/progression",
    icon: "solar:chart-2-linear",
    title: "Progression",
  },
  {
    key: "formation",
    href: "/formation",
    icon: "solar:book-bookmark-linear",
    title: "Formation",
  },
];

export function referentSidebarItems(user: SessionUser): SidebarItem[] {
  const premiereEtape = user.etapesReferent?.[0];

  return [
    {
      key: "referent",
      href: premiereEtape
        ? `/referent/dashboard?etapeId=${premiereEtape.id}`
        : "/referent/dashboard",
      icon: "solar:checklist-minimalistic-linear",
      title: "Justifications à valider",
    },
    {
      key: "referent-suivi",
      href: "/referent/suivi",
      icon: "solar:chart-square-linear",
      title: "Suivi",
    },
  ];
}

export function commissionSidebarItems(evaluations = 0): SidebarItem[] {
  return [
    {
      key: "commission-evaluations",
      href: "/commission/evaluations",
      icon: "solar:clipboard-check-linear",
      title: "Évaluations",
      compteur: evaluations,
    },
    {
      key: "commission-suivi",
      href: "/commission/suivi",
      icon: "solar:chart-square-linear",
      title: "Suivi",
    },
  ];
}

export function coordinationSidebarItems(validations = 0): SidebarItem[] {
  return [
    {
      key: "coordination-validations",
      href: "/coordination/validations",
      icon: "solar:verified-check-linear",
      title: "Validations",
      compteur: validations,
    },
    {
      key: "coordination-suivi",
      href: "/coordination/suivi",
      icon: "solar:chart-square-linear",
      title: "Suivi",
    },
  ];
}

const adminDashboardItem: SidebarItem = {
  key: "admin-dashboard",
  href: "/admin/dashboard",
  icon: "solar:home-2-linear",
  title: "Tableau de bord",
};

export const adminLectureSidebarItems: SidebarItem[] = [adminDashboardItem];

export const adminSidebarItems: SidebarItem[] = [
  adminDashboardItem,
  {
    key: "admin-users",
    href: "/admin/users",
    icon: "solar:user-linear",
    title: "Utilisateurs",
  },
  {
    key: "admin-etapes",
    href: "/admin/etapes",
    icon: "solar:flag-linear",
    title: "Etapes",
  },
  {
    key: "admin-assignations",
    href: "/admin/assignations",
    icon: "solar:link-linear",
    title: "Assignations",
  },
  {
    key: "admin-formations",
    href: "/admin/formations",
    icon: "solar:book-bookmark-linear",
    title: "Formation",
  },
];

export const appShellClassNames: {
  contextSwitcherClassName: string;
  mainClassName: string;
  navItemClassNames: SidebarNavItemClassNames;
  sidebarClassName: string;
} = {
  contextSwitcherClassName: "bg-dashboard-card",
  mainClassName: "bg-dashboard",
  navItemClassNames: {
    base: "data-[selected=true]:bg-nav-active data-[selected=true]:data-[hover=true]:bg-nav-hover data-[focus=true]:!bg-transparent data-[selected=true]:data-[focus=true]:!bg-nav-active",
    title:
      "text-small font-medium text-default-500 group-data-[selected=true]:text-white",
    icon: "text-default-500 group-data-[selected=true]:text-white",
  },
  sidebarClassName: "bg-sidebar border-r border-r-dashboard-border",
};
