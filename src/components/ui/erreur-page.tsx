"use client";

import type { ComponentProps } from "react";

import { useEffect } from "react";

import { Button } from "./button";
import { EcranMessage } from "./ecran-message";

type ErreurPageProps = {
  error: Error & { digest?: string };
  retry: () => void;
  gabarit?: ComponentProps<typeof EcranMessage>["gabarit"];
};

export function ErreurPage({ error, retry, gabarit }: ErreurPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EcranMessage
      action={
        <Button color="primary" onClick={() => retry()}>
          Réessayer
        </Button>
      }
      description="Quelque chose s'est mal passé. Vous pouvez réessayer."
      gabarit={gabarit}
      titre="Une erreur est survenue"
    />
  );
}
