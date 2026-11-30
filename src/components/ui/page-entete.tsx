import React from "react";
import { cn } from "@heroui/react";

export const CLASSES_TITRE_PAGE = "text-3xl font-extrabold";

export const CLASSES_MASQUE_SUR_MOBILE = "sr-only md:not-sr-only";

type PageEnteteProps = {
  titre: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
};

export function PageEntete({
  titre,
  description,
  action,
  className,
}: PageEnteteProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-start justify-between gap-3",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <h1 className={CLASSES_TITRE_PAGE}>{titre}</h1>
        {description && <p className="text-default-500">{description}</p>}
      </div>
      {action}
    </header>
  );
}
