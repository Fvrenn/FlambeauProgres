"use client";

import { useEffect } from "react";
import { cn } from "@heroui/react";

import { Button } from "./button";

type ErreurPageProps = {
  error: Error & { digest?: string };
  retry: () => void;
  className?: string;
};

export function ErreurPage({ error, retry, className }: ErreurPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 p-6 text-center",
        className,
      )}
    >
      <h1 className="text-2xl font-semibold">Une erreur est survenue</h1>
      <p className="max-w-md text-default-500">
        Quelque chose s&apos;est mal passé. Vous pouvez réessayer.
      </p>
      <Button color="primary" onClick={() => retry()}>
        Réessayer
      </Button>
    </div>
  );
}
