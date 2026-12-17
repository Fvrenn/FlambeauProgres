"use client";

import { Select, SelectItem, Textarea, Switch } from "@heroui/react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { TypeObjectif, type Objectif } from "@prisma/client";

import { OBJECTIF_VIDE } from "./etape-formulaire";

import {
  createObjectif,
  updateObjectif,
} from "@/app/(app)/admin/_actions/objectif.actions";
import { FormModal } from "@/components/admin/FormModal";
import { useSoumissionModal } from "@/components/admin/useSoumissionModal";
import { Input } from "@/components/ui";
import { objectifSchema } from "@/lib/schemas-admin";

type ObjectifFormData = z.infer<typeof objectifSchema>;

type ObjectifModalProps = {
  isOpen: boolean;
  onClose: () => void;
  objectif?: Objectif | null;
  etapeId: string;
};

export default function ObjectifModal({
  isOpen,
  onClose,
  objectif,
  etapeId,
}: ObjectifModalProps) {
  const { isPending, erreur, soumettre } = useSoumissionModal(onClose);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<ObjectifFormData>({
    resolver: zodResolver(objectifSchema),
    defaultValues: objectif
      ? {
          code: objectif.code,
          description: objectif.description,
          type: objectif.type,
          fichiersRequis: objectif.fichiersRequis,
          texteRequis: objectif.texteRequis,
        }
      : OBJECTIF_VIDE,
  });

  const [type, fichiersRequis, texteRequis] = useWatch({
    control,
    name: ["type", "fichiersRequis", "texteRequis"],
  });

  const onSubmit = (data: ObjectifFormData) => {
    soumettre(() =>
      objectif
        ? updateObjectif(objectif.id, data)
        : createObjectif(etapeId, data),
    );
  };

  return (
    <FormModal
      erreur={erreur}
      isOpen={isOpen}
      isPending={isPending}
      submitLabel={objectif ? "Mettre à jour" : "Créer"}
      title={objectif ? "Modifier l'Objectif" : "Créer un Objectif"}
      onClose={onClose}
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="flex gap-4">
        <Input
          className="w-1/3"
          label="Code"
          placeholder="Ex: C1"
          {...register("code")}
          errorMessage={errors.code?.message}
          isInvalid={!!errors.code}
        />
        <Select
          className="w-2/3"
          label="Type"
          placeholder="Choisir un type"
          selectedKeys={[type]}
          onChange={(e) => setValue("type", e.target.value as TypeObjectif)}
        >
          <SelectItem key={TypeObjectif.COMPETENCE}>Compétence</SelectItem>
          <SelectItem key={TypeObjectif.REALISATION}>Réalisation</SelectItem>
        </Select>
      </div>

      <Textarea
        label="Description"
        placeholder="Description de l'objectif..."
        {...register("description")}
        errorMessage={errors.description?.message}
        isInvalid={!!errors.description}
      />

      <div className="flex items-center justify-between py-2">
        <span className="text-small text-default-500">
          Preuve obligatoire pour une réalisation
        </span>
        <Switch
          aria-label="Preuve obligatoire pour une réalisation"
          isDisabled={type !== TypeObjectif.REALISATION}
          isSelected={fichiersRequis}
          onValueChange={(val) => setValue("fichiersRequis", val)}
        />
      </div>

      <div className="flex items-center justify-between py-2">
        <span className="text-small text-default-500">
          Texte obligatoire pour valider ?
        </span>
        <Switch
          aria-label="Texte obligatoire"
          isSelected={texteRequis}
          onValueChange={(val) => setValue("texteRequis", val)}
        />
      </div>
    </FormModal>
  );
}
