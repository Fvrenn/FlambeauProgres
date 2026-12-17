"use client";

import type { Justification, Objectif } from "@prisma/client";
import type { EspaceSuivi } from "@/lib/espaces-suivi";

import { Button, Divider } from "@heroui/react";
import Link from "next/link";

import { filDisponible } from "@/lib/saisie-justification";
import { Icon } from "@/lib/icons";
import { lienDiscussion } from "@/lib/espaces-suivi";
import { Card, CardBody, StatusChip } from "@/components/ui";

export type ObjectifRevise = Objectif & {
  justifications: Justification[];
};

type CarteObjectifReviseProps = {
  objectif: ObjectifRevise;
  etapeId: string;
  espace: EspaceSuivi;
};

export function CarteObjectifRevise({
  objectif,
  etapeId,
  espace,
}: CarteObjectifReviseProps) {
  const justification = objectif.justifications[0] ?? null;
  const aUnFil = justification && filDisponible(justification.statut);

  return (
    <Card className="bg-dashboard-panel">
      <CardBody>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-nav-active bg-dashboard-card w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0">
            {objectif.code}
          </span>
          <p className="flex-1 text-medium font-medium text-foreground">
            {objectif.description}
          </p>
          <StatusChip statut={justification?.statut ?? null} />
        </div>
        <Divider className="bg-dashboard-border" />
        <p className="text-sm text-default-600 whitespace-pre-wrap leading-relaxed">
          {justification?.contenu || "Aucun contenu textuel."}
        </p>
        {aUnFil && (
          <Button
            as={Link}
            className="self-start bg-dashboard-tab data-[hover=true]:bg-dashboard-tab-hover"
            href={lienDiscussion(espace, etapeId, justification.id)}
            size="sm"
            startContent={<Icon icon="solar:chat-round-line-linear" />}
            variant="flat"
          >
            Ouvrir la discussion
          </Button>
        )}
      </CardBody>
    </Card>
  );
}
