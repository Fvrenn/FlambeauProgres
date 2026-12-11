import React from "react";
import { cookies } from "next/headers";

import AppClientLayout from "./AppClientLayout";

import { ouvrirSession } from "@/lib/auth-server";
import { redirectToLogin } from "@/lib/auth-redirect";
import { appShellClassNames } from "@/config/navigation";
import {
  espacesAccessibles,
  etapesSuiviesVisibles,
  sidebarsParVue,
} from "@/lib/navigation-par-role";
import { peutEvaluerEtape3, peutValiderEtape3 } from "@/lib/roles";
import { COOKIE_DERNIERE_VUE, lireVue } from "@/lib/vue";
import { SuiviEtape3Service } from "@/services/suivi-etape3.service";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await ouvrirSession();

  if (!user) {
    return redirectToLogin();
  }

  const [evaluations, validations, cookieStore] = await Promise.all([
    peutEvaluerEtape3(user.role) ? SuiviEtape3Service.compterEvaluations() : 0,
    peutValiderEtape3(user.role) ? SuiviEtape3Service.compterValidations() : 0,
    cookies(),
  ]);

  return (
    <AppClientLayout
      {...appShellClassNames}
      compte={{ name: user.name, image: user.image }}
      espaces={espacesAccessibles(user.role)}
      etapesSuivies={etapesSuiviesVisibles(user)}
      sidebars={sidebarsParVue(user, { evaluations, validations })}
      vueMemorisee={lireVue(cookieStore.get(COOKIE_DERNIERE_VUE)?.value)}
    >
      {children}
    </AppClientLayout>
  );
}
