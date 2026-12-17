import React from "react";

import { exigerRole } from "@/lib/auth-guards";
import { ROLES_ENCADRANT } from "@/lib/roles";

export default async function ReferentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await exigerRole(...ROLES_ENCADRANT);

  return <>{children}</>;
}
