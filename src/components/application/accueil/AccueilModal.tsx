"use client";

import type { EtatAccueil } from "@/services/accueil.service";

import React from "react";
import { useRouter } from "next/navigation";
import { Modal, ModalBody, ModalContent, ModalHeader } from "@heroui/react";

import { ChoixEtapes } from "./ChoixEtapes";
import { ChoixGroupe } from "./ChoixGroupe";
import { PiedAccueil } from "./PiedAccueil";

import {
  passerAccueil,
  terminerAccueil,
} from "@/actions/profil/accueil.actions";

const ETAPES_FORMULAIRE = ["Étapes déjà obtenues", "Ton groupe"];

type AccueilModalProps = {
  etat: EtatAccueil;
  isOpen: boolean;
  onClose: () => void;
  premiereConnexion?: boolean;
};

export function AccueilModal({
  etat,
  isOpen,
  onClose,
  premiereConnexion = false,
}: AccueilModalProps) {
  const router = useRouter();
  const initiales = etat.etapes
    .filter((etape) => etape.declaree)
    .map((etape) => etape.id);

  const [pas, setPas] = React.useState(0);
  const [selection, setSelection] = React.useState<string[]>(initiales);
  const [groupe, setGroupe] = React.useState<string | null>(etat.groupeActuel);
  const [erreur, setErreur] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const etapesModifiees =
    selection.length !== initiales.length ||
    selection.some((id) => !initiales.includes(id));
  const groupeModifie = groupe !== null && groupe !== etat.groupeActuel;

  const basculer = (etapeId: string) => {
    setSelection((courant) =>
      courant.includes(etapeId)
        ? courant.filter((id) => id !== etapeId)
        : [...courant, etapeId],
    );
  };

  const fermer = () => {
    setPas(0);
    setErreur(null);
    onClose();
  };

  const passer = () => {
    if (!premiereConnexion) {
      fermer();

      return;
    }

    setErreur(null);
    startTransition(async () => {
      const result = await passerAccueil();

      if (!result.success) {
        setErreur(result.error ?? "Une erreur est survenue");

        return;
      }

      fermer();
    });
  };

  const terminer = () => {
    if (!premiereConnexion && !etapesModifiees && !groupeModifie) {
      fermer();

      return;
    }

    setErreur(null);
    startTransition(async () => {
      const result = await terminerAccueil({
        etapeIds: etapesModifiees ? selection : null,
        groupe: groupeModifie ? groupe : null,
      });

      if (!result.success) {
        setErreur(result.error ?? "Une erreur est survenue");

        return;
      }

      fermer();
      router.refresh();
    });
  };

  return (
    <Modal
      backdrop="blur"
      classNames={{ base: "rounded-[24px]" }}
      hideCloseButton={premiereConnexion}
      isDismissable={!premiereConnexion}
      isKeyboardDismissDisabled={premiereConnexion}
      isOpen={isOpen}
      placement="center"
      scrollBehavior="inside"
      size="2xl"
      onClose={fermer}
    >
      <ModalContent className="bg-dashboard">
        <ModalHeader className="flex flex-col gap-1">
          <span className="text-lg font-semibold">
            {premiereConnexion
              ? "Bienvenue sur Flambeaux Progrès"
              : "Compléter mon profil"}
          </span>
          <span className="text-sm font-normal text-default-500">
            {pas + 1}/{ETAPES_FORMULAIRE.length} · {ETAPES_FORMULAIRE[pas]}
          </span>
        </ModalHeader>

        <ModalBody className="gap-4">
          {pas === 0 ? (
            <ChoixEtapes
              etapes={etat.etapes}
              selection={selection}
              onBasculer={basculer}
            />
          ) : (
            <ChoixGroupe
              groupe={groupe}
              groupeActuel={etat.groupeActuel}
              groupes={etat.groupes}
              onChange={setGroupe}
            />
          )}
          {premiereConnexion && (
            <p className="text-xs text-default-400">
              Tu pourras modifier ces informations plus tard depuis ton profil.
            </p>
          )}
          {erreur && (
            <p className="text-sm text-danger" role="alert">
              {erreur}
            </p>
          )}
        </ModalBody>

        <PiedAccueil
          estDernierPas={pas === ETAPES_FORMULAIRE.length - 1}
          estPremierPas={pas === 0}
          isPending={isPending}
          premiereConnexion={premiereConnexion}
          onPasser={passer}
          onRetour={() => setPas(pas - 1)}
          onSuivant={() => setPas(pas + 1)}
          onTerminer={terminer}
        />
      </ModalContent>
    </Modal>
  );
}
