"use client";

import React from "react";
import { Chip, Listbox, ListboxItem, Tooltip, cn } from "@heroui/react";

import { Icon } from "@/lib/icons";
import "./sidebar.css";

export type SidebarItem = {
  key: string;
  title: string;
  icon: string;
  href: string;
  compteur?: number;
};

export type SidebarNavItemClassNames = {
  base: string;
  title: string;
  icon: string;
};

type SidebarProps = {
  items: SidebarItem[];
  isCompact?: boolean;
  cleActive: string;
  onItemSelect?: (key: string) => void;
  navItemClassNames: SidebarNavItemClassNames;
};

type AffichageEntree = {
  isCompact?: boolean;
  classesIcone: string;
};

export default function Sidebar({
  items,
  isCompact,
  cleActive,
  onItemSelect,
  navItemClassNames,
}: SidebarProps) {
  const [selection, setSelection] = React.useState<string | undefined>(
    cleActive,
  );
  const [cleSuivie, setCleSuivie] = React.useState(cleActive);

  if (cleSuivie !== cleActive) {
    setCleSuivie(cleActive);
    setSelection(cleActive);
  }

  return (
    <Listbox
      key={isCompact ? "compact" : "default"}
      hideSelectedIcon
      aria-label="Navigation principale"
      as="nav"
      className="list-none"
      classNames={{ list: "items-center" }}
      color="default"
      itemClasses={{
        base: cn(
          "px-3 min-h-11 rounded-large h-[44px]",
          navItemClassNames.base,
          { "w-11 h-11 gap-0 p-0": isCompact },
        ),
        title: navItemClassNames.title,
      }}
      items={items}
      selectedKeys={new Set(selection ? [selection] : [])}
      selectionMode="single"
      variant="flat"
      onAction={(key) => onItemSelect?.(String(key))}
      onSelectionChange={(keys) => {
        const [key] = keys === "all" ? [] : keys;

        setSelection(key === undefined ? undefined : String(key));
      }}
    >
      {(item) =>
        renderEntree(item, { isCompact, classesIcone: navItemClassNames.icon })
      }
    </Listbox>
  );
}

function renderEntree(
  item: SidebarItem,
  { isCompact, classesIcone }: AffichageEntree,
) {
  const icone = <Icon className={classesIcone} icon={item.icon} width={24} />;

  return (
    <ListboxItem
      key={item.key}
      endContent={
        !isCompact && item.compteur ? (
          <Chip color="warning" size="sm" variant="flat">
            {item.compteur}
          </Chip>
        ) : null
      }
      href={item.href}
      startContent={isCompact ? null : icone}
      textValue={item.title}
      title={isCompact ? null : item.title}
    >
      {isCompact ? (
        <Tooltip content={item.title} placement="right">
          <div className="flex w-full items-center justify-center">
            {icone}
            <span className="sr-only">{item.title}</span>
          </div>
        </Tooltip>
      ) : null}
    </ListboxItem>
  );
}
