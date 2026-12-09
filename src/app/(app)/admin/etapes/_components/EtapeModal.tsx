"use client";

import type { FieldErrors } from "react-hook-form";
import type { AdminEtapeListItem } from "@/types";

import React from "react";
import { Tab, Tabs } from "@heroui/react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  etapeSchema,
  type EtapeFormData,
  infosEnErreur,
  MESSAGE_ONGLET,
  type Onglet,
  ongletEnErreur,
  VALEURS_NOUVELLE_ETAPE,
  valeursDe,
} from "./etape-formulaire";
import { OngletInfosEtape } from "./OngletInfosEtape";
import { OngletObjectifsEtape } from "./OngletObjectifsEtape";

import {
  createEtape,
  updateEtape,
} from "@/app/(app)/admin/_actions/etape.actions";
import { Icon } from "@/lib/icons";
import { FormModal } from "@/components/admin/FormModal";
import { useSoumissionModal } from "@/components/admin/useSoumissionModal";

type EtapeModalProps = {
  isOpen: boolean;
  onClose: () => void;
  etape?: AdminEtapeListItem | null;
};

export default function EtapeModal({
  isOpen,
  onClose,
  etape,
}: EtapeModalProps) {
  const { isPending, erreur, setErreur, soumettre } =
    useSoumissionModal(onClose);
  const [icone, setIcone] = React.useState<File | null>(null);
  const [onglet, setOnglet] = React.useState<Onglet>("infos");

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<EtapeFormData>({
    resolver: zodResolver(etapeSchema),
    defaultValues: etape ? valeursDe(etape) : VALEURS_NOUVELLE_ETAPE,
  });

  const objectifs = useFieldArray({ control, name: "objectifs" });

  const onSubmit = (data: EtapeFormData) => {
    soumettre(() =>
      etape
        ? updateEtape(
            etape.id,
            {
              number: data.number,
              name: data.name,
              description: data.description,
              ordre: data.ordre,
              wpValue: data.wpValue,
            },
            icone ?? undefined,
          )
        : createEtape(data, icone ?? undefined),
    );
  };

  const onInvalid = (champsInvalides: FieldErrors<EtapeFormData>) => {
    const ongletAMontrer = ongletEnErreur(champsInvalides);

    setOnglet(ongletAMontrer);
    setErreur(MESSAGE_ONGLET[ongletAMontrer]);
  };

  return (
    <FormModal
      erreur={erreur}
      isOpen={isOpen}
      isPending={isPending}
      scrollBehavior="inside"
      size="3xl"
      submitLabel={etape ? "Mettre à jour" : "Créer l'étape"}
      title={etape ? "Modifier l'Étape" : "Créer une Étape"}
      onClose={onClose}
      onSubmit={handleSubmit(onSubmit, onInvalid)}
    >
      <Tabs
        fullWidth
        aria-label="Etape Options"
        selectedKey={onglet}
        onSelectionChange={(cle) => setOnglet(cle as Onglet)}
      >
        <Tab
          key="infos"
          title={
            <TitreOnglet
              enErreur={infosEnErreur(errors)}
              libelle="Informations"
            />
          }
        >
          <OngletInfosEtape
            errors={errors}
            etape={etape}
            icone={icone}
            register={register}
            onIconeChange={setIcone}
          />
        </Tab>

        {!etape && (
          <Tab
            key="objectifs"
            title={
              <TitreOnglet
                enErreur={!!errors.objectifs}
                libelle={`Objectifs (${objectifs.fields.length})`}
              />
            }
          >
            <OngletObjectifsEtape
              errors={errors}
              objectifs={objectifs}
              register={register}
            />
          </Tab>
        )}
      </Tabs>
    </FormModal>
  );
}

type TitreOngletProps = {
  libelle: string;
  enErreur: boolean;
};

function TitreOnglet({ libelle, enErreur }: TitreOngletProps) {
  return (
    <span
      className={`flex items-center gap-1.5 ${enErreur ? "text-danger" : ""}`}
    >
      {enErreur && <Icon icon="solar:danger-circle-linear" width={16} />}
      {libelle}
    </span>
  );
}
