import React from "react";

import { exigerRole } from "@/lib/auth-guards";
import { ROLES_ADMIN } from "@/lib/roles";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await exigerRole(...ROLES_ADMIN);

  return <>{children}</>;
}
