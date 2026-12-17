import { cn } from "@heroui/react";

import { Icon } from "@/lib/icons";

const VARIANTES = {
  centre: "h-full flex-1 p-4",
  cadre: "rounded-large border border-dashed border-dashboard-border py-10",
} as const;

type EtatVideProps = {
  message: string;
  detail?: string;
  icone?: string;
  variante?: keyof typeof VARIANTES;
};

export function EtatVide({
  message,
  detail,
  icone,
  variante = "centre",
}: EtatVideProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 text-center text-default-500",
        VARIANTES[variante],
      )}
    >
      {icone && <Icon className="text-3xl" icon={icone} />}
      <p className="text-sm">{message}</p>
      {detail && <p className="text-tiny">{detail}</p>}
    </div>
  );
}
