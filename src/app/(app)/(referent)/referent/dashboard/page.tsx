import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { RafraichissementSurNotification } from "@/components/application/rafraichissement/RafraichissementSurNotification";
import { exigerRole, suitEtape } from "@/lib/auth-guards";
import { ROLES_REFERENT } from "@/lib/roles";
import { NotificationService } from "@/services/notification.service";
import { ReferentService } from "@/services/referent.service";

type ReferentDashboardPageProps = {
  searchParams: Promise<{
    etapeId?: string;
    justification?: string;
  }>;
};

export default async function ReferentDashboardPage({
  searchParams,
}: ReferentDashboardPageProps) {
  const user = await exigerRole(...ROLES_REFERENT);
  const params = await searchParams;
  const etapeId = params.etapeId;
  const targetJustificationId = params.justification;

  if (!etapeId) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-lg text-default-500">
          Veuillez sélectionner une étape dans le menu de gauche pour commencer.
        </p>
      </div>
    );
  }

  if (!(await suitEtape(user.id, user.role, etapeId))) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-lg text-default-500">
          Vous ne suivez pas cette étape.
        </p>
      </div>
    );
  }

  const [
    {
      chefsAReviser,
      justificationsAValider,
      justificationsEnAttente,
      peutEvaluer,
    },
    signature,
    justificationCiblee,
  ] = await Promise.all([
    ReferentService.getDashboard(etapeId, user),
    NotificationService.getSignature(user.id),
    targetJustificationId
      ? ReferentService.getJustificationSuivie(targetJustificationId, etapeId)
      : null,
  ]);

  return (
    <>
      <RafraichissementArrierePlan />
      <RafraichissementSurNotification signature={signature} />
      <ReferentDashboardClient
        chefsAReviser={chefsAReviser}
        description="Justifications et dossiers complets de vos chefs à traiter."
        espace="referent"
        justificationCiblee={justificationCiblee}
        justificationsAValider={justificationsAValider}
        justificationsEnAttente={justificationsEnAttente}
        peutEvaluer={peutEvaluer}
        titre="Dashboard Référent"
        viewer={{
          id: user.id,
          name: user.name,
          image: user.image ?? null,
          role: user.role,
        }}
      />
    </>
  );
}
