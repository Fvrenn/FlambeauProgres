"use client";

import type { Etape, TypeObjectif } from "@prisma/client";
import type { UserResume } from "@/types";
import type { EspaceSuivi } from "@/lib/espaces-suivi";
import type { ValiderEtapeAction } from "@/components/application/referent/ValidationFinaleButton";
import type { ObjectifRevise } from "./CarteObjectifRevise";

import { Divider, Button, Chip } from "@heroui/react";
import Link from "next/link";

import { BarreValidationEtape } from "./BarreValidationEtape";
import { CarteObjectifRevise } from "./CarteObjectifRevise";

import { Icon } from "@/lib/icons";
import { lienRetourDossier } from "@/lib/espaces-suivi";
import { Avatar, CLASSES_TITRE_PAGE, Card, CardBody } from "@/components/ui";
import { libelleEmail } from "@/lib/email-provisoire";

const SECTIONS: { type: TypeObjectif; titre: string }[] = [
  { type: "COMPETENCE", titre: "Compétences" },
  { type: "REALISATION", titre: "Réalisations" },
];

type RevisionClientProps = {
  chef: UserResume;
  etape: Pick<Etape, "id" | "name">;
  objectifs: ObjectifRevise[];
  estComplet: boolean;
  peutValider: boolean;
  refusValidation: string;
  espace: EspaceSuivi;
  validerEtape: ValiderEtapeAction;
};

export default function RevisionClient({
  chef,
  etape,
  objectifs,
  estComplet,
  peutValider,
  refusValidation,
  espace,
  validerEtape,
}: RevisionClientProps) {
  return (
    <div className="h-full max-h-screen flex flex-col md:overflow-hidden bg-dashboard">
      <div className="flex-shrink-0 px-4 pt-4 md:px-0 md:pt-0">
        <div className="flex items-center gap-2 text-default-500 mb-4 md:mb-6">
          <Button
            as={Link}
            className="pl-0 min-w-0"
            href={lienRetourDossier(espace, etape.id)}
            size="sm"
            startContent={<Icon icon="solar:arrow-left-linear" />}
            variant="light"
          >
            Retour
          </Button>
          <span>/</span>
          <span className="text-default-700 font-medium">
            {estComplet ? "Révision" : "Étape du chef"}
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h1 className={CLASSES_TITRE_PAGE}>
                {estComplet ? "Revue finale" : "Progression du chef"}
              </h1>
              {estComplet && (
                <Chip
                  className="bg-dashboard-card text-nav-active"
                  size="sm"
                  variant="flat"
                >
                  Dossier complet
                </Chip>
              )}
            </div>
            <p className="text-default-500">
              Étape concernée :{" "}
              <span className="font-medium text-foreground">{etape.name}</span>
            </p>
          </div>

          <Card className="bg-dashboard-panel self-start" size="sm">
            <CardBody className="flex-row items-center gap-3">
              <Avatar name={chef.name} size="sm" src={chef.image} />
              <div className="flex flex-col">
                <span className="font-medium text-foreground text-sm">
                  {chef.name}
                </span>
                <span className="text-default-500 text-xs">
                  {libelleEmail(chef.email)}
                </span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      <Divider className="my-5 bg-dashboard-border" />

      <div className="flex-1 overflow-y-auto px-4 md:px-0 md:pr-2 pb-24 md:pb-4 scrollbar-hide space-y-6">
        {SECTIONS.map(({ type, titre }) => {
          const objectifsDuType = objectifs.filter(
            (objectif) => objectif.type === type,
          );

          if (objectifsDuType.length === 0) {
            return null;
          }

          return (
            <section key={type}>
              <h5 className="text-sm font-medium text-default-500 mb-3">
                {titre} ({objectifsDuType.length})
              </h5>

              <div className="space-y-3">
                {objectifsDuType.map((objectif) => (
                  <CarteObjectifRevise
                    key={objectif.id}
                    espace={espace}
                    etapeId={etape.id}
                    objectif={objectif}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <BarreValidationEtape
        chefId={chef.id}
        etapeId={etape.id}
        peutValider={peutValider}
        refusValidation={refusValidation}
        validerEtape={validerEtape}
      />
    </div>
  );
}
