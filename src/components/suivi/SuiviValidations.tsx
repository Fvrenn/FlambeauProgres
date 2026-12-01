import type { EspaceSuivi } from "@/lib/espaces-suivi";
import type { PerimetreSuivi } from "@/services/suivi.service";

import React from "react";

import { ARemettre } from "./ARemettre";
import { EnAttente } from "./EnAttente";
import { Historique } from "./Historique";
import { SuiviOnglets } from "./SuiviOnglets";

import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { PageEntete, PageEnveloppe } from "@/components/ui";
import { getSuivi } from "@/services/suivi-espace.service";

type SuiviValidationsProps = {
  perimetre: PerimetreSuivi;
  espace: EspaceSuivi;
  peutGerer: boolean;
  description: string;
  statistiques?: React.ReactNode;
};

export async function SuiviValidations({
  perimetre,
  espace,
  peutGerer,
  description,
  statistiques,
}: SuiviValidationsProps) {
  const suivi = await getSuivi({ espace, perimetre, peutGerer });

  return (
    <>
      <RafraichissementArrierePlan />
      <PageEnveloppe>
        <PageEntete description={description} titre="Suivi" />

        <SuiviOnglets
          aRemettre={
            <ARemettre
              ecussons={suivi.aRemettre}
              peutGerer={peutGerer}
              remisesExistantes={suivi.remisesExistantes}
            />
          }
          compteurs={suivi.compteurs}
          enAttente={
            <EnAttente lignes={suivi.lignes} synthese={suivi.synthese} />
          }
          historique={
            <Historique
              peutGerer={peutGerer}
              remises={suivi.remises}
              statistiques={statistiques}
            />
          }
        />
      </PageEnveloppe>
    </>
  );
}
