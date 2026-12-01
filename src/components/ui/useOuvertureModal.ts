"use client";

import { useState } from "react";

import {
  ETAT_MODAL_FERMEE,
  fermerModal,
  ouvrirModal,
  type EtatModal,
} from "@/lib/ouverture-modal";

export function useOuvertureModal<Cible>(cibleInitiale?: Cible) {
  const [etat, setEtat] = useState<EtatModal<Cible>>(() =>
    cibleInitiale === undefined
      ? ETAT_MODAL_FERMEE
      : ouvrirModal(ETAT_MODAL_FERMEE, cibleInitiale),
  );

  return {
    ...etat,
    creer: () => setEtat((courant) => ouvrirModal(courant, null)),
    modifier: (cible: Cible) =>
      setEtat((courant) => ouvrirModal(courant, cible)),
    fermer: () => setEtat(fermerModal),
  };
}
