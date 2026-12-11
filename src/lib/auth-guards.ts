import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { ouvrirSession } from "@/lib/auth-server";

export async function authorizeRole(...roles: UserRole[]) {
  const user = await ouvrirSession();

  if (!user || !roles.includes(user.role)) {
    return null;
  }

  return user;
}

export async function exigerRole(...roles: UserRole[]) {
  const user = await authorizeRole(...roles);

  if (!user) {
    redirect("/");
  }

  return user;
}
