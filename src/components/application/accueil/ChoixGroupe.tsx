"use client";

import type { EtatAccueil } from "@/services/accueil.service";

import { Autocomplete, AutocompleteItem } from "@heroui/react";

type ChoixGroupeProps = {
  groupes: EtatAccueil["groupes"];
  groupe: string | null;
  groupeActuel: string | null;
  onChange: (groupe: string | null) => void;
};

export function ChoixGroupe({
  groupes,
  groupe,
  groupeActuel,
  onChange,
}: ChoixGroupeProps) {
  const libelleActuel = groupes.find(
    (candidat) => candidat.value === groupeActuel,
  )?.label;

  return (
    <>
      <p className="text-sm text-default-600">
        {libelleActuel ? (
          <>
            Sur la plateforme, ton groupe est{" "}
            <span className="font-semibold text-foreground">
              {libelleActuel}
            </span>
            . Si tu as changé de groupe, choisis le nouveau.
          </>
        ) : (
          "Aucun groupe n'est renseigné sur ton profil de la plateforme. Choisis le tien."
        )}
      </p>
      <Autocomplete
        defaultItems={groupes}
        label="Groupe"
        placeholder="Rechercher un groupe"
        selectedKey={groupe}
        onSelectionChange={(cle) => onChange(cle === null ? null : String(cle))}
      >
        {(item) => (
          <AutocompleteItem key={item.value}>{item.label}</AutocompleteItem>
        )}
      </Autocomplete>
    </>
  );
}
