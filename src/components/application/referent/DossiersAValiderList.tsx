"use client";

import type { DossierAValider } from "@/types";
import type { EspaceSuivi } from "@/lib/espaces-suivi";

import React from "react";
import { Chip } from "@heroui/react";
import { useRouter } from "next/navigation";

import { Icon } from "@/lib/icons";
import { lienDossier } from "@/lib/espaces-suivi";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { BoutonOuvrirLigne } from "@/components/admin/BoutonOuvrirLigne";
import { CelluleUtilisateur } from "@/components/admin/CelluleUtilisateur";
import { Avatar, Card, CardBody, EtatVide } from "@/components/ui";

type DossiersAValiderListProps = {
  dossiers: DossierAValider[];
  espace: EspaceSuivi;
};

const columns: Column[] = [
  { key: "chefName", label: "CHEF", sortable: true },
  { key: "etape", label: "ÉTAPE" },
  { key: "statut", label: "STATUT" },
  { key: "actions", label: "ACTIONS" },
];

export default function DossiersAValiderList({
  dossiers,
  espace,
}: DossiersAValiderListProps) {
  const router = useRouter();

  if (dossiers.length === 0) {
    return (
      <EtatVide
        icone="solar:verified-check-linear"
        message="Aucun dossier complet en attente de révision finale."
      />
    );
  }

  const data = dossiers.map(({ chef, etape }) => ({
    ...chef,
    id: `${etape.id}-${chef.id}`,
    chefId: chef.id,
    chefName: chef.name,
    chefEmail: chef.email,
    etapeId: etape.id,
    etapeName: etape.name,
  }));

  const hrefDuDossier = (dossier: (typeof data)[number]) =>
    lienDossier(espace, dossier.chefId, dossier.etapeId);

  const renderCell = (chef: (typeof data)[number], columnKey: React.Key) => {
    switch (columnKey) {
      case "chefName":
        return <CelluleUtilisateur utilisateur={chef} />;
      case "etape":
        return (
          <span className="text-sm text-default-500">{chef.etapeName}</span>
        );
      case "statut":
        return (
          <Chip
            color="success"
            size="sm"
            startContent={
              <Icon icon="solar:verified-check-linear" width={14} />
            }
            variant="flat"
          >
            Prêt
          </Chip>
        );
      case "actions":
        return (
          <BoutonOuvrirLigne
            label="Réviser le dossier"
            onOuvrir={() => router.push(hrefDuDossier(chef))}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="hidden sm:block">
        <AdminDataTable
          columns={columns}
          data={data}
          renderCell={renderCell}
          searchPlaceholder="Rechercher un chef..."
          onRowAction={(key) => {
            const chef = data.find((item) => item.id === key);

            if (chef) router.push(hrefDuDossier(chef));
          }}
        />
      </div>

      <div className="flex flex-col gap-2 sm:hidden">
        {data.map((chef) => (
          <Card
            key={chef.id}
            isPressable
            className="w-full"
            onClick={() => router.push(hrefDuDossier(chef))}
          >
            <CardBody className="flex-row items-center gap-3">
              <Avatar name={chef.name} size="md" src={chef.image} />
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-sm font-semibold truncate">
                  {chef.name}
                </span>
                <span className="text-xs text-default-400 truncate">
                  {chef.etapeName}
                </span>
              </div>
              <Chip color="success" size="sm" variant="flat">
                Prêt
              </Chip>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}
