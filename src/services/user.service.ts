import "server-only";

import type { Prisma, UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { ROLES_ENCADRANT } from "@/lib/roles";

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

  static async updateRole(id: string, role: UserRole) {
    return prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true },
    });
  }
}
