import "server-only";

import type { EspaceSuivi } from "@/lib/espaces-suivi";

import { lignesEnAttente, syntheseParEtape } from "@/lib/suivi";
import { type PerimetreSuivi, SuiviService } from "@/services/suivi.service";

export async function getSuivi(input: {
  espace: EspaceSuivi;
  perimetre: PerimetreSuivi;
  peutGerer: boolean;
}) {
  const { espace, perimetre, peutGerer } = input;
  const [enAttente, aRemettre, remises, remisesExistantes] = await Promise.all([
    SuiviService.getEnAttente(perimetre),
    SuiviService.getARemettre(perimetre),
    SuiviService.getRemises(perimetre),
    peutGerer ? SuiviService.getRemisesExistantes() : [],
  ]);

  return {
    lignes: lignesEnAttente(enAttente, espace, new Date()),
    synthese: syntheseParEtape(enAttente.etapes, enAttente),
    compteurs: {
      aEvaluer: enAttente.aEvaluer.length,
      enAttenteDuChef: enAttente.enAttenteDuChef.length,
      aValider: enAttente.aValider.length,
      aRemettre: aRemettre.length,
    },
    aRemettre,
    remises,
    remisesExistantes,
  };
}
