import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { RafraichissementSurNotification } from "@/components/application/rafraichissement/RafraichissementSurNotification";
import { exigerRole } from "@/lib/auth-guards";
import { peutTraiterSonPropreDossier, ROLES_ENCADRANT } from "@/lib/roles";
import { droitsSurEtapeDeType } from "@/services/acces.service";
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
  const user = await exigerRole(...ROLES_ENCADRANT);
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

  const droits = await droitsSurEtapeDeType(user, etapeId, "ETAPE2");

  if (!droits.peutOuvrir) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-lg text-default-500">
          Vous ne suivez pas cette étape.
        </p>
      </div>
    );
  }

  const [
    { chefsAReviser, justificationsAValider, justificationsEnAttente },
    signature,
    justificationCiblee,
  ] = await Promise.all([
    ReferentService.getDashboard(etapeId),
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
        peutEvaluer={droits.peutEvaluer}
        titre="Dashboard Référent"
        viewer={{
          id: user.id,
          name: user.name,
          image: user.image ?? null,
          peutTraiterSonPropreDossier: peutTraiterSonPropreDossier(user.role),
        }}
      />
    </>
  );
}
