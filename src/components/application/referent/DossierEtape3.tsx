import type { Acteur } from "@/types";

import { redirect } from "next/navigation";

import RevisionClient from "@/components/application/referent/RevisionClient";
import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { validerEtape3 } from "@/actions/etape/etape.actions";
import { type EspaceSuivi, lienRetourDossier } from "@/lib/espaces-suivi";
import { ReferentService } from "@/services/referent.service";

type DossierEtape3Props = {
  espace: Exclude<EspaceSuivi, "referent">;
  lecteur: Acteur;
  chefId?: string;
  etapeId?: string;
};

export async function DossierEtape3({
  espace,
  lecteur,
  chefId,
  etapeId,
}: DossierEtape3Props) {
  const retour = lienRetourDossier(espace, etapeId ?? "");

  if (!chefId || !etapeId) {
    redirect(retour);
  }

  const dossier = await ReferentService.chargerDossier({
    acteur: lecteur,
    chefId,
    etapeId,
    type: "ETAPE3",
  });

  if (!dossier.success) {
    redirect(retour);
  }

  const { chef, etape, objectifs, estComplet, peutValider, refusValidation } =
    dossier.data;

  return (
    <>
      <RafraichissementArrierePlan />
      <RevisionClient
        chef={chef}
        espace={espace}
        estComplet={estComplet}
        etape={etape}
        objectifs={objectifs}
        peutValider={peutValider}
        refusValidation={refusValidation}
        validerEtape={validerEtape3}
      />
    </>
  );
}
