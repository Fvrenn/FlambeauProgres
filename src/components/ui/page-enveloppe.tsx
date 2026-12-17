import React from "react";
import { cn } from "@heroui/react";

const GABARITS = {
  standard: "",
  compte: "w-full max-w-3xl pt-4 md:pt-6",
} as const;

type PageEnveloppeProps = {
  gabarit?: keyof typeof GABARITS;
  children: React.ReactNode;
};

export function PageEnveloppe({
  gabarit = "standard",
  children,
}: PageEnveloppeProps) {
  return (
    <div className={cn("flex flex-col gap-6", GABARITS[gabarit])}>
      {children}
    </div>
  );
}
