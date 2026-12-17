"use client";

import type { ResultatAction } from "@/types";

import { useState, useTransition } from "react";
import {
  Button,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
} from "@heroui/react";

import { Icon } from "@/lib/icons";

export type ValiderEtapeAction = (
  chefId: string,
  etapeId: string,
) => Promise<ResultatAction | void>;

type ValidationFinaleButtonProps = {
  chefId: string;
  etapeId: string;
  validerEtape: ValiderEtapeAction;
};

export default function ValidationFinaleButton({
  chefId,
  etapeId,
  validerEtape,
}: ValidationFinaleButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const { isOpen, onOpen, onOpenChange } = useDisclosure();

  const handleConfirmValidate = () => {
    setErreur(null);
    startTransition(async () => {
      const result = await validerEtape(chefId, etapeId);

      if (result && !result.success) {
        setErreur(result.error ?? "Erreur lors de la validation");
      }
    });
  };

  return (
    <>
      <Button
        className="w-full md:w-auto bg-nav-active text-white data-[hover=true]:bg-nav-hover"
        isLoading={isPending}
        startContent={!isPending && <Icon icon="solar:verified-check-linear" />}
        onPress={onOpen}
      >
        Valider l&apos;étape
      </Button>
      {erreur && (
        <p className="mt-2 text-xs text-danger" role="alert">
          {erreur}
        </p>
      )}

      <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
        <ModalContent className="bg-dashboard">
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1 border-b border-dashboard-border">
                Confirmation de la validation
              </ModalHeader>
              <ModalBody className="pt-4">
                <p>
                  Êtes-vous sûr de vouloir valider cette étape ? Cette action
                  est définitive et enverra une notification au chef.
                </p>
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Annuler
                </Button>
                <Button
                  className="bg-nav-active text-white data-[hover=true]:bg-nav-hover"
                  onPress={() => {
                    onClose();
                    handleConfirmValidate();
                  }}
                >
                  Confirmer la validation
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </>
  );
}
