"use client";

import type { Objectif } from "@prisma/client";
import type { AdminEtapeWithObjectifs } from "@/types";

import React from "react";
import { Chip, Tooltip, Breadcrumbs, BreadcrumbItem } from "@heroui/react";

import ObjectifModal from "../_components/ObjectifModal";
import { PanneauEcusson } from "../_components/PanneauEcusson";

import { deleteObjectif } from "@/app/(app)/admin/_actions/objectif.actions";
import { Icon } from "@/lib/icons";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { useOuvertureModal } from "@/components/ui/useOuvertureModal";
import {
  Button,
  ConfirmPopover,
  PageEntete,
  PageEnveloppe,
} from "@/components/ui";

type EtapeDetailClientPageProps = {
  etape: AdminEtapeWithObjectifs;
};

const columns: Column[] = [
  { key: "code", label: "CODE", sortable: true },
  { key: "description", label: "DESCRIPTION", sortable: true },
  { key: "type", label: "TYPE", sortable: true },
  { key: "fichiers", label: "FICHIERS" },
  { key: "texte", label: "TEXTE" },
  { key: "actions", label: "ACTIONS" },
];

export default function EtapeDetailClientPage({
  etape,
}: EtapeDetailClientPageProps) {
  const modale = useOuvertureModal<Objectif>();
  const renderCell = (objectif: Objectif, columnKey: React.Key) => {
    switch (columnKey) {
      case "code":
        return <span className="font-bold">{objectif.code}</span>;
      case "description":
        return <span className="text-small">{objectif.description}</span>;
      case "type":
        return (
          <Chip
            color={objectif.type === "COMPETENCE" ? "primary" : "success"}
            size="sm"
            variant="flat"
          >
            {objectif.type}
          </Chip>
        );
      case "fichiers":
        return objectif.fichiersRequis ? (
          <Icon
            className="text-success text-lg"
            icon="solar:file-check-linear"
          />
        ) : (
          <span className="text-default-300">-</span>
        );
      case "texte":
        return objectif.texteRequis ? (
          <Icon
            className="text-success text-lg"
            icon="solar:document-text-linear"
          />
        ) : (
          <span className="text-default-300">-</span>
        );
      case "actions":
        return (
          <div className="relative flex items-center gap-2">
            <Tooltip content="Modifier">
              <button
                className="text-lg text-default-400 cursor-pointer active:opacity-50"
                type="button"
                onClick={() => modale.modifier(objectif)}
              >
                <Icon icon="solar:pen-linear" />
              </button>
            </Tooltip>
            <ConfirmPopover
              confirmLabel="Supprimer"
              message="Impossible si des chefs ont déjà déposé des justifications sur cet objectif : leur travail ne peut pas être effacé."
              titre={`Supprimer l'objectif ${objectif.code} ?`}
              onConfirm={() => deleteObjectif(objectif.id)}
            >
              <button
                aria-label={`Supprimer l'objectif ${objectif.code}`}
                className="text-lg text-danger cursor-pointer active:opacity-50"
                type="button"
              >
                <Icon icon="solar:trash-bin-trash-linear" />
              </button>
            </ConfirmPopover>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <PageEnveloppe>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/etapes">Étapes</BreadcrumbItem>
        <BreadcrumbItem>{etape.name}</BreadcrumbItem>
      </Breadcrumbs>

      <PageEntete titre={etape.name} />

      <div className="flex flex-col md:flex-row gap-6 items-start">
        <PanneauEcusson etape={etape} />

        <div className="w-full md:w-2/3 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">
              Objectifs ({etape.objectifs.length})
            </h2>
            <Button
              color="accent"
              endIcon="solar:add-circle-linear"
              onClick={modale.creer}
            >
              Ajouter un objectif
            </Button>
          </div>

          <AdminDataTable
            columns={columns}
            data={etape.objectifs}
            renderCell={renderCell}
            rowsPerPage={5}
            searchPlaceholder="Rechercher un objectif..."
          />
        </div>
      </div>

      <ObjectifModal
        key={modale.cle}
        etapeId={etape.id}
        isOpen={modale.estOuverte}
        objectif={modale.cible}
        onClose={modale.fermer}
      />
    </PageEnveloppe>
  );
}
