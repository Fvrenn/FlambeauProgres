import { UserRole } from "@prisma/client";

import { peutGererAdministration } from "@/lib/roles";

export const MESSAGE_REFUS_ROLE_PROPRE =
  "Vous ne pouvez pas modifier votre propre rôle";

export const MESSAGE_REFUS_ROLE_RESERVE_ADMIN =
  "Seul un administrateur peut faire ce changement : la commission Formation ne peut que nommer un chef référent ou retirer le rôle de référent";

export const MESSAGE_REFUS_ROLE_AUCUN_DROIT =
  "Vous n'avez pas le droit de changer un rôle";

export const MESSAGE_REFUS_ROLE_INCHANGE = "Cette personne a déjà ce rôle";

export const MESSAGE_REFUS_ROLE_DERNIER_ADMIN =
  "Ce changement laisserait la plateforme sans administrateur";

export function refusChangementRole(input: {
  acteur: { id: string; role: UserRole };
  cible: { id: string; role: UserRole };
  nouveauRole: UserRole;
  nombreAdmins: number;
}): string | null {
  const { acteur, cible, nouveauRole, nombreAdmins } = input;

  return (
    refusDePerimetre({ acteur, cible, nouveauRole }) ??
    (estRetraitDuDernierAdmin({ cible, nouveauRole, nombreAdmins })
      ? MESSAGE_REFUS_ROLE_DERNIER_ADMIN
      : null)
  );
}

function refusDePerimetre(input: {
  acteur: { id: string; role: UserRole };
  cible: { id: string; role: UserRole };
  nouveauRole: UserRole;
}): string | null {
  const { acteur, cible, nouveauRole } = input;

  if (!peutGererAdministration(acteur.role)) {
    return MESSAGE_REFUS_ROLE_AUCUN_DROIT;
  }

  if (acteur.id === cible.id) {
    return MESSAGE_REFUS_ROLE_PROPRE;
  }

  if (nouveauRole === cible.role) {
    return MESSAGE_REFUS_ROLE_INCHANGE;
  }

  return acteur.role === "COMMISSION_FORMATION" &&
    !estNominationOuRetraitDeReferent(cible.role, nouveauRole)
    ? MESSAGE_REFUS_ROLE_RESERVE_ADMIN
    : null;
}

export function rolesDonnables(input: {
  acteur: { id: string; role: UserRole };
  cible: { id: string; role: UserRole };
  nombreAdmins: number;
}): UserRole[] {
  const { acteur, cible, nombreAdmins } = input;

  return Object.values(UserRole).filter(
    (nouveauRole) =>
      refusChangementRole({ acteur, cible, nouveauRole, nombreAdmins }) ===
      null,
  );
}

function estRetraitDuDernierAdmin(input: {
  cible: { role: UserRole };
  nouveauRole: UserRole;
  nombreAdmins: number;
}): boolean {
  const { cible, nouveauRole, nombreAdmins } = input;

  return cible.role === "ADMIN" && nouveauRole !== "ADMIN" && nombreAdmins <= 1;
}

function estNominationOuRetraitDeReferent(
  actuel: UserRole,
  nouveau: UserRole,
): boolean {
  return (
    (actuel === "CHEF" && nouveau === "REFERENT") ||
    (actuel === "REFERENT" && nouveau === "CHEF")
  );
}
