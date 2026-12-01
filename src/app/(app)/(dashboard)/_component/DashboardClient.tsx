"use client";

import type { Branche } from "@/lib/wordpress-profile";
import type { NotificationAffichee } from "@/types";
import type { CibleDuLien } from "@/lib/lien-profond";

import {
  Etape,
  Objectif,
  Justification,
  OrigineValidation,
} from "@prisma/client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

import ContentChemise from "./contentChemise/contentChemise";
import ContentAction from "./contentAction/contentAction";
import JustificationModal from "./contentAction/panels/JustificationModal";

import {
  markNotificationAsRead,
  markNotificationsAsReadForJustification,
} from "@/actions/notification/notification.actions";
import { creerIdTemporaire } from "@/lib/justification";
import { estJalonBloquant } from "@/lib/parcours";
import { useOuvertureModal } from "@/components/ui/useOuvertureModal";
import { type DiscussionViewer } from "@/components/discussion/DiscussionThread";

export type ObjectifAvecJustification = Objectif & {
  justifications: Justification[];
};

export type EtapeAvecObjectifs = Etape & {
  objectifs: ObjectifAvecJustification[];
  isValidated?: boolean;
  origineValidation?: OrigineValidation | null;
  verrouille?: boolean;
};

interface DashboardClientProps {
  etapes: EtapeAvecObjectifs[];
  notifications: NotificationAffichee[];
  viewer: DiscussionViewer;
  branche: Branche | null;
  cible: CibleDuLien;
}

export default function DashboardClient({
  etapes: initialEtapes,
  notifications,
  viewer,
  branche,
  cible,
}: DashboardClientProps) {
  const router = useRouter();

  const [etapes, setEtapes] = useState<EtapeAvecObjectifs[]>(initialEtapes);

  const [lastInitialEtapes, setLastInitialEtapes] = useState(initialEtapes);

  if (initialEtapes !== lastInitialEtapes) {
    setLastInitialEtapes(initialEtapes);
    setEtapes(initialEtapes);
  }

  const [selectedEtapeId, setSelectedEtapeId] = useState<string | null>(
    cible.etapeId,
  );
  const [activeTab, setActiveTab] = useState<React.Key>("objectif");
  const [targetSubTab, setTargetSubTab] = useState<string | null>(null);
  const modaleLienProfond = useOuvertureModal<ObjectifAvecJustification>(() =>
    trouverObjectif(initialEtapes, cible.objectifId),
  );
  const selectedEtape =
    etapes.find((etape) => etape.id === selectedEtapeId) ?? null;
  const etapeDuLienProfond = etapes.find(
    (etape) => etape.id === modaleLienProfond.cible?.etapeId,
  );

  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (cible.justificationId) {
      markNotificationsAsReadForJustification(cible.justificationId);
    }
  }, [cible.justificationId]);

  const handleEtapeSelect = (etape: EtapeAvecObjectifs | null) => {
    setSelectedEtapeId(etape?.id ?? null);

    if (etape) {
      setActiveTab("objectif");
    }
  };

  const updateJustification = (
    objectifId: string,
    justification: Partial<Justification>,
  ) => {
    setEtapes((prevEtapes) =>
      prevEtapes.map((etape) => ({
        ...etape,
        objectifs: etape.objectifs.map((objectif) => {
          if (objectif.id === objectifId) {
            const existingJustification = objectif.justifications[0];
            const updatedJustification = existingJustification
              ? { ...existingJustification, ...justification }
              : ({
                  id: creerIdTemporaire(Date.now()),
                  ...justification,
                } as Justification);

            return {
              ...objectif,
              justifications: [updatedJustification],
            };
          }

          return objectif;
        }),
      })),
    );
  };

  const handleNotificationClick = async (
    notification: NotificationAffichee,
  ) => {
    if (!notification.lue) {
      await markNotificationAsRead(notification.id);
    }

    const { destination } = notification;

    if (destination.type === "page") {
      router.push(destination.href);

      return;
    }

    const etapeFound = etapes.find((etape) => etape.id === destination.etapeId);

    if (etapeFound) {
      handleEtapeSelect(etapeFound);
      setTargetSubTab(destination.sousOnglet);
    }
  };

  const currentJalon = etapes.find(estJalonBloquant) ?? null;

  return (
    <div className="flex items-stretch md:flex-1 gap-0 md:gap-4 md:pt-4 min-h-0 flex-auto md:flex-0">
      <ContentChemise
        branche={branche}
        currentJalon={currentJalon}
        etapes={etapes}
        notifications={notifications}
        selectedEtape={selectedEtape}
        targetSubTab={targetSubTab}
        unreadCount={notifications.filter((n) => !n.lue).length}
        viewer={viewer}
        onEtapeSelect={handleEtapeSelect}
        onNotificationClick={handleNotificationClick}
        onUpdateJustification={updateJustification}
      />
      <div className="hidden md:flex flex-1 h-full min-h-0">
        <ContentAction
          activeTab={activeTab}
          notifications={notifications}
          selectedEtape={selectedEtape}
          targetSubTab={targetSubTab}
          unreadCount={notifications.filter((n) => !n.lue).length}
          viewer={viewer}
          onNotificationClick={handleNotificationClick}
          onTabChange={setActiveTab}
          onUpdateJustification={updateJustification}
        />
      </div>

      <JustificationModal
        key={modaleLienProfond.cle}
        etapeValidee={Boolean(etapeDuLienProfond?.isValidated)}
        isOpen={modaleLienProfond.estOuverte}
        niveauEtape={etapeDuLienProfond?.niveau ?? 0}
        objectif={modaleLienProfond.cible}
        viewer={viewer}
        onOpenChange={modaleLienProfond.fermer}
        onUpdateJustification={updateJustification}
      />
    </div>
  );
}

function trouverObjectif(
  etapes: EtapeAvecObjectifs[],
  objectifId: string | null,
): ObjectifAvecJustification | undefined {
  return etapes
    .flatMap((etape) => etape.objectifs)
    .find((objectif) => objectif.id === objectifId);
}
