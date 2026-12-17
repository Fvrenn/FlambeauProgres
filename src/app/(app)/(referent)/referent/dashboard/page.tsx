import type { JustificationSuivie } from "@/types";

import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import {
  CLASSES_MASQUE_SUR_MOBILE,
  EtatVide,
  PageEntete,
  PageEnveloppe,
} from "@/components/ui";
import { exigerRole } from "@/lib/auth-guards";
import { buildJustificationAvecDroits } from "@/lib/justification";
import { ROLES_ENCADRANT } from "@/lib/roles";
import { droitsSurEtapeDeType } from "@/services/acces.service";
import { ReferentService } from "@/services/referent.service";

const TITRE_DASHBOARD = "Dashboard Référent";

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
    return messageDuDashboard(
      "Veuillez sélectionner une étape dans le menu de gauche pour commencer.",
    );
  }

  const droits = await droitsSurEtapeDeType(user, etapeId, "ETAPE2");

  if (!droits.peutOuvrir) {
    return messageDuDashboard("Vous ne suivez pas cette étape.");
  }

  const avecDroits = (justificationSuivie: JustificationSuivie) =>
    buildJustificationAvecDroits(justificationSuivie, {
      acteur: user,
      type: "ETAPE2",
      aLeDroit: droits.peutEvaluer,
    });
  const [
    { dossiersAValider, justificationsAValider, justificationsEnAttente },
    justificationCiblee,
  ] = await Promise.all([
    ReferentService.getDashboard(etapeId),
    targetJustificationId
      ? ReferentService.getJustificationSuivie(targetJustificationId, etapeId)
      : null,
  ]);

  return (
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
      titre={TITRE_DASHBOARD}
      viewer={{ id: user.id, name: user.name, image: user.image ?? null }}
    />
  );
}

function messageDuDashboard(message: string) {
  return (
    <PageEnveloppe>
      <PageEntete
        className={CLASSES_MASQUE_SUR_MOBILE}
        titre={TITRE_DASHBOARD}
      />
      <EtatVide message={message} variante="cadre" />
    </PageEnveloppe>
  );
}
