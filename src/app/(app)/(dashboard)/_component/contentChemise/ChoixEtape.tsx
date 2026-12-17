import type { EtapeAvecObjectifs } from "../DashboardClient";

import CarteJalon from "../CarteJalon";

import GrilleEcussons from "./GrilleEcussons";

import { NIVEAU_PROFILS, NIVEAU_SPECIALITES } from "@/lib/parcours";

interface ChoixEtapeProps {
  currentJalon: EtapeAvecObjectifs | null;
  selectedEtape: EtapeAvecObjectifs | null;
  onEtapeSelect: (etape: EtapeAvecObjectifs | null) => void;
  specialites: EtapeAvecObjectifs[];
  profils: EtapeAvecObjectifs[];
  livretProfils: EtapeAvecObjectifs | null;
  etape3Disponible: boolean;
  niveauActif: number;
  onNiveauChange: (niveau: number) => void;
}

export default function ChoixEtape({
  currentJalon,
  selectedEtape,
  onEtapeSelect,
  specialites,
  profils,
  livretProfils,
  etape3Disponible,
  niveauActif,
  onNiveauChange,
}: ChoixEtapeProps) {
  const handleEcussonClick = (etape: EtapeAvecObjectifs) => {
    const newSelection = selectedEtape?.id === etape.id ? null : etape;

    onEtapeSelect(newSelection);
  };

  const renderGrille = (ecussons: EtapeAvecObjectifs[]) => (
    <GrilleEcussons
      ecussons={ecussons}
      selectedEtapeId={selectedEtape?.id}
      onEcussonClick={handleEcussonClick}
    />
  );

  const vues = [
    { niveau: NIVEAU_SPECIALITES, contenu: renderGrille(specialites) },
    ...(etape3Disponible
      ? [
          {
            niveau: NIVEAU_PROFILS,
            contenu: livretProfils ? (
              <div className="hidden items-center justify-center py-2 md:flex">
                <CarteJalon jalon={livretProfils} />
              </div>
            ) : (
              renderGrille(profils)
            ),
          },
        ]
      : []),
  ];

  return currentJalon ? (
    <div className="grid flex-1">
      <div className="[grid-area:1/1] flex items-center justify-center py-2">
        <CarteJalon key={currentJalon.id} jalon={currentJalon} />
      </div>
      <div
        aria-hidden
        inert
        className="invisible hidden [grid-area:1/1] md:block"
      >
        {renderGrille(specialites)}
      </div>
    </div>
  ) : (
    <div className="relative flex flex-col mt-[-83px] md:mt-0 flex-none">
      {etape3Disponible && (
        <div
          aria-label="Choisir l’étape à afficher"
          className="absolute -top-10 left-1/2 z-20 inline-flex -translate-x-1/2 gap-1 rounded-full bg-dashboard-panel p-1 md:static md:mx-auto md:mb-3 md:translate-x-0"
          role="tablist"
        >
          {[NIVEAU_SPECIALITES, NIVEAU_PROFILS].map((niveau) => (
            <button
              key={niveau}
              aria-selected={niveau === niveauActif}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                niveau === niveauActif
                  ? "bg-dashboard-card text-foreground"
                  : "text-default-500 hover:text-foreground"
              }`}
              role="tab"
              type="button"
              onClick={() => onNiveauChange(niveau)}
            >
              Étape {niveau}
            </button>
          ))}
        </div>
      )}

      <div className="grid">
        {vues.map(({ niveau, contenu }) => (
          <div
            key={niveau}
            aria-hidden={niveau !== niveauActif}
            className={`[grid-area:1/1] flex min-w-0 flex-col justify-start ${
              niveau === niveauActif ? "" : "invisible"
            }`}
          >
            {contenu}
          </div>
        ))}
      </div>
    </div>
  );
}
