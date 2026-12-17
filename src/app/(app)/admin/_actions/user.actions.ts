"use server";

import type { UserRole } from "@prisma/client";

import { actionAdmin } from "./action-admin";
import { idSchema } from "./schemas";

import { userSchema } from "@/lib/schemas-admin";
import { UserService } from "@/services/user.service";

export async function updateUserRole(userId: string, role: UserRole) {
  return actionAdmin({
    schema: userSchema.extend({ userId: idSchema }),
    saisie: { userId, role },
    ecriture: "role-modifie",
    erreur: "Échec de la mise à jour du rôle",
    executer: (data, acteur) => UserService.updateRole({ acteur, ...data }),
  });
}
