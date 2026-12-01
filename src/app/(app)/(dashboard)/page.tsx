import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { RafraichissementSurNotification } from "@/components/application/rafraichissement/RafraichissementSurNotification";
import DashboardClient from "@/app/(app)/(dashboard)/_component/DashboardClient";
import { getUser } from "@/lib/auth-server";
import { redirectToLogin } from "@/lib/auth-redirect";
import { EtapeService } from "@/services/etape.service";
import { NotificationService } from "@/services/notification.service";
import { cibleDuLien } from "@/lib/lien-profond";
import { getWpProfile } from "@/lib/wordpress-profile";
import { AccueilService } from "@/services/accueil.service";
import { AccueilPremiereConnexion } from "@/components/application/accueil/AccueilPremiereConnexion";
import { CLASSES_MASQUE_SUR_MOBILE, PageEntete } from "@/components/ui";

type HomeProps = {
  searchParams: Promise<{ etape?: string; justification?: string }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const user = await getUser();

  if (!user) {
    await redirectToLogin();

    return null;
  }

  const wp = getWpProfile(user);
  const parametres = await searchParams;
  const [etapes, notifications, signature, accueil] = await Promise.all([
    EtapeService.getDashboardEtapesForChef(user.id),
    NotificationService.getForUser(user.id),
    NotificationService.getSignature(user.id),
    user.accueilTermineAt === null
      ? AccueilService.getEtat(user.id, wp?.groupValue ?? null)
      : null,
  ]);

  return (
    <>
      <RafraichissementArrierePlan />
      <RafraichissementSurNotification signature={signature} />
      {accueil && <AccueilPremiereConnexion etat={accueil} />}
      <div className="h-full flex flex-col overflow-hidden">
        <PageEntete
          className={`flex-shrink-0 ${CLASSES_MASQUE_SUR_MOBILE}`}
          titre="Tableau de bord"
        />
        <DashboardClient
          branche={wp?.branche ?? null}
          cible={cibleDuLien(etapes, parametres)}
          etapes={etapes}
          notifications={notifications}
          viewer={{
            id: user.id,
            name: user.name,
            image: user.image ?? null,
          }}
        />
      </div>
    </>
  );
}
