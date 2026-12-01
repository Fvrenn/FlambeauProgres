export type EtatModal<Cible> = {
  cible: Cible | null;
  estOuverte: boolean;
  cle: number;
};

export const ETAT_MODAL_FERMEE: EtatModal<never> = {
  cible: null,
  estOuverte: false,
  cle: 0,
};

export function ouvrirModal<Cible>(
  etat: EtatModal<Cible>,
  cible: Cible | null,
): EtatModal<Cible> {
  return { cible, estOuverte: true, cle: etat.cle + 1 };
}

export function fermerModal<Cible>(etat: EtatModal<Cible>): EtatModal<Cible> {
  return { ...etat, estOuverte: false };
}

export function etatInitialModal<Cible>(
  cible: Cible | undefined,
): EtatModal<Cible> {
  return cible === undefined
    ? ETAT_MODAL_FERMEE
    : ouvrirModal(ETAT_MODAL_FERMEE, cible);
}
