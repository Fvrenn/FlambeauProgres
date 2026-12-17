"use client";

import type { Branche } from "@/lib/wordpress-profile";
import type { NotificationAffichee } from "@/types";
import type { AfficherSoumission } from "../DashboardClient";

import React, { useEffect, useRef, useState } from "react";

import { EtapeAvecObjectifs } from "../DashboardClient";
import "./CardEtapes.css";
import ObjectifPanel from "../contentAction/panels/ObjectifPanel";
import NotificationDrawer from "../contentAction/NotificationDrawer";
import CarteJalon from "../CarteJalon";

import ChemiseAnimee from "./ChemiseAnimee";
import { useMedia } from "./useMedia";
import ChoixEtape from "./ChoixEtape";

import { REQUETE_TELEPHONE } from "@/lib/apercu-chemise";
import { NIVEAU_PROFILS, NIVEAU_SPECIALITES } from "@/lib/parcours";
import { type DiscussionViewer } from "@/components/discussion/DiscussionThread";

const OBJECTIFS_OFFSET_REPOS = -24;
const OBJECTIFS_OFFSET_SELECTED = -100;
const OBJECTIFS_OFFSET_EXPANDED = -200;
const OBJECTIFS_EXPAND_GAIN =
  OBJECTIFS_OFFSET_SELECTED - OBJECTIFS_OFFSET_EXPANDED;
const OBJECTIFS_EXPAND_THRESHOLD = OBJECTIFS_EXPAND_GAIN + 50;
const OBJECTIFS_COLLAPSE_THRESHOLD = 8;

interface ContentChemiseProps {
  etapes: EtapeAvecObjectifs[];
  currentJalon: EtapeAvecObjectifs | null;
  selectedEtape: EtapeAvecObjectifs | null;
  onEtapeSelect: (etape: EtapeAvecObjectifs | null) => void;
  onUpdateJustification: AfficherSoumission;
  notifications: NotificationAffichee[];
  unreadCount: number;
  onNotificationClick: (notification: NotificationAffichee) => void;
  targetSubTab: string | null;
  viewer: DiscussionViewer;
  branche: Branche | null;
}

export default function ContentChemise({
  etapes,
  currentJalon,
  selectedEtape,
  onEtapeSelect,
  onUpdateJustification,
  notifications,
  unreadCount,
  onNotificationClick,
  targetSubTab,
  viewer,
  branche,
}: ContentChemiseProps) {
  const objectifsRef = useRef<HTMLDivElement>(null);
  const [expansion, setExpansion] = useState<{
    etapeId: string | null;
    estDeployee: boolean;
  }>({ etapeId: null, estDeployee: false });
  const telephone = useMedia(REQUETE_TELEPHONE);
  const [niveauChoisi, setNiveauChoisi] = useState<number>(NIVEAU_SPECIALITES);

  const specialites = etapes.filter((etape) => etape.type === "ETAPE2");
  const profils = etapes.filter(
    (etape) => etape.type === "ETAPE3" && !etape.verrouille,
  );
  const livretProfils =
    etapes.find(
      (etape) =>
        etape.type === "JALON" &&
        etape.niveau === NIVEAU_PROFILS &&
        !etape.verrouille &&
        !etape.isValidated,
    ) ?? null;
  const etape3Disponible = profils.length > 0 || livretProfils !== null;
  const niveauActif = etape3Disponible ? niveauChoisi : NIVEAU_SPECIALITES;
  const livretAffiche = niveauActif === NIVEAU_PROFILS ? livretProfils : null;

  const etapeSelectionneeId = selectedEtape?.id ?? null;

  if (expansion.etapeId !== etapeSelectionneeId) {
    setExpansion({ etapeId: etapeSelectionneeId, estDeployee: false });
  }

  const isObjectifsExpanded = expansion.estDeployee;

  useEffect(() => {
    objectifsRef.current?.scrollTo({ top: 0 });
  }, [etapeSelectionneeId]);

  const handleObjectifsScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const { scrollTop } = element;

    if (!isObjectifsExpanded && scrollTop > OBJECTIFS_EXPAND_THRESHOLD) {
      setExpansion({ etapeId: etapeSelectionneeId, estDeployee: true });
      element.scrollTop = scrollTop - OBJECTIFS_EXPAND_GAIN;

      return;
    }

    if (isObjectifsExpanded && scrollTop < OBJECTIFS_COLLAPSE_THRESHOLD) {
      setExpansion({ etapeId: etapeSelectionneeId, estDeployee: false });
    }
  };

  const objectifsOffset = !selectedEtape
    ? OBJECTIFS_OFFSET_REPOS
    : isObjectifsExpanded
      ? OBJECTIFS_OFFSET_EXPANDED
      : OBJECTIFS_OFFSET_SELECTED;

  const handleNiveauChange = (niveau: number) => {
    if (niveau === niveauActif) {
      return;
    }

    setNiveauChoisi(niveau);
    onEtapeSelect(null);
  };

  return (
    <div className="md:bg-dashboard-card h-full min-h-0 w-full md:w-[345px] flex flex-col justify-between p-0.5 rounded-3xl">
      <div className="relative flex h-2/4 shrink-0 overflow-hidden justify-center md:h-auto md:min-h-0 md:flex-1 md:shrink">
        <ChemiseAnimee
          key={viewer?.id}
          branche={branche}
          chefId={viewer?.id ?? null}
          ecussonSelectionne={selectedEtape?.number}
          etapes={etapes}
          telephone={telephone}
        />
      </div>

      <div
        className="bg-dashboard relative z-10 w-full flex-1 min-h-0 rounded-3xl border md:p-7 border-dashboard-border flex flex-col md:static md:z-auto md:flex-none md:pt-5 md:pb-2.5"
        style={{
          marginTop: telephone ? objectifsOffset : 0,
          transition: "margin-top 300ms ease-out",
        }}
      >
        <ChoixEtape
          currentJalon={currentJalon}
          etape3Disponible={etape3Disponible}
          livretProfils={livretProfils}
          niveauActif={niveauActif}
          profils={profils}
          selectedEtape={selectedEtape}
          specialites={specialites}
          onEtapeSelect={onEtapeSelect}
          onNiveauChange={handleNiveauChange}
        />
        {!currentJalon && livretAffiche && (
          <div className="flex flex-1 items-center justify-center py-2 md:hidden">
            <CarteJalon key={livretAffiche.id} jalon={livretAffiche} />
          </div>
        )}
        {!currentJalon && !livretAffiche && (
          <div
            ref={objectifsRef}
            className="md:hidden flex-1 min-h-0 w-full rounded-t-3xl px-3 pt-4 md:p-4 overflow-y-auto pb-24"
            onScroll={handleObjectifsScroll}
          >
            <ObjectifPanel
              selectedEtape={selectedEtape}
              targetSubTab={targetSubTab}
              viewer={viewer}
              onUpdateJustification={onUpdateJustification}
            />
          </div>
        )}
      </div>

      <NotificationDrawer
        notifications={notifications}
        unreadCount={unreadCount}
        onNotificationClick={onNotificationClick}
      />
    </div>
  );
}
