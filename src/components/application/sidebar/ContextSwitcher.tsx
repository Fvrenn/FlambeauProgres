"use client";

import type { EtapeSuivieAffichee, SessionUser } from "@/types";
import type { EspaceAccessible } from "@/lib/navigation-par-role";

import React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  Spacer,
  Button,
} from "@heroui/react";
import Image from "next/image";
import { cn } from "@heroui/react";

import { DropdownIcon } from "./IconesContexte";
import { sectionsDuMenu } from "./sections-du-menu";

import {
  libelleContexte,
  sansEspaceCourant,
  sansEtapeCourante,
} from "@/lib/vue";
import { Avatar } from "@/components/ui";

import "./ContextSwitcher.css";

const DELAI_RETRAIT_MENU_MS = 200;

type ContextSwitcherProps = {
  compte: Pick<SessionUser, "name" | "image">;
  espaces: EspaceAccessible[];
  etapesSuivies: EtapeSuivieAffichee[];
  isCompact?: boolean;
  triggerClassName?: string;
};

export default function ContextSwitcher({
  compte,
  espaces,
  etapesSuivies,
  isCompact,
  triggerClassName,
}: ContextSwitcherProps) {
  const pathname = usePathname();
  const etapeCouranteId = useSearchParams().get("etapeId");
  const etapeCourante = etapesSuivies.find(({ id }) => id === etapeCouranteId);
  const [menuOuvert, setMenuOuvert] = React.useState(false);
  const [menuEnFermeture, setMenuEnFermeture] = React.useState(false);
  const [etapesDepliees, setEtapesDepliees] = React.useState(false);
  const minuteurFermeture =
    React.useRef<ReturnType<typeof setTimeout>>(undefined);

  React.useEffect(() => () => clearTimeout(minuteurFermeture.current), []);

  const changerOuvertureMenu = (ouvert: boolean) => {
    clearTimeout(minuteurFermeture.current);

    if (ouvert) {
      setMenuEnFermeture(false);
      setMenuOuvert(true);
      setEtapesDepliees(false);

      return;
    }

    setMenuEnFermeture(true);
    minuteurFermeture.current = setTimeout(() => {
      setMenuOuvert(false);
      setMenuEnFermeture(false);
    }, DELAI_RETRAIT_MENU_MS);
  };

  const handleBasculerEtapes = () => setEtapesDepliees((deplie) => !deplie);

  return (
    <div className="flex flex-col">
      <Dropdown
        disableAnimation
        classNames={{
          base: cn(
            "menu-contexte",
            menuEnFermeture && "menu-contexte--fermeture",
          ),
          content:
            "menu-contexte-contenu w-[256px] bg-dashboard-panel border border-dashboard-border justify-start overflow-y-auto",
        }}
        isOpen={menuOuvert}
        placement={isCompact ? "right-start" : "bottom-end"}
        onOpenChange={changerOuvertureMenu}
      >
        <DropdownTrigger>
          {declencheur({
            compte,
            etapeCourante,
            isCompact,
            libelle: libelleContexte(pathname, etapeCourante),
            triggerClassName,
          })}
        </DropdownTrigger>
        <DropdownMenu
          aria-label="Menu de Contexte"
          itemClasses={{
            base: [
              "data-[hover=true]:border-divider",
              "data-[hover=true]:bg-dashboard-tab",
            ],
            title: "whitespace-normal break-words",
          }}
          variant="faded"
        >
          {sectionsDuMenu(
            sansEspaceCourant(espaces, pathname),
            sansEtapeCourante(etapesSuivies, etapeCouranteId),
            { etapesDepliees, onBasculerEtapes: handleBasculerEtapes },
          )}
        </DropdownMenu>
      </Dropdown>
      <Spacer y={8} />
    </div>
  );
}

type DeclencheurProps = Pick<
  ContextSwitcherProps,
  "compte" | "isCompact" | "triggerClassName"
> & {
  etapeCourante?: EtapeSuivieAffichee;
  libelle: string;
};

function declencheur({
  compte,
  etapeCourante,
  isCompact,
  libelle,
  triggerClassName,
}: DeclencheurProps) {
  const avatarOuEcusson = (tailleEcusson: number, classesEcusson: string) =>
    etapeCourante?.image_src ? (
      <Image
        alt={`Écusson ${etapeCourante.name}`}
        className={classesEcusson}
        height={tailleEcusson}
        src={etapeCourante.image_src}
        width={tailleEcusson}
      />
    ) : (
      <Avatar name={compte.name} size="sm" src={compte.image} />
    );

  if (isCompact) {
    return (
      <Button isIconOnly className="w-10 h-10 rounded-full">
        {avatarOuEcusson(32, "rounded-full object-contain")}
      </Button>
    );
  }

  return (
    <Button
      fullWidth
      className={cn(
        "h-auto justify-between gap-3 whitespace-normal rounded-xl border-1 border-divider p-2",
        triggerClassName ?? "bg-dashboard-card",
      )}
      endContent={<DropdownIcon />}
    >
      <div className="flex min-w-0 w-full items-center gap-2">
        {avatarOuEcusson(36, "shrink-0 object-contain")}
        <div className="flex min-w-0 flex-col text-left">
          <p className="text-small font-medium text-foreground">
            {compte.name}
          </p>
          <p className="text-tiny text-default-400">{libelle}</p>
        </div>
      </div>
    </Button>
  );
}
