"use client";

import type { LigneSynthese } from "@/lib/suivi";

import {
  Chip,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@heroui/react";

import { TOUS } from "@/lib/suivi-filtres";
import { CLASSES_TABLEAU } from "@/components/ui";

const COLONNES = [
  { key: "etape", label: "Étape" },
  { key: "aEvaluer", label: "À évaluer" },
  { key: "enAttenteDuChef", label: "En attente du chef" },
  { key: "aValider", label: "Dossiers à valider" },
];

type SyntheseParEtapeProps = {
  synthese: LigneSynthese[];
  etapeId: string;
  onChoisirEtape: (etapeId: string) => void;
};

export function SyntheseParEtape({
  synthese,
  etapeId,
  onChoisirEtape,
}: SyntheseParEtapeProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold">Par étape</h2>
        <p className="text-tiny text-default-500">
          Cliquez sur une étape pour n&apos;afficher qu&apos;elle dans le
          détail.
        </p>
      </div>
      <Table
        aria-label="Ce qui reste à traiter, par étape"
        classNames={CLASSES_TABLEAU}
        selectedKeys={etapeId === TOUS ? [] : [etapeId]}
        selectionMode="single"
        onSelectionChange={(cles) => {
          const [cle] = cles === "all" ? [] : [...cles];

          onChoisirEtape(cle ? String(cle) : TOUS);
        }}
      >
        <TableHeader columns={COLONNES}>
          {(colonne) => (
            <TableColumn key={colonne.key}>{colonne.label}</TableColumn>
          )}
        </TableHeader>
        <TableBody emptyContent="Rien en attente" items={synthese}>
          {(ligne) => (
            <TableRow key={ligne.id} className="cursor-pointer">
              <TableCell className="font-medium">{ligne.name}</TableCell>
              <TableCell>
                <Compteur couleur="warning" valeur={ligne.aEvaluer} />
              </TableCell>
              <TableCell>
                <Compteur couleur="default" valeur={ligne.enAttenteDuChef} />
              </TableCell>
              <TableCell>
                <Compteur couleur="success" valeur={ligne.aValider} />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </section>
  );
}

type CompteurProps = {
  valeur: number;
  couleur: "warning" | "default" | "success";
};

function Compteur({ valeur, couleur }: CompteurProps) {
  return valeur > 0 ? (
    <Chip color={couleur} size="sm" variant="flat">
      {valeur}
    </Chip>
  ) : (
    <span className="text-default-300">0</span>
  );
}
