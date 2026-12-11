"use client";

import type { EtatSaisieJustification } from "@/lib/saisie-justification";
import type { ResultatAction } from "@/types";

import { Button, ModalFooter } from "@heroui/react";

import { Icon } from "@/lib/icons";
import { libelleSoumission, peutSoumettre } from "@/lib/saisie-justification";
import { ConfirmPopover } from "@/components/ui";

const CLASSES_BOUTON_VALIDER =
  "bg-nav-active text-white data-[hover=true]:bg-nav-hover";

type PiedJustificationProps = {
  etat: EtatSaisieJustification;
  contenu: string;
  fichier: File | null;
  isPending: boolean;
  onFermer: () => void;
  onSoumettre: () => void;
  onAnnuler: () => Promise<ResultatAction>;
};

export function PiedJustification({
  etat,
  contenu,
  fichier,
  isPending,
  onFermer,
  onSoumettre,
  onAnnuler,
}: PiedJustificationProps) {
  const estDesactive = !peutSoumettre(etat, {
    contenu,
    aUnFichier: !!fichier,
  });

  return (
    <ModalFooter className="flex-wrap">
      {etat.peutAnnulerCompetence && (
        <ConfirmPopover
          confirmLabel="Annuler la validation"
          message="La compétence repassera en brouillon, ton texte est conservé."
          titre="Annuler cette compétence ?"
          onConfirm={onAnnuler}
        >
          <Button
            className="mr-auto"
            color="danger"
            isDisabled={isPending}
            startContent={<Icon icon="solar:undo-left-linear" width={18} />}
            variant="flat"
          >
            Annuler la validation
          </Button>
        </ConfirmPopover>
      )}
      <Button
        color="danger"
        isDisabled={isPending}
        variant="light"
        onPress={onFermer}
      >
        Fermer
      </Button>

      <Button
        className={CLASSES_BOUTON_VALIDER}
        isDisabled={estDesactive || isPending}
        isLoading={isPending}
        startContent={
          !etat.estCompetence &&
          !isPending && <Icon icon="solar:plain-linear" width={20} />
        }
        onPress={onSoumettre}
      >
        {libelleSoumission(etat)}
      </Button>
    </ModalFooter>
  );
}
