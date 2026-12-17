import ClientPage from "./ClientPage";

import { ouvrirSession } from "@/lib/auth-server";
import { redirectToLogin } from "@/lib/auth-redirect";
import { buildWpProfileUrl } from "@/lib/wp-redirect";
import { getWpProfile } from "@/lib/wordpress-profile";
import { AccueilService } from "@/services/accueil.service";
import { getEtatProgressionPlateforme } from "@/services/progression-plateforme.service";

export const metadata = {
  title: "Profil",
};

export default async function ProfilPage() {
  const user = await ouvrirSession();

  if (!user) {
    await redirectToLogin();

    return null;
  }

  const [progression, accueil] = await Promise.all([
    getEtatProgressionPlateforme(user.id),
    AccueilService.getEtat(user.id, getWpProfile(user)?.groupValue ?? null),
  ]);

  return (
    <ClientPage
      accueil={accueil}
      progression={progression}
      user={user}
      wordpressProfileUrl={buildWpProfileUrl()}
    />
  );
}
