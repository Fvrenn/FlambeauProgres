"use client";

import type { AdminEtapeWithObjectifs } from "@/types";

import React from "react";

import { updateEtapeEcusson } from "@/app/(app)/admin/_actions/etape.actions";
import { DEFAULT_ETAPE_COLOR } from "@/lib/color";
import { REGLES_ICONE_ETAPE } from "@/lib/fichiers";
import { Button, FileDropzone, Input } from "@/components/ui";

type PanneauEcussonProps = {
  etape: Pick<AdminEtapeWithObjectifs, "id" | "couleur" | "image_src">;
};

export function PanneauEcusson({ etape }: PanneauEcussonProps) {
  const [icone, setIcone] = React.useState<File | null>(null);
  const [couleur, setCouleur] = React.useState(
    etape.couleur || DEFAULT_ETAPE_COLOR,
  );
  const [isPending, startTransition] = React.useTransition();
  const [erreur, setErreur] = React.useState<string | null>(null);

  const handleEnregistrer = () => {
    setErreur(null);
    startTransition(async () => {
      const result = await updateEtapeEcusson(
        etape.id,
        couleur,
        icone ?? undefined,
      );

      if (!result.success) {
        setErreur(result.error ?? "Une erreur est survenue");

        return;
      }

      setIcone(null);
    });
  };

  return (
    <div className="w-full md:w-1/3 flex flex-col gap-4 p-6 rounded-[22px] bg-dashboard-panel">
      <h2 className="text-[15px] font-bold">Écusson de l&apos;étape</h2>
      <FileDropzone
        aide="PNG uniquement, 1 Mo maximum"
        apercuActuel={etape.image_src}
        fichier={icone}
        label="Icône"
        regles={REGLES_ICONE_ETAPE}
        onChange={setIcone}
      />
      <div className="flex items-end gap-2">
        <input
          aria-label="Couleur de l'étape"
          className="h-10 w-12 shrink-0 cursor-pointer rounded-medium border border-dashboard-border bg-transparent p-1"
          type="color"
          value={couleur}
          onChange={(e) => setCouleur(e.target.value)}
        />
        <Input
          description="Couleur du curseur des onglets côté chef"
          label="Couleur des onglets"
          placeholder={DEFAULT_ETAPE_COLOR}
          size="sm"
          value={couleur}
          onValueChange={setCouleur}
        />
      </div>
      <Button
        fullWidth
        color="accent"
        isLoading={isPending}
        onClick={handleEnregistrer}
      >
        {isPending ? "Enregistrement..." : "Enregistrer l'écusson"}
      </Button>
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
    </div>
  );
}
