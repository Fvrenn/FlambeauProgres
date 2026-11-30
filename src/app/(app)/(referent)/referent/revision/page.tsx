import { redirect } from "next/navigation";

import RevisionClient from "@/components/application/referent/RevisionClient";
import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { validerEtape2 } from "@/actions/etape/etape.actions";
import { exigerRole } from "@/lib/auth-guards";
import { ROLES_ENCADRANT } from "@/lib/roles";
import { ReferentService } from "@/services/referent.service";

type RevisionPageProps = {
  searchParams: Promise<{
    chefId?: string;
    etapeId?: string;
  }>;
};

export default async function RevisionPage({
  searchParams,
}: RevisionPageProps) {
  const user = await exigerRole(...ROLES_ENCADRANT);
  const params = await searchParams;
  const { chefId, etapeId } = params;

  if (!chefId || !etapeId) {
    redirect("/referent/dashboard");
  }

  const dossier = await ReferentService.chargerDossier({
    acteur: user,
    chefId,
    etapeId,
    type: "ETAPE2",
  });

  if (!dossier.success) {
    redirect("/referent/dashboard");
  }

  const { chef, etape, objectifs, estComplet, peutValider, refusValidation } =
    dossier.data;

  return (
    <>
      <RafraichissementArrierePlan />
      <RevisionClient
        chef={chef}
        espace="referent"
        estComplet={estComplet}
        etape={etape}
        objectifs={objectifs}
        peutValider={peutValider}
        refusValidation={refusValidation}
        validerEtape={validerEtape2}
      />
    </>
  );
}
