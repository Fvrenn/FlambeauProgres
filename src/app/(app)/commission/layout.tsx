import React from "react";

import { exigerRole } from "@/lib/auth-guards";
import { ROLES_ESPACE_COMMISSION } from "@/lib/roles";

export default async function CommissionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await exigerRole(...ROLES_ESPACE_COMMISSION);

  return <>{children}</>;
}
