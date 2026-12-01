import type { JustificationSuivie } from "@/types";

import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { RafraichissementSurNotification } from "@/components/application/rafraichissement/RafraichissementSurNotification";
import { exigerRole } from "@/lib/auth-guards";
import { buildJustificationAvecDroits } from "@/lib/justification";
import { ROLES_ESPACE_COMMISSION } from "@/lib/roles";
import { NotificationService } from "@/services/notification.service";
import { SuiviEtape3Service } from "@/services/suivi-etape3.service";

type EvaluationsPageProps = {
  searchParams: Promise<{ justification?: string }>;
};

export default async function EvaluationsPage({
  searchParams,
}: EvaluationsPageProps) {
  const user = await exigerRole(...ROLES_ESPACE_COMMISSION);
  const { justification } = await searchParams;

  const [
    { justificationsAEvaluer, justificationsEnAttente, peutEvaluer },
    signature,
    justificationCiblee,
  ] = await Promise.all([
    SuiviEtape3Service.getEvaluations(user.role),
    NotificationService.getSignature(user.id),
    justification
      ? SuiviEtape3Service.getJustificationSuivie(justification)
      : null,
  ]);

  const avecDroits = (justificationSuivie: JustificationSuivie) =>
    buildJustificationAvecDroits(justificationSuivie, {
      acteur: user,
      type: "ETAPE3",
      aLeDroit: peutEvaluer,
    });

  return (
    <>
      <RafraichissementArrierePlan />
      <RafraichissementSurNotification signature={signature} />
      <ReferentDashboardClient
        description="Réalisations de l'Étape 3 à évaluer : Experts, Formateur et Leader, tous chefs confondus."
        espace="commission"
        justificationCiblee={
          justificationCiblee && avecDroits(justificationCiblee)
        }
        justificationsAValider={justificationsAEvaluer.map(avecDroits)}
        justificationsEnAttente={justificationsEnAttente.map(avecDroits)}
        titre="Évaluations"
        viewer={{ id: user.id, name: user.name, image: user.image ?? null }}
      />
    </>
  );
}
