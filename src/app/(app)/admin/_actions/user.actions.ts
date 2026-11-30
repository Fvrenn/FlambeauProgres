"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { UserRole } from "@prisma/client";

import { idSchema } from "./schemas";

import { authorizeRole } from "@/lib/auth-guards";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { UserService } from "@/services/user.service";

const updateRoleSchema = z.object({
  userId: idSchema,
  role: z.nativeEnum(UserRole),
});

export async function updateUserRole(userId: string, role: UserRole) {
  const user = await authorizeRole(...ROLES_GESTION_ADMIN);

  if (!user) {
    return { success: false, error: "Non autorisé" };
  }

  const parsed = updateRoleSchema.safeParse({ userId, role });

  if (!parsed.success) {
    return { success: false, error: "Données invalides" };
  }

  try {
    const result = await UserService.updateRole({
      acteur: user,
      ...parsed.data,
    });

    if (result.success) {
      revaliderLesPagesDeRoles();
    }

    return result;
  } catch (error) {
    console.error("Error updating user role:", error);

    return { success: false, error: "Échec de la mise à jour du rôle" };
  }
}

function revaliderLesPagesDeRoles() {
  revalidatePath("/admin/users");
  revalidatePath("/admin/assignations");
  revalidatePath("/admin/dashboard");
}
