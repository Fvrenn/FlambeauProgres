"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Justification } from "@prisma/client";
import { Tabs, Tab } from "@heroui/react";
import { Divider } from "@heroui/divider";

import {
  EtapeAvecObjectifs,
  ObjectifAvecJustification,
} from "../../DashboardClient";

import ObjectifLigne from "./ObjectifLigne";
import JustificationModal from "./JustificationModal";

import { markNotificationsAsReadForJustification } from "@/actions/notification/notification.actions";
import { Icon } from "@/lib/icons";
import { estIdTemporaire } from "@/lib/justification";
import { DEFAULT_ETAPE_COLOR, getReadableTextColor } from "@/lib/color";
import { type DiscussionViewer } from "@/components/discussion/DiscussionThread";
import { useOuvertureModal } from "@/components/ui/useOuvertureModal";

interface ObjectifPanelProps {
  selectedEtape: EtapeAvecObjectifs | null;
  onUpdateJustification: (
    objectifId: string,
    justification: Partial<Justification>,
  ) => void;
  targetSubTab?: string | null;
  viewer: DiscussionViewer;
}

export default function ObjectifPanel({
  selectedEtape,
  onUpdateJustification,
  targetSubTab,
  viewer,
}: ObjectifPanelProps) {
  const modale = useOuvertureModal<ObjectifAvecJustification>();
  const [activeTab, setActiveTab] = useState<React.Key>(
    targetSubTab ?? "competence",
  );
  const [sousOngletVise, setSousOngletVise] = useState(targetSubTab);

  if (targetSubTab !== sousOngletVise) {
    setSousOngletVise(targetSubTab);

    if (targetSubTab) {
      setActiveTab(targetSubTab);
    }
  }

  const handleOpenModal = (objectif: ObjectifAvecJustification) => {
    const justification = objectif.justifications[0];

    modale.modifier(objectif);

    if (justification && !estIdTemporaire(justification.id)) {
      markNotificationsAsReadForJustification(justification.id);
    }
  };

  if (!selectedEtape) {
    return (
      <div className="flex flex-col items-center py-8 gap-3 text-gray-500 text-md">
        <Icon className="text-6xl mb-4" icon="solar:tag-linear" />
        <p>Sélectionnez une étape pour voir ses objectifs </p>
      </div>
    );
  }

  const competences = selectedEtape.objectifs.filter(
    (o) => o.type === "COMPETENCE",
  ) as ObjectifAvecJustification[];
  const realisations = selectedEtape.objectifs.filter(
    (o) => o.type === "REALISATION",
  ) as ObjectifAvecJustification[];
  const etapeColor = selectedEtape.couleur || DEFAULT_ETAPE_COLOR;
  const etapeFg = getReadableTextColor(etapeColor);

  return (
    <div>
      <div
        className="flex w-full flex-col"
        style={
          {
            "--etape-color": etapeColor,
            "--etape-fg": etapeFg,
          } as React.CSSProperties
        }
      >
        <div className="mb-4 flex items-center gap-2">
          <h2 className="text-xl font-bold text-foreground">
            Étape {selectedEtape.name}
          </h2>
          {selectedEtape.image_src && (
            <Image
              alt={`Écusson ${selectedEtape.name}`}
              className="shrink-0 object-contain"
              height={24}
              src={selectedEtape.image_src}
              width={24}
            />
          )}
        </div>

        <Tabs
          aria-label="Options"
          classNames={{
            tabList:
              "gap-1 md:gap-8 w-full max-w-md rounded-3xl p-1.5 bg-dashboard-tab",
            cursor:
              "!bg-[var(--etape-color)] rounded-2xl md:before:content-['•'] before:absolute before:left-3 before:top-1/2 before:-translate-y-1/2 before:text-white before:text-lg before:font-bold",
            tab: "px-1 md:px-6 h-10 relative md:text-sm text-xs",
            tabContent:
              "text-black group-data-[selected=true]:text-white md:group-data-[selected=true]:pl-6 group-data-[selected=true]:font-semibold font-medium transition-all duration-300 ease-in-out",
          }}
          selectedKey={activeTab as string}
          onSelectionChange={setActiveTab}
        >
          <Tab key="competence" title="Compétences">
            <Divider className="mt-3" />

            <ul>
              {competences.map((competence) => (
                <ObjectifLigne
                  key={competence.id}
                  objectif={competence}
                  onOpen={() => handleOpenModal(competence)}
                />
              ))}
            </ul>
          </Tab>
          <Tab key="realisations" title="Réalisations">
            <Divider className="mt-3" />
            <ul>
              {realisations.map((realisation) => (
                <ObjectifLigne
                  key={realisation.id}
                  objectif={realisation}
                  onOpen={() => handleOpenModal(realisation)}
                />
              ))}
            </ul>
          </Tab>
        </Tabs>
      </div>

      <JustificationModal
        key={modale.cle}
        etapeValidee={Boolean(selectedEtape.isValidated)}
        isOpen={modale.estOuverte}
        niveauEtape={selectedEtape.niveau}
        objectif={modale.cible}
        viewer={viewer}
        onOpenChange={modale.fermer}
        onUpdateJustification={onUpdateJustification}
      />
    </div>
  );
}
