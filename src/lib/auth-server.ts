import "server-only";

import type { EtapeReferent } from "@/types";
import type { User } from "@prisma/client";
import type { WpProfile } from "@/lib/wordpress-profile";

import { cache } from "react";
import { redirect } from "next/navigation";

import { getSessionWp } from "./wordpress-auth";

import { ROUTE_NON_MEMBRE } from "@/config/navigation";
import { identiteWp, parseWpProfile } from "@/lib/wordpress-profile";
import { etapesSuivies } from "@/services/acces.service";
import { noterConnexion, reconcilier } from "@/services/compte.service";
import { WpProgressionService } from "@/services/wp-progression.service";

export const getUser = cache(async () => {
  const session = await getSessionWp();

  if (session.statut === "non-membre") {
    redirect(ROUTE_NON_MEMBRE);
  }

  if (session.statut !== "connecte") {
    return undefined;
  }

  const { wp } = session;
  const profil = parseWpProfile(wp);
  const user = await reconcilier(identiteWp(wp, profil));

  await noterConnexion(user);

  if (Array.isArray(wp.progression)) {
    await WpProgressionService.synchroniserSiNecessaire({
      chefId: user.id,
      entries: profil.progressionEntries,
      dernierSync: user.wpProgressionSyncAt,
    });
  }

  return sessionDe(user, profil, await etapesSuivies(user));
});

function sessionDe(
  user: User,
  profil: WpProfile,
  etapesReferent: EtapeReferent[],
) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
    groupe: user.groupe,
    accueilTermineAt: user.accueilTermineAt,
    wp: profil,
    etapesReferent,
  };
}
