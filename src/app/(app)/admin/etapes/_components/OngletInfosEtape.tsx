"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { AdminEtapeListItem } from "@/types";
import type { EtapeFormData } from "./etape-formulaire";

import { Textarea } from "@heroui/react";

import { REGLES_ICONE_ETAPE } from "@/lib/fichiers";
import { FileDropzone, Input } from "@/components/ui";

type OngletInfosEtapeProps = {
  register: UseFormRegister<EtapeFormData>;
  errors: FieldErrors<EtapeFormData>;
  etape?: AdminEtapeListItem | null;
  icone: File | null;
  onIconeChange: (icone: File | null) => void;
};

export function OngletInfosEtape({
  register,
  errors,
  etape,
  icone,
  onIconeChange,
}: OngletInfosEtapeProps) {
  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex flex-col sm:flex-row gap-4">
        <Input
          className="w-full sm:w-1/4"
          label="Numéro"
          placeholder="Ex: 2b"
          {...register("number")}
          errorMessage={errors.number?.message}
          isInvalid={!!errors.number}
        />
        <Input
          className="w-full sm:w-1/4"
          label="Ordre"
          type="number"
          {...register("ordre", { valueAsNumber: true })}
          errorMessage={errors.ordre?.message}
          isInvalid={!!errors.ordre}
        />
        <Input
          className="w-full sm:w-1/2"
          label="Nom"
          placeholder="Ex: Branche Petits Flambeaux"
          {...register("name")}
          errorMessage={errors.name?.message}
          isInvalid={!!errors.name}
        />
      </div>

      <Input
        className="w-full sm:w-1/3"
        description="Identifiant de la taxonomie progression de la plateforme (ex: 203)"
        label="Identifiant plateforme"
        placeholder="Ex: 203"
        {...register("wpValue")}
        errorMessage={errors.wpValue?.message}
        isInvalid={!!errors.wpValue}
      />

      <Textarea
        label="Description"
        placeholder="Description de l'étape..."
        {...register("description")}
        errorMessage={errors.description?.message}
        isInvalid={!!errors.description}
      />

      <FileDropzone
        aide="PNG uniquement, 1 Mo maximum"
        apercuActuel={etape?.image_src}
        fichier={icone}
        label="Icône de l'étape"
        regles={REGLES_ICONE_ETAPE}
        onChange={onIconeChange}
      />
    </div>
  );
}
