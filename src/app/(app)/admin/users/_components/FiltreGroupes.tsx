"use client";

import type { EffectifGroupe } from "@/lib/groupes";

import { Select, SelectItem } from "@heroui/react";

type FiltreGroupesProps = {
  effectifs: EffectifGroupe[];
  total: number;
  groupeFiltre: string | null;
  onChange: (groupe: string | null) => void;
};

export function FiltreGroupes({
  effectifs,
  total,
  groupeFiltre,
  onChange,
}: FiltreGroupesProps) {
  return (
    <Select
      aria-label="Filtrer par groupe"
      className="sm:max-w-72"
      classNames={{
        trigger:
          "bg-dashboard-panel shadow-inset-border data-[hover=true]:bg-dashboard-panel-hover",
        popoverContent: "bg-dashboard-panel border border-dashboard-border",
      }}
      label="Groupe"
      labelPlacement="outside"
      placeholder={`Tous les groupes (${total})`}
      selectedKeys={groupeFiltre ? [groupeFiltre] : []}
      size="sm"
      onSelectionChange={(keys) =>
        onChange((Array.from(keys)[0] as string | undefined) ?? null)
      }
    >
      {effectifs.map((effectif) => (
        <SelectItem key={effectif.cle} textValue={effectif.libelle}>
          <div className="flex items-center justify-between gap-3">
            <span>{effectif.libelle}</span>
            <span className="text-tiny text-default-500">
              {effectif.total} membre{effectif.total > 1 ? "s" : ""}
            </span>
          </div>
        </SelectItem>
      ))}
    </Select>
  );
}
