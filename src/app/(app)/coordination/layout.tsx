import React from "react";

import { exigerRole } from "@/lib/auth-guards";
import { ROLES_ESPACE_COORDINATION } from "@/lib/roles";

export default async function CoordinationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await exigerRole(...ROLES_ESPACE_COORDINATION);

  return <>{children}</>;
}
