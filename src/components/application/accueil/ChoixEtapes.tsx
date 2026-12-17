"use client";

import type { EtapeProgressionPlateforme } from "@/services/progression-plateforme.service";

import Image from "next/image";
import { cn } from "@heroui/react";

import { Icon } from "@/lib/icons";
import { ILLUSTRATION_ETAPE_1, NUMERO_ETAPE_1 } from "@/lib/parcours";

type ChoixEtapesProps = {
  etapes: EtapeProgressionPlateforme[];
  selection: string[];
  onBasculer: (etapeId: string) => void;
};

export function ChoixEtapes({
  etapes,
  selection,
  onBasculer,
}: ChoixEtapesProps) {
  const niveaux = [...new Set(etapes.map((etape) => etape.niveau))];

  return (
    <>
      <p className="text-sm text-default-600">
        As-tu déjà obtenu des étapes avant d&apos;arriver sur Flambeaux Progrès
        ? Sélectionne-les : elles seront enregistrées ici et sur ton profil de
        la plateforme.
      </p>
      {niveaux.map((niveau) => (
        <section key={niveau} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Étape {niveau}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {etapes
              .filter((etape) => etape.niveau === niveau)
              .map((etape) => (
                <TuileEtape
                  key={etape.id}
                  estSelectionnee={selection.includes(etape.id)}
                  etape={etape}
                  onClick={() => onBasculer(etape.id)}
                />
              ))}
          </div>
        </section>
      ))}
    </>
  );
}

type TuileEtapeProps = {
  etape: EtapeProgressionPlateforme;
  estSelectionnee: boolean;
  onClick: () => void;
};

function imageEtape(etape: EtapeProgressionPlateforme) {
  if (etape.image_src) {
    return { src: etape.image_src, width: 56, height: 64 };
  }

  return etape.number === NUMERO_ETAPE_1 ? ILLUSTRATION_ETAPE_1 : null;
}

function TuileEtape({ etape, estSelectionnee, onClick }: TuileEtapeProps) {
  const valideeDansApp = etape.origine === "APP";
  const image = imageEtape(etape);

  return (
    <button
      aria-pressed={estSelectionnee}
      className={cn(
        "relative flex cursor-pointer flex-col items-center gap-1.5 rounded-large border p-2 text-center transition-all duration-fast",
        estSelectionnee
          ? "border-nav-active bg-nav-active/10"
          : "border-dashboard-border opacity-60 hover:opacity-100",
        valideeDansApp && "cursor-default",
      )}
      disabled={valideeDansApp}
      title={valideeDansApp ? "Validée dans Flambeaux Progrès" : undefined}
      type="button"
      onClick={onClick}
    >
      {image ? (
        <Image
          alt=""
          className="h-14 w-auto object-contain"
          height={image.height}
          src={image.src}
          width={image.width}
        />
      ) : (
        <span
          className="flex h-14 w-12 items-center justify-center rounded-medium border border-dashboard-border text-sm font-semibold"
          style={{ color: etape.couleur ?? undefined }}
        >
          {etape.number}
        </span>
      )}
      <span className="text-xs leading-tight">{etape.name}</span>
      {estSelectionnee && (
        <Icon
          aria-hidden
          className="absolute right-1 top-1 h-5 w-5 text-nav-active"
          icon="solar:verified-check-bold"
        />
      )}
    </button>
  );
}
