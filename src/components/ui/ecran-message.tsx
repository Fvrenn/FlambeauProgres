import React from "react";
import { cn } from "@heroui/react";

const GABARITS = {
  page: "h-full min-h-64",
  ecran: "bg-dashboard h-screen",
} as const;

type EcranMessageProps = {
  gabarit?: keyof typeof GABARITS;
  code?: string;
  titre: string;
  description: string;
  action: React.ReactNode;
};

export function EcranMessage({
  gabarit = "page",
  code,
  titre,
  description,
  action,
}: EcranMessageProps) {
  const Racine = gabarit === "ecran" ? "main" : "div";

  return (
    <Racine
      className={cn(
        "flex flex-col items-center justify-center gap-4 p-6 text-center",
        GABARITS[gabarit],
      )}
    >
      {code && <p className="text-6xl font-bold text-default-300">{code}</p>}
      <h1 className="text-2xl font-semibold">{titre}</h1>
      <p className="max-w-md text-default-500">{description}</p>
      {action}
    </Racine>
  );
}
