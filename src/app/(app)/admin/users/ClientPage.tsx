"use client";

import type { UserAdminAvecRoles } from "@/types";

import React from "react";
import { Tooltip } from "@heroui/react";

import { CarteUtilisateur } from "./_components/CarteUtilisateur";
import { FiltreGroupes } from "./_components/FiltreGroupes";
import UserModal from "./_components/UserModal";

import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { CelluleUtilisateur } from "@/components/admin/CelluleUtilisateur";
import { useOuvertureModal } from "@/components/ui/useOuvertureModal";
import {
  Badge,
  Button,
  EtatVide,
  PageEntete,
  PageEnveloppe,
} from "@/components/ui";
import { roleColorMap, roleLabelMap } from "@/lib/roles";
import { cleGroupe, compterParGroupe } from "@/lib/groupes";

type UsersClientPageProps = {
  users: UserAdminAvecRoles[];
};

const columns: Column[] = [
  { key: "user", label: "UTILISATEUR", sortable: true },
  { key: "groupe", label: "GROUPE", sortable: true },
  { key: "role", label: "RÔLE", sortable: true },
  { key: "actions", label: "ACTIONS" },
];

function estModifiable(user: UserAdminAvecRoles): boolean {
  return user.rolesDonnables.length > 0;
}

export default function UsersClientPage({ users }: UsersClientPageProps) {
  const modale = useOuvertureModal<UserAdminAvecRoles>();
  const [groupeFiltre, setGroupeFiltre] = React.useState<string | null>(null);

  const effectifs = compterParGroupe(users);
  const usersAffiches = groupeFiltre
    ? users.filter((user) => cleGroupe(user.groupe) === groupeFiltre)
    : users;

  const handleEdit = (user: UserAdminAvecRoles) => {
    if (!estModifiable(user)) {
      return;
    }

    modale.modifier(user);
  };

  const renderCell = (user: UserAdminAvecRoles, columnKey: React.Key) => {
    const cellValue = user[columnKey as keyof UserAdminAvecRoles];

    switch (columnKey) {
      case "user":
        return <CelluleUtilisateur utilisateur={user} />;
      case "groupe":
        return user.groupe ? (
          <span className="text-small">{user.groupe}</span>
        ) : (
          <span className="text-small text-default-400">Sans groupe</span>
        );
      case "role":
        return (
          <Badge color={roleColorMap[user.role]}>
            {roleLabelMap[user.role]}
          </Badge>
        );
      case "actions":
        return (
          <div className="flex items-center justify-end w-full pr-8">
            {estModifiable(user) && (
              <Tooltip content="Modifier l'utilisateur">
                <Button
                  isIconOnly
                  color="default"
                  size="sm"
                  startIcon="solar:pen-linear"
                  variant="ghost"
                  onClick={() => handleEdit(user)}
                />
              </Tooltip>
            )}
          </div>
        );
      default:
        return cellValue as React.ReactNode;
    }
  };

  return (
    <PageEnveloppe>
      <PageEntete titre="Gestion des Utilisateurs" />

      <FiltreGroupes
        effectifs={effectifs}
        groupeFiltre={groupeFiltre}
        total={users.length}
        onChange={setGroupeFiltre}
      />

      <div className="hidden sm:block">
        <AdminDataTable
          key={groupeFiltre ?? "tous"}
          columns={columns}
          data={usersAffiches}
          renderCell={renderCell}
          searchPlaceholder="Rechercher un utilisateur..."
        />
      </div>

      <div className="flex flex-col gap-3 sm:hidden">
        {usersAffiches.length === 0 && (
          <EtatVide
            message="Aucun utilisateur pour le moment."
            variante="cadre"
          />
        )}
        {usersAffiches.map((user) => (
          <CarteUtilisateur
            key={user.id}
            modifiable={estModifiable(user)}
            user={user}
            onModifier={() => handleEdit(user)}
          />
        ))}
      </div>

      {modale.cible && (
        <UserModal
          key={modale.cle}
          isOpen={modale.estOuverte}
          user={modale.cible}
          onClose={modale.fermer}
        />
      )}
    </PageEnveloppe>
  );
}
