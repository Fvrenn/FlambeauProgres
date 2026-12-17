"use client";

import type { LigneAttente, TypeAttente } from "@/lib/suivi";

import { useRouter } from "next/navigation";
import {
  Chip,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@heroui/react";

import { SEUIL_ATTENTE_LONGUE_JOURS, libelleAnciennete } from "./format";

import { nomGroupe } from "@/lib/suivi";
import { BoutonOuvrirLigne } from "@/components/admin/BoutonOuvrirLigne";
import { CelluleUtilisateur } from "@/components/admin/CelluleUtilisateur";
import { CLASSES_TABLEAU } from "@/components/ui";

const STATUTS: Record<
  TypeAttente,
  { label: string; couleur: "warning" | "default" | "success" }
> = {
  "a-evaluer": { label: "À évaluer", couleur: "warning" },
  "attente-chef": { label: "En attente du chef", couleur: "default" },
  "a-valider": { label: "Dossier à valider", couleur: "success" },
};

const COLONNES = [
  { key: "chef", label: "Chef" },
  { key: "groupe", label: "Groupe" },
  { key: "etape", label: "Étape" },
  { key: "objet", label: "Objet" },
  { key: "statut", label: "Statut" },
  { key: "depuis", label: "Depuis" },
  { key: "actions", label: "" },
];

type TableauEnAttenteProps = {
  lignes: LigneAttente[];
  pageCourante: number;
  nombreDePages: number;
  onChangerPage: (page: number) => void;
};

export function TableauEnAttente({
  lignes,
  pageCourante,
  nombreDePages,
  onChangerPage,
}: TableauEnAttenteProps) {
  const router = useRouter();

  return (
    <Table
      aria-label="Détail de ce qui reste à traiter"
      bottomContent={
        nombreDePages > 1 && (
          <div className="flex justify-center py-2">
            <Pagination
              isCompact
              showControls
              page={pageCourante}
              total={nombreDePages}
              onChange={onChangerPage}
            />
          </div>
        )
      }
      classNames={CLASSES_TABLEAU}
    >
      <TableHeader columns={COLONNES}>
        {(colonne) => (
          <TableColumn key={colonne.key}>{colonne.label}</TableColumn>
        )}
      </TableHeader>
      <TableBody emptyContent="Rien ne correspond" items={lignes}>
        {(ligne) => (
          <TableRow key={ligne.id}>
            <TableCell>
              <CelluleUtilisateur utilisateur={ligne.chef} />
            </TableCell>
            <TableCell>{nomGroupe(ligne.chef)}</TableCell>
            <TableCell>{ligne.etape.name}</TableCell>
            <TableCell>
              <span className="line-clamp-2 max-w-96">{ligne.objet}</span>
            </TableCell>
            <TableCell>
              <Chip
                color={STATUTS[ligne.type].couleur}
                size="sm"
                variant="flat"
              >
                {STATUTS[ligne.type].label}
              </Chip>
            </TableCell>
            <TableCell>
              <span
                className={
                  (ligne.jours ?? 0) > SEUIL_ATTENTE_LONGUE_JOURS
                    ? "font-semibold text-warning-600 tabular-nums"
                    : "text-default-500 tabular-nums"
                }
              >
                {libelleAnciennete(ligne.jours)}
              </span>
            </TableCell>
            <TableCell>
              <BoutonOuvrirLigne
                label={`Ouvrir : ${ligne.objet}`}
                onOuvrir={() => router.push(ligne.lien)}
              />
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
