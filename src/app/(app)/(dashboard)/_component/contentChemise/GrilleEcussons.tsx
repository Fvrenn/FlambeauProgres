"use client";

import React from "react";

import { EtapeAvecObjectifs } from "../DashboardClient";

import EcussonEtape from "./EcussonEtape";

import {
  LIGNES_MAX,
  REQUETES_HAUTEUR,
  lignesSelonHauteur,
} from "@/lib/carrousel-ecussons";
import { Icon } from "@/lib/icons";
import { decouperEnPages } from "@/lib/pagination";

const COLONNES = 3;

type GrilleEcussonsProps = {
  ecussons: EtapeAvecObjectifs[];
  selectedEtapeId: string | undefined;
  onEcussonClick: (etape: EtapeAvecObjectifs) => void;
};

export default function GrilleEcussons({
  ecussons,
  selectedEtapeId,
  onEcussonClick,
}: GrilleEcussonsProps) {
  const renderEcusson = (etape: EtapeAvecObjectifs) => (
    <EcussonEtape
      key={etape.id}
      estSelectionne={selectedEtapeId === etape.id}
      etape={etape}
      onClick={() => onEcussonClick(etape)}
    />
  );

  return (
    <>
      <div className="flex gap-2 overflow-x-auto overflow-y-hidden px-2 py-2 md:hidden">
        {ecussons.map(renderEcusson)}
      </div>
      <CarrouselEcussons ecussons={ecussons} renderEcusson={renderEcusson} />
    </>
  );
}

type CarrouselEcussonsProps = {
  ecussons: EtapeAvecObjectifs[];
  renderEcusson: (etape: EtapeAvecObjectifs) => React.ReactNode;
};

function CarrouselEcussons({
  ecussons,
  renderEcusson,
}: CarrouselEcussonsProps) {
  const pisteRef = React.useRef<HTMLDivElement>(null);
  const lignes = useLignesSelonHauteur();
  const [pageChoisie, setPageChoisie] = React.useState(0);

  const pages = decouperEnPages(ecussons, COLONNES * lignes);
  const pageCourante = Math.min(pageChoisie, pages.length - 1);
  const aPlusieursPages = pages.length > 1;

  React.useEffect(() => {
    pisteRef.current?.scrollTo({ left: 0 });
  }, [lignes]);

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const { scrollLeft, clientWidth } = event.currentTarget;

    setPageChoisie(Math.round(scrollLeft / clientWidth));
  };

  const allerALaPage = (page: number) => {
    const piste = pisteRef.current;

    piste?.scrollTo({ left: page * piste.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="hidden flex-col items-center gap-1 md:flex">
      <div className="flex w-full items-center">
        {aPlusieursPages ? (
          <FlechePage
            direction="precedente"
            estDesactivee={pageCourante === 0}
            onClick={() => allerALaPage(pageCourante - 1)}
          />
        ) : (
          <EmplacementFleche />
        )}
        <div
          ref={pisteRef}
          className="scrollbar-hide flex min-w-0 flex-1 snap-x snap-mandatory items-start overflow-x-auto"
          onScroll={handleScroll}
        >
          {pages.map((page, index) => (
            <div
              key={index}
              className="page-ecussons grid w-full shrink-0 snap-start grid-cols-3 place-items-center gap-2 px-2 py-2"
            >
              {page.map(renderEcusson)}
            </div>
          ))}
        </div>
        {aPlusieursPages ? (
          <FlechePage
            direction="suivante"
            estDesactivee={pageCourante === pages.length - 1}
            onClick={() => allerALaPage(pageCourante + 1)}
          />
        ) : (
          <EmplacementFleche />
        )}
      </div>

      {aPlusieursPages && (
        <div className="flex gap-1.5">
          {pages.map((_, index) => (
            <button
              key={index}
              aria-label={`Page ${index + 1}`}
              className={`h-1.5 cursor-pointer rounded-full transition-all ${
                index === pageCourante
                  ? "w-4 bg-foreground/60"
                  : "w-1.5 bg-foreground/20"
              }`}
              type="button"
              onClick={() => allerALaPage(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function useLignesSelonHauteur(): number {
  return React.useSyncExternalStore(
    suivreLaHauteur,
    lireLignesSelonHauteur,
    () => LIGNES_MAX,
  );
}

function suivreLaHauteur(onChange: () => void): () => void {
  const medias = REQUETES_HAUTEUR.map((requete) => window.matchMedia(requete));

  medias.forEach((media) => media.addEventListener("change", onChange));

  return () =>
    medias.forEach((media) => media.removeEventListener("change", onChange));
}

function lireLignesSelonHauteur(): number {
  return lignesSelonHauteur((requete) => window.matchMedia(requete).matches);
}

type FlechePageProps = {
  direction: "precedente" | "suivante";
  estDesactivee: boolean;
  onClick: () => void;
};

function FlechePage({ direction, estDesactivee, onClick }: FlechePageProps) {
  return (
    <button
      aria-label={
        direction === "precedente" ? "Étapes précédentes" : "Étapes suivantes"
      }
      className="flex h-8 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-default-500 transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-30"
      disabled={estDesactivee}
      type="button"
      onClick={onClick}
    >
      <Icon
        icon={
          direction === "precedente"
            ? "solar:alt-arrow-left-linear"
            : "solar:alt-arrow-right-linear"
        }
        width={20}
      />
    </button>
  );
}

function EmplacementFleche() {
  return <div aria-hidden className="w-6 shrink-0" />;
}
