"use client";

import { ModalFooter } from "@heroui/react";

import { Button } from "@/components/ui";

type PiedAccueilProps = {
  estPremierPas: boolean;
  estDernierPas: boolean;
  premiereConnexion: boolean;
  isPending: boolean;
  onPasser: () => void;
  onRetour: () => void;
  onSuivant: () => void;
  onTerminer: () => void;
};

export function PiedAccueil({
  estPremierPas,
  estDernierPas,
  premiereConnexion,
  isPending,
  onPasser,
  onRetour,
  onSuivant,
  onTerminer,
}: PiedAccueilProps) {
  return (
    <ModalFooter className="flex-col-reverse items-stretch gap-2 md:flex-row md:items-center md:justify-end">
      {estPremierPas ? (
        <Button
          className="w-full md:w-auto"
          disabled={isPending}
          variant="ghost"
          onClick={onPasser}
        >
          {premiereConnexion ? "Passer" : "Annuler"}
        </Button>
      ) : (
        <Button
          className="w-full md:w-auto"
          disabled={isPending}
          variant="ghost"
          onClick={onRetour}
        >
          Retour
        </Button>
      )}
      {estDernierPas ? (
        <Button
          className="w-full bg-nav-active text-white hover:bg-nav-hover md:w-auto"
          isLoading={isPending}
          startIcon="solar:check-circle-bold"
          onClick={onTerminer}
        >
          Enregistrer
        </Button>
      ) : (
        <Button
          className="w-full bg-nav-active text-white hover:bg-nav-hover md:w-auto"
          disabled={isPending}
          onClick={onSuivant}
        >
          Suivant
        </Button>
      )}
    </ModalFooter>
  );
}
