"use client";

import { useState } from "react";

import {
  etatInitialModal,
  fermerModal,
  ouvrirModal,
  type EtatModal,
} from "@/lib/ouverture-modal";

export function useOuvertureModal<Cible>(
  cibleInitiale?: () => Cible | undefined,
) {
  const [etat, setEtat] = useState<EtatModal<Cible>>(() =>
    etatInitialModal(cibleInitiale?.()),
  );

  return {
    ...etat,
    creer: () => setEtat((courant) => ouvrirModal(courant, null)),
    modifier: (cible: Cible) =>
      setEtat((courant) => ouvrirModal(courant, cible)),
    fermer: () => setEtat(fermerModal),
  };
}
