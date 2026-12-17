import type { UserRole } from "@prisma/client";
import type { SidebarItem } from "@/components/application/sidebar/sidebar";
import type { EtapeSuivieAffichee, SessionUser } from "@/types";

import {
  adminLectureSidebarItems,
  adminSidebarItems,
  chefSidebarItems,
  commissionSidebarItems,
  coordinationSidebarItems,
  referentSidebarItems,
} from "@/config/navigation";
import {
  accedeEspaceCommission,
  accedeEspaceCoordination,
  estAdmin,
  estEncadrant,
  peutGererAdministration,
} from "@/lib/roles";
import { LIBELLES_VUES, VUES, type Vue } from "@/lib/vue";

type CompteursEncadrement = { evaluations: number; validations: number };

export type EspaceAccessible = {
  vue: Vue;
  titre: string;
  description: string;
  href: string;
};

const AUCUN_COMPTEUR: CompteursEncadrement = { evaluations: 0, validations: 0 };

const ESPACES: {
  vue: Vue;
  description: string;
  href: string;
  aAcces: (role: UserRole) => boolean;
}[] = [
  {
    vue: "chef",
    description: "Accéder à votre progression",
    href: "/",
    aAcces: () => true,
  },
  {
    vue: "commission",
    description: "Évaluer l'Étape 3",
    href: "/commission/evaluations",
    aAcces: accedeEspaceCommission,
  },
  {
    vue: "coordination",
    description: "Valider l'Étape 3",
    href: "/coordination/validations",
    aAcces: accedeEspaceCoordination,
  },
  {
    vue: "admin",
    description: "Administrer la plateforme",
    href: "/admin/dashboard",
    aAcces: estAdmin,
  },
];

export function sidebarItemsPourVue(
  vue: Vue,
  user: SessionUser,
  compteurs: CompteursEncadrement = AUCUN_COMPTEUR,
): SidebarItem[] {
  if (vue === "admin" && estAdmin(user.role)) {
    return peutGererAdministration(user.role)
      ? adminSidebarItems
      : adminLectureSidebarItems;
  }

  if (vue === "commission" && accedeEspaceCommission(user.role)) {
    return commissionSidebarItems(compteurs.evaluations);
  }

  if (vue === "coordination" && accedeEspaceCoordination(user.role)) {
    return coordinationSidebarItems(compteurs.validations);
  }

  if (vue === "referent" && estEncadrant(user.role)) {
    return referentSidebarItems(user);
  }

  return chefSidebarItems;
}

export function sidebarsParVue(
  user: SessionUser,
  compteurs: CompteursEncadrement = AUCUN_COMPTEUR,
): Record<Vue, SidebarItem[]> {
  return Object.fromEntries(
    VUES.map((vue) => [vue, sidebarItemsPourVue(vue, user, compteurs)]),
  ) as Record<Vue, SidebarItem[]>;
}

export function espacesAccessibles(role: UserRole): EspaceAccessible[] {
  return ESPACES.filter(({ aAcces }) => aAcces(role)).map(
    ({ vue, description, href }) => ({
      vue,
      titre: LIBELLES_VUES[vue],
      description,
      href,
    }),
  );
}

export function etapesSuiviesVisibles(
  user: SessionUser,
): EtapeSuivieAffichee[] {
  return estEncadrant(user.role) ? (user.etapesSuivies ?? []) : [];
}
