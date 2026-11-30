import "server-only";

import type { Acteur, ServiceResult } from "@/types";
import type { Prisma, UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { refusChangementRole, ROLES_ENCADRANT } from "@/lib/roles";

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
  static async listForAdmin() {
    return prisma.user.findMany({
      select: USER_ADMIN_SELECT,
      orderBy: { createdAt: "desc" },
    });
  }

  static async listReferents() {
    return prisma.user.findMany({
      where: { role: { in: ROLES_ENCADRANT } },
      select: USER_RESUME_SELECT,
      orderBy: { name: "asc" },
    });
  }

  static async updateRole(input: {
    acteur: Acteur;
    userId: string;
    role: UserRole;
  }): Promise<ServiceResult> {
    const { acteur, userId, role } = input;

    const cible = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!cible) {
      return { success: false, error: MESSAGE_UTILISATEUR_INTROUVABLE };
    }

    const refus = refusChangementRole({ acteur, cible, nouveauRole: role });

    if (refus) {
      return { success: false, error: refus };
    }

    await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: { id: true },
    });

    return { success: true };
  }
}
