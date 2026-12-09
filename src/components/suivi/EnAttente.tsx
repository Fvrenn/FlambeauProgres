"use client";

import type { LigneAttente, LigneSynthese } from "@/lib/suivi";
import type { FiltresEnAttente } from "@/lib/suivi-filtres";

import React from "react";

import { SEUIL_ATTENTE_LONGUE_JOURS } from "./format";
import { SelectGroupe } from "./SelectGroupe";
import { SyntheseParEtape } from "./SyntheseParEtape";
import { TableauEnAttente } from "./TableauEnAttente";

import { Icon } from "@/lib/icons";
import { extrairePage } from "@/lib/pagination";
import { filtrerEnAttente, listerGroupes, TOUS } from "@/lib/suivi-filtres";
import { Button, FiltreSegmente, Input } from "@/components/ui";

const LIGNES_PAR_PAGE = 15;

const FILTRES_STATUT = [
  { key: TOUS, label: "Tout" },
  { key: "a-evaluer", label: "À évaluer" },
  { key: "attente-chef", label: "En attente du chef" },
  { key: "a-valider", label: "Dossiers à valider" },
] as const;

type EnAttenteProps = {
  lignes: LigneAttente[];
  synthese: LigneSynthese[];
};

type EtatListe = FiltresEnAttente & { page: number };

const ETAT_INITIAL: EtatListe = {
  statut: TOUS,
  etapeId: TOUS,
  groupe: TOUS,
  recherche: "",
  page: 1,
};

export function EnAttente({ lignes, synthese }: EnAttenteProps) {
  const [etat, setEtat] = React.useState(ETAT_INITIAL);
  const { statut, etapeId, groupe, recherche, page } = etat;

  const modifierFiltre = (changement: Partial<Omit<EtatListe, "page">>) =>
    setEtat((courant) => ({ ...courant, ...changement, page: 1 }));
  const changerPage = (nouvellePage: number) =>
    setEtat((courant) => ({ ...courant, page: nouvellePage }));

  const {
    lignes: lignesPage,
    pageCourante,
    nombreDePages,
  } = extrairePage(
    filtrerEnAttente(lignes, { statut, etapeId, groupe, recherche }),
    page,
    LIGNES_PAR_PAGE,
  );

  return (
    <div className="flex flex-col gap-8">
      <SyntheseParEtape
        etapeId={etapeId}
        synthese={synthese}
        onChoisirEtape={(id) => modifierFiltre({ etapeId: id })}
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">Détail</h2>
          <p className="text-tiny text-default-500">
            Les éléments les plus anciens en premier. Au-delà de{" "}
            {SEUIL_ATTENTE_LONGUE_JOURS} jours, l&apos;ancienneté est signalée
            en orange.
          </p>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <FiltreSegmente
            options={FILTRES_STATUT}
            valeur={statut}
            onChange={(valeur) => modifierFiltre({ statut: valeur })}
          />
          <SelectGroupe
            className="lg:max-w-56"
            groupes={listerGroupes(lignes)}
            valeur={groupe}
            onChange={(valeur) => modifierFiltre({ groupe: valeur })}
          />
          <Input
            isClearable
            className="lg:max-w-72"
            placeholder="Chef, étape, objectif…"
            startContent={<Icon icon="solar:magnifer-linear" />}
            value={recherche}
            onClear={() => modifierFiltre({ recherche: "" })}
            onValueChange={(valeur) => modifierFiltre({ recherche: valeur })}
          />
          {etapeId !== TOUS && (
            <Button
              size="sm"
              startIcon="solar:close-circle-linear"
              variant="flat"
              onClick={() => modifierFiltre({ etapeId: TOUS })}
            >
              Toutes les étapes
            </Button>
          )}
        </div>

        <TableauEnAttente
          lignes={lignesPage}
          nombreDePages={nombreDePages}
          pageCourante={pageCourante}
          onChangerPage={changerPage}
        />
      </section>
    </div>
  );
}
