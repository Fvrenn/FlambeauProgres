"use client";

import type {
  FieldErrors,
  UseFieldArrayReturn,
  UseFormRegister,
} from "react-hook-form";
import type { EtapeFormData } from "./etape-formulaire";

import {
  Button,
  Card,
  CardBody,
  Select,
  SelectItem,
  Switch,
  Textarea,
} from "@heroui/react";
import { TypeObjectif } from "@prisma/client";

import { OBJECTIF_VIDE } from "./etape-formulaire";

import { Icon } from "@/lib/icons";
import { EtatVide, Input } from "@/components/ui";

type OngletObjectifsEtapeProps = {
  objectifs: UseFieldArrayReturn<EtapeFormData, "objectifs">;
  register: UseFormRegister<EtapeFormData>;
  errors: FieldErrors<EtapeFormData>;
};

export function OngletObjectifsEtape({
  objectifs: { fields, append, remove },
  register,
  errors,
}: OngletObjectifsEtapeProps) {
  return (
    <div className="flex flex-col gap-4 py-2">
      <span className="px-1 text-small text-default-500">
        Définissez les objectifs initiaux pour cette étape.
      </span>

      <div className="flex flex-col gap-3">
        {fields.map((field, index) => (
          <Card
            key={field.id}
            className="border-none bg-dashboard-tab shadow-none"
          >
            <CardBody className="p-3 gap-3">
              <div className="flex justify-between items-start">
                <div className="flex flex-wrap gap-2 items-center w-full pr-8">
                  <Input
                    className="w-20"
                    label="Code"
                    placeholder="C1"
                    size="sm"
                    {...register(`objectifs.${index}.code`)}
                    errorMessage={errors.objectifs?.[index]?.code?.message}
                    isInvalid={!!errors.objectifs?.[index]?.code}
                  />
                  <Select
                    className="w-32"
                    defaultSelectedKeys={[field.type]}
                    label="Type"
                    size="sm"
                    {...register(`objectifs.${index}.type`)}
                  >
                    <SelectItem key={TypeObjectif.COMPETENCE}>
                      Compétence
                    </SelectItem>
                    <SelectItem key={TypeObjectif.REALISATION}>
                      Réalisation
                    </SelectItem>
                  </Select>
                  <div className="flex items-center">
                    <Switch
                      defaultSelected={field.fichiersRequis}
                      size="sm"
                      {...register(`objectifs.${index}.fichiersRequis`)}
                    >
                      <span className="text-tiny">
                        Preuve requise (réalisation)
                      </span>
                    </Switch>
                  </div>
                  <div className="flex items-center">
                    <Switch
                      defaultSelected={field.texteRequis}
                      size="sm"
                      {...register(`objectifs.${index}.texteRequis`)}
                    >
                      <span className="text-tiny">Texte</span>
                    </Switch>
                  </div>
                </div>
                <Button
                  isIconOnly
                  className="absolute top-2 right-2"
                  color="danger"
                  size="sm"
                  variant="light"
                  onPress={() => remove(index)}
                >
                  <Icon icon="solar:trash-bin-trash-linear" />
                </Button>
              </div>
              <Textarea
                label="Description"
                minRows={1}
                placeholder="Description de l'objectif..."
                size="sm"
                {...register(`objectifs.${index}.description`)}
                errorMessage={errors.objectifs?.[index]?.description?.message}
                isInvalid={!!errors.objectifs?.[index]?.description}
              />
            </CardBody>
          </Card>
        ))}
        {fields.length === 0 && (
          <EtatVide
            icone="solar:target-linear"
            message="Aucun objectif ajouté"
            variante="cadre"
          />
        )}
        <Button
          fullWidth
          className="border-dashed font-medium text-foreground"
          startContent={<Icon icon="solar:add-circle-linear" width={20} />}
          variant="bordered"
          onPress={() => append({ ...OBJECTIF_VIDE })}
        >
          Ajouter un objectif
        </Button>
      </div>
    </div>
  );
}
