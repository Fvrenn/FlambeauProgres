"use client";
import type { ResultatAction } from "@/types";

import { Button } from "@heroui/react";

import { Icon } from "@/lib/icons";
import { ConfirmPopover } from "@/components/ui";

interface ValiderRealisationProps {
  libelle: string;
  disabled?: boolean;
  onValidate: () => Promise<ResultatAction>;
}

export default function ValiderRealisation({
  libelle,
  disabled,
  onValidate,
}: ValiderRealisationProps) {
  return (
    <ConfirmPopover
      confirmLabel="Confirmer"
      intention="validation"
      message="Le fil sera clôturé. Vous pourrez revenir dessus tant que l'étape du chef n'est pas validée."
      titre={`Valider la ${libelle} ?`}
      onConfirm={onValidate}
    >
      <Button
        className="w-full font-medium bg-nav-active text-white data-[hover=true]:bg-nav-hover"
        isDisabled={disabled}
        startContent={<Icon icon="solar:check-circle-bold" width={18} />}
      >
        Valider la {libelle}
      </Button>
    </ConfirmPopover>
  );
}
