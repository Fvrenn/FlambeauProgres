import type { JustificationSuivie } from "@/types";

import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { RafraichissementSurNotification } from "@/components/application/rafraichissement/RafraichissementSurNotification";
import { EtatVide } from "@/components/ui";
import { exigerRole } from "@/lib/auth-guards";
import { buildJustificationAvecDroits } from "@/lib/justification";
import { ROLES_ENCADRANT } from "@/lib/roles";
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
      <EtatVide message="Veuillez sélectionner une étape dans le menu de gauche pour commencer." />
    );
  }

  const droits = await droitsSurEtapeDeType(user, etapeId, "ETAPE2");

  if (!droits.peutOuvrir) {
    return <EtatVide message="Vous ne suivez pas cette étape." />;
  }

  const avecDroits = (justificationSuivie: JustificationSuivie) =>
    buildJustificationAvecDroits(justificationSuivie, {
      acteur: user,
      type: "ETAPE2",
      aLeDroit: droits.peutEvaluer,
    });
  const [
    { dossiersAValider, justificationsAValider, justificationsEnAttente },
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
        description={
          droits.peutEvaluer
            ? "Justifications et dossiers complets de vos chefs à traiter."
            : "Justifications et dossiers complets de cette étape, en lecture seule."
        }
        dossiersAValider={dossiersAValider}
        espace="referent"
        justificationCiblee={
          justificationCiblee && avecDroits(justificationCiblee)
        }
        justificationsAValider={justificationsAValider.map(avecDroits)}
        justificationsEnAttente={justificationsEnAttente.map(avecDroits)}
        titre="Dashboard Référent"
        viewer={{ id: user.id, name: user.name, image: user.image ?? null }}
      />
    </>
  );
}
