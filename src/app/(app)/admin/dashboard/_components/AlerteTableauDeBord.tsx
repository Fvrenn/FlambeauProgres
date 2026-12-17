import type { PropsWithChildren } from "react";

import Link from "next/link";

import { Icon } from "@/lib/icons";

type AlerteTableauDeBordProps = PropsWithChildren<{
  icone: string;
  idTitre: string;
  titre: string;
  introduction: string;
  lien: { href: string; libelle: string } | null;
}>;

export function AlerteTableauDeBord({
  icone,
  idTitre,
  titre,
  introduction,
  lien,
  children,
}: AlerteTableauDeBordProps) {
  return (
    <section
      aria-labelledby={idTitre}
      className="flex flex-col gap-3 rounded-large bg-warning/15 p-5 text-warning-700"
    >
      <div className="flex items-center gap-2">
        <Icon icon={icone} width={22} />
        <h2 className="text-lg font-bold" id={idTitre}>
          {titre}
        </h2>
      </div>
      <p className="text-small">{introduction}</p>
      <ul className="flex flex-col gap-1 text-small">{children}</ul>
      {lien && (
        <Link className="w-fit text-small font-bold underline" href={lien.href}>
          {lien.libelle}
        </Link>
      )}
    </section>
  );
}
