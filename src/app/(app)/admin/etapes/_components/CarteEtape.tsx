"use client";

import type { AdminEtapeListItem } from "@/types";

import Image from "next/image";
import Link from "next/link";
import { Button as HeroButton } from "@heroui/react";

import { Icon } from "@/lib/icons";
import { Card, CardBody } from "@/components/ui";

type CarteEtapeProps = {
  etape: AdminEtapeListItem;
  onModifier: () => void;
};

export function CarteEtape({ etape, onModifier }: CarteEtapeProps) {
  return (
    <Card isPressable className="w-full" onClick={onModifier}>
      <CardBody className="flex-row gap-4 items-start">
        <div className="flex-none">
          <div className="w-12 h-12 flex items-center justify-center">
            {etape.image_src ? (
              <Image
                alt={etape.name}
                className="object-contain"
                height={48}
                src={etape.image_src}
                width={48}
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center rounded-lg bg-dashboard-card text-lg font-bold text-default-400">
                {etape.number}
              </span>
            )}
          </div>
        </div>

        <div className="flex-grow flex flex-col gap-1 overflow-hidden">
          <div className="flex justify-between items-start">
            <span className="text-medium font-semibold truncate">
              {etape.name}
            </span>
            <div className="text-default-400">
              <Icon icon="solar:pen-linear" width={20} />
            </div>
          </div>
          <p className="text-tiny text-default-400 line-clamp-2">
            {etape.description}
          </p>

          <div className="flex justify-between items-center mt-2">
            <div className="flex items-center gap-1 text-tiny text-default-500">
              <Icon icon="solar:target-linear" width={14} />
              <span>{etape._count?.objectifs || 0} obj.</span>
            </div>

            <HeroButton
              as={Link}
              className="h-8"
              color="primary"
              endContent={<Icon icon="solar:settings-linear" />}
              href={`/admin/etapes/${etape.id}`}
              size="sm"
              variant="flat"
            >
              Gérer
            </HeroButton>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
