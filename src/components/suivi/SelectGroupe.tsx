"use client";

import { Select, SelectItem } from "@heroui/react";

import { TOUS } from "@/lib/suivi-filtres";

type SelectGroupeProps = {
  groupes: string[];
  valeur: string;
  onChange: (groupe: string) => void;
  className: string;
};

export function SelectGroupe({
  groupes,
  valeur,
  onChange,
  className,
}: SelectGroupeProps) {
  return (
    <Select
      aria-label="Groupe"
      className={className}
      selectedKeys={[valeur]}
      size="sm"
      onSelectionChange={(cles) => onChange(String([...cles][0] ?? TOUS))}
    >
      {[TOUS, ...groupes].map((option) => (
        <SelectItem key={option}>
          {option === TOUS ? "Tous les groupes" : option}
        </SelectItem>
      ))}
    </Select>
  );
}
