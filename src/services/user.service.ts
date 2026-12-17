import "server-only";

import type { Acteur, ServiceResult, UserAdminAvecRoles } from "@/types";

import { Prisma, type UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { refusChangementRole, rolesDonnables } from "@/lib/changement-role";
import { estEncadrant, ROLES_ENCADRANT } from "@/lib/roles";

export const MESSAGE_UTILISATEUR_INTROUVABLE = "Utilisateur introuvable";

export const USER_RESUME_SELECT = {
  id: true,
  name: true,
  email: true,
  image: true,
  role: true,
} as const satisfies Prisma.UserSelect;

export const USER_ADMIN_SELECT = {
  ...USER_RESUME_SELECT,
  groupe: true,
} as const satisfies Prisma.UserSelect;

export class UserService {
  static async listForAdmin(acteur: Acteur): Promise<UserAdminAvecRoles[]> {
    const users = await prisma.user.findMany({
      select: USER_ADMIN_SELECT,
      orderBy: { createdAt: "desc" },
    });
    const nombreAdmins = users.filter((user) => user.role === "ADMIN").length;

    return users.map((user) => ({
      ...user,
      rolesDonnables: rolesDonnables({ acteur, cible: user, nombreAdmins }),
    }));
  }

  static async listReferents() {
    return prisma.user.findMany({
      where: { role: { in: ROLES_ENCADRANT } },
      select: USER_RESUME_SELECT,
      orderBy: { name: "asc" },
    });
  }

  static async updateRole(input: ChangementRoleInput): Promise<ServiceResult> {
    return prisma.$transaction((tx) => changerRole(tx, input), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  }
}

type ChangementRoleInput = { acteur: Acteur; userId: string; role: UserRole };

async function changerRole(
  tx: Prisma.TransactionClient,
  input: ChangementRoleInput,
): Promise<ServiceResult> {
  const { userId, role } = input;
  const refus = await refusDuChangement(tx, input);

  if (refus) {
    return { success: false, error: refus };
  }

  await tx.user.update({
    where: { id: userId },
    data: { role },
    select: { id: true },
  });

  if (!estEncadrant(role)) {
    await tx.etapeReferent.deleteMany({ where: { referentId: userId } });
  }

  return { success: true };
}

async function refusDuChangement(
  tx: Prisma.TransactionClient,
  input: ChangementRoleInput,
): Promise<string | null> {
  const { acteur, userId, role } = input;

  const cible = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!cible) {
    return MESSAGE_UTILISATEUR_INTROUVABLE;
  }

  return refusChangementRole({
    acteur,
    cible,
    nouveauRole: role,
    nombreAdmins: await tx.user.count({ where: { role: "ADMIN" } }),
  });
}
