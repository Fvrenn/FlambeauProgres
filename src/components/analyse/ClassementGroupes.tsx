"use client";

import type { OrigineGroupe, ValidationsGroupe } from "@/lib/groupes";

import React from "react";

import { ClassementChart } from "./ClassementChart";

import { FiltreSegmente } from "@/components/ui";
import { classerGroupes } from "@/lib/groupes";

const ORIGINES: { key: OrigineGroupe; label: string }[] = [
  { key: "TOUTES", label: "Toutes" },
  { key: "APP", label: "Flambeaux Progrès" },
  { key: "PLATEFORME", label: "Plateforme" },
];

export function ClassementGroupes({
  groupes,
}: {
  groupes: ValidationsGroupe[];
}) {
  const [origine, setOrigine] = React.useState<OrigineGroupe>("TOUTES");

  const data = React.useMemo(
    () =>
      classerGroupes(groupes, origine).map((groupe) => ({
        id: groupe.cle,
        label: groupe.libelle,
        total: groupe.total,
      })),
    [groupes, origine],
  );

  return (
    <div className="flex flex-col gap-3">
      <FiltreSegmente
        className="flex-nowrap"
        libelle="Origine des validations"
        options={ORIGINES}
        valeur={origine}
        onChange={setOrigine}
      />

      <ClassementChart
        data={data}
        messageVide="Aucun groupe connu pour l'instant"
      />
    </div>
  );
}
