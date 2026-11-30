"use client";

import { useState } from "react";

import {
  ETAT_MODAL_FERMEE,
  fermerModal,
  ouvrirModal,
  type EtatModal,
} from "@/lib/ouverture-modal";

export function useOuvertureModal<Cible>() {
  const [etat, setEtat] = useState<EtatModal<Cible>>(ETAT_MODAL_FERMEE);

  return {
    ...etat,
    creer: () => setEtat((courant) => ouvrirModal(courant, null)),
    modifier: (cible: Cible) =>
      setEtat((courant) => ouvrirModal(courant, cible)),
    fermer: () => setEtat(fermerModal),
  };
}
