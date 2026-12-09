"use client";

import type { SortDescriptor } from "@heroui/react";
import type {
  ColonneJournal,
  FiltreTypeJournal,
  ValidationEvent,
} from "@/lib/analytics";
import type { EspaceSuivi } from "@/lib/espaces-suivi";

import React from "react";
import Link from "next/link";
import {
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@heroui/react";

import { filtrerJournal, trierJournal, versCsv } from "@/lib/analytics";
import { telechargerCsv } from "@/lib/csv";
import { lienDiscussion } from "@/lib/espaces-suivi";
import { extrairePage } from "@/lib/pagination";
import { estNiveauEtape3 } from "@/lib/roles";
import { Icon } from "@/lib/icons";
import {
  Badge,
  Button,
  CLASSES_PAGINATION,
  CLASSES_TABLEAU,
  FiltreSegmente,
  Input,
} from "@/components/ui";

const LIGNES_PAR_PAGE = 20;

const COLONNES = [
  { key: "date", label: "Date", sortable: true },
  { key: "referentName", label: "Validé par", sortable: true },
  { key: "chefName", label: "Chef", sortable: true },
  { key: "etapeName", label: "Étape", sortable: true },
  { key: "objet", label: "Objet", sortable: false },
];

const TYPES = [
  { key: "TOUT", label: "Tout" },
  { key: "REALISATION", label: "Réalisations" },
  { key: "ETAPE", label: "Étapes" },
] as const;

const formatteurDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

type JournalTableProps = {
  evenements: ValidationEvent[];
  espace: Exclude<EspaceSuivi, "referent">;
};

export function JournalTable({ evenements, espace }: JournalTableProps) {
  const [recherche, setRecherche] = React.useState("");
  const [type, setType] = React.useState<FiltreTypeJournal>("TOUT");
  const [page, setPage] = React.useState(1);
  const [sortDescriptor, setSortDescriptor] = React.useState<SortDescriptor>({
    column: "date",
    direction: "descending",
  });

  const triees = trierJournal(
    filtrerJournal(evenements, { recherche, type }),
    sortDescriptor.column as ColonneJournal,
    sortDescriptor.direction,
  );
  const { lignes, pageCourante, nombreDePages } = extrairePage(
    triees,
    page,
    LIGNES_PAR_PAGE,
  );

  const handleRecherche = (valeur: string) => {
    setRecherche(valeur);
    setPage(1);
  };

  const handleType = (valeur: FiltreTypeJournal) => {
    setType(valeur);
    setPage(1);
  };

  const handleExport = () => {
    telechargerCsv(
      versCsv(triees),
      `validations-${new Date().toISOString().slice(0, 10)}.csv`,
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            isClearable
            className="sm:max-w-72"
            placeholder="Chef, référent, étape, objectif…"
            startContent={<Icon icon="solar:magnifer-linear" />}
            value={recherche}
            onClear={() => handleRecherche("")}
            onValueChange={handleRecherche}
          />
          <FiltreSegmente options={TYPES} valeur={type} onChange={handleType} />
        </div>
        <Button
          size="sm"
          startIcon="solar:download-minimalistic-linear"
          variant="flat"
          onClick={handleExport}
        >
          Export CSV
        </Button>
      </div>

      <Table
        aria-label="Historique des validations"
        classNames={CLASSES_TABLEAU}
        sortDescriptor={sortDescriptor}
        onSortChange={setSortDescriptor}
      >
        <TableHeader columns={COLONNES}>
          {(colonne) => (
            <TableColumn key={colonne.key} allowsSorting={colonne.sortable}>
              {colonne.label}
            </TableColumn>
          )}
        </TableHeader>
        <TableBody
          emptyContent="Aucune validation ne correspond"
          items={lignes}
        >
          {(evenement) => (
            <TableRow key={evenement.id}>
              {(cle) => (
                <TableCell>
                  <CelluleJournal
                    cle={cle}
                    espace={espace}
                    evenement={evenement}
                  />
                </TableCell>
              )}
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between px-2">
        <Pagination
          isCompact
          showControls
          classNames={CLASSES_PAGINATION}
          page={pageCourante}
          total={nombreDePages}
          onChange={setPage}
        />
        <span className="text-small text-default-400">
          {triees.length} validation{triees.length > 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}

type CelluleJournalProps = {
  cle: React.Key;
  evenement: ValidationEvent;
  espace: Exclude<EspaceSuivi, "referent">;
};

function CelluleJournal({ cle, evenement, espace }: CelluleJournalProps) {
  switch (cle) {
    case "date":
      return (
        <span className="tabular-nums whitespace-nowrap">
          {formatteurDate.format(evenement.date)}
        </span>
      );
    case "referentName":
      return <span className="font-medium">{evenement.referentName}</span>;
    case "chefName":
      return evenement.chefName;
    case "etapeName":
      return evenement.etapeName;
    case "objet":
      return <ObjetJournal espace={espace} evenement={evenement} />;
    default:
      return null;
  }
}

function ObjetJournal({
  evenement,
  espace,
}: Pick<CelluleJournalProps, "evenement" | "espace">) {
  return (
    <div className="flex items-center gap-2 max-w-96">
      <Badge color={evenement.type === "ETAPE" ? "secondary" : "default"}>
        {evenement.type === "ETAPE" ? "Étape" : "Réal."}
      </Badge>
      {evenement.justificationId ? (
        <Link
          className="truncate text-nav-active underline-offset-2 hover:underline"
          href={lienDiscussion(
            estNiveauEtape3(evenement.etapeNiveau) ? espace : "referent",
            evenement.etapeId,
            evenement.justificationId,
          )}
        >
          {evenement.objet}
        </Link>
      ) : (
        <span className="truncate">{evenement.objet}</span>
      )}
    </div>
  );
}
