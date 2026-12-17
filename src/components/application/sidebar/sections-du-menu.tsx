import type { EtapeSuivieAffichee } from "@/types";
import type { EspaceAccessible } from "@/lib/navigation-par-role";

import { DropdownItem, DropdownSection, cn } from "@heroui/react";
import Link from "next/link";
import Image from "next/image";

import { DashboardIcon } from "./IconesContexte";

import { Icon } from "@/lib/icons";
import { peutReplierEtapes } from "@/lib/vue";
import { ROUTE_DECONNEXION } from "@/config/navigation";

const CLASSES_ICONE = "text-xl text-default-500 pointer-events-none shrink-0";

type RepliEtapes = {
  etapesDepliees: boolean;
  onBasculerEtapes: () => void;
};

export function sectionsDuMenu(
  espaces: EspaceAccessible[],
  etapes: EtapeSuivieAffichee[],
  repli: RepliEtapes,
) {
  return [
    ...(espaces.length > 0
      ? [
          <DropdownSection key="views" showDivider title="Changer de vue">
            {espaces.map(itemEspace)}
          </DropdownSection>,
        ]
      : []),
    ...partiesEtapes(etapes, repli),
    sectionCompte(),
  ];
}

function partiesEtapes(etapes: EtapeSuivieAffichee[], repli: RepliEtapes) {
  if (etapes.length === 0) {
    return [];
  }

  if (!peutReplierEtapes(etapes.length)) {
    return [
      <DropdownSection key="etapes" showDivider title="Étapes suivies">
        {etapes.map(itemEtape)}
      </DropdownSection>,
    ];
  }

  return [
    itemBasculeEtapes(etapes.length, repli),
    ...(repli.etapesDepliees
      ? [
          <DropdownSection key="etapes" showDivider>
            {etapes.map(itemEtape)}
          </DropdownSection>,
        ]
      : []),
  ];
}

function itemBasculeEtapes(
  nombreEtapes: number,
  { etapesDepliees, onBasculerEtapes }: RepliEtapes,
) {
  return (
    <DropdownItem
      key="etapes-bascule"
      aria-expanded={etapesDepliees}
      closeOnSelect={false}
      endContent={
        <span className="flex items-center gap-1 text-tiny text-default-400">
          {nombreEtapes}
          <Icon
            className={cn(
              "text-base transition-transform duration-fast motion-reduce:transition-none",
              etapesDepliees && "rotate-90",
            )}
            icon="solar:alt-arrow-right-linear"
          />
        </span>
      }
      showDivider={!etapesDepliees}
      onPress={onBasculerEtapes}
    >
      Étapes suivies
    </DropdownItem>
  );
}

function sectionCompte() {
  return (
    <DropdownSection key="account" title="Compte">
      <DropdownItem
        key="profil"
        href="/profil"
        startContent={
          <Icon className={CLASSES_ICONE} icon="solar:user-linear" />
        }
      >
        Profil
      </DropdownItem>
      <DropdownItem
        key="logout"
        className="text-danger"
        color="danger"
        startContent={
          <Icon
            className={`${CLASSES_ICONE} text-danger`}
            icon="solar:logout-2-linear"
          />
        }
        onPress={() => {
          window.location.href = ROUTE_DECONNEXION;
        }}
      >
        Déconnexion
      </DropdownItem>
    </DropdownSection>
  );
}

function itemEspace({ vue, titre, description, href }: EspaceAccessible) {
  return (
    <DropdownItem
      key={vue}
      as={Link}
      description={description}
      href={href}
      startContent={<DashboardIcon className={CLASSES_ICONE} />}
    >
      {titre}
    </DropdownItem>
  );
}

function itemEtape(etape: EtapeSuivieAffichee) {
  return (
    <DropdownItem
      key={`etape-suivie-${etape.id}`}
      as={Link}
      href={`/referent/dashboard?etapeId=${etape.id}`}
      startContent={
        etape.image_src ? (
          <Image
            alt={`Écusson ${etape.name}`}
            className="shrink-0 object-contain"
            height={24}
            src={etape.image_src}
            width={24}
          />
        ) : (
          <DashboardIcon className={CLASSES_ICONE} />
        )
      }
    >
      {etape.name}
    </DropdownItem>
  );
}
