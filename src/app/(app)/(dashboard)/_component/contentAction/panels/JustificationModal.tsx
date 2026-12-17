"use client";

import type { AfficherSoumission } from "../../DashboardClient";

import { useState, useTransition } from "react";
import { Modal, ModalContent, ModalBody } from "@heroui/react";
import { useRouter } from "next/navigation";

import { ObjectifAvecJustification } from "../../DashboardClient";

import { PiedJustification } from "./PiedJustification";
import { SaisieJustification } from "./SaisieJustification";

import {
  creerIdTemporaire,
  justificationALaSoumission,
} from "@/lib/justification";
import {
  etatSaisieJustification,
  peutSoumettre,
} from "@/lib/saisie-justification";
import { CLASSES_MODALE_DISCUSSION } from "@/components/discussion/types";
import DiscussionThread, {
  type DiscussionViewer,
} from "@/components/discussion/DiscussionThread";
import { submitCompetence } from "@/actions/dashboard/competence.actions";
import { submitRealisation } from "@/actions/dashboard/realisation.actions";
import { annulerJustification } from "@/actions/dashboard/justification.actions";

interface JustificationModalProps {
  isOpen: boolean;
  onOpenChange: () => void;
  objectif: ObjectifAvecJustification | null;
  niveauEtape: number;
  etapeValidee: boolean;
  viewer: DiscussionViewer;
  onUpdateJustification: AfficherSoumission;
}

export default function JustificationModal({
  isOpen,
  onOpenChange,
  objectif,
  niveauEtape,
  etapeValidee,
  viewer,
  onUpdateJustification,
}: JustificationModalProps) {
  const router = useRouter();
  const [contenu, setContenu] = useState(
    objectif?.justifications[0]?.contenu ?? "",
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, startTransition] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  if (!objectif) return null;

  const etat = etatSaisieJustification({ objectif, niveauEtape, etapeValidee });
  const justification = objectif.justifications[0];

  const handleAnnuler = async () => {
    if (!justification) return { success: false, error: "Rien à annuler" };

    const result = await annulerJustification(justification.id).catch(() => ({
      success: false,
      error: "Annulation impossible, vérifie ta connexion.",
    }));

    if (result.success) {
      onOpenChange();
      router.refresh();
    }

    return result;
  };

  const handleSubmit = () => {
    if (!peutSoumettre(etat, { contenu, aUnFichier: !!selectedFile })) return;
    setErreur(null);
    startTransition(async () => {
      const maintenant = new Date();

      onUpdateJustification({
        objectifId: objectif.id,
        id: justification?.id ?? creerIdTemporaire(maintenant.getTime()),
        contenu,
        statut: justificationALaSoumission(
          objectif.type,
          niveauEtape,
          maintenant,
        ).statut,
      });

      const result = await envoyerSoumission(
        objectif,
        contenu,
        selectedFile,
      ).catch(() => ({
        success: false,
        error: "Une erreur est survenue lors de la soumission",
      }));

      if (result.success) {
        onOpenChange();
      } else {
        setErreur(result.error || "Une erreur est survenue");
        router.refresh();
      }
    });
  };

  return (
    <Modal
      classNames={{ closeButton: "top-4 end-4" }}
      isOpen={isOpen}
      placement="center"
      scrollBehavior="inside"
      size="3xl"
      onOpenChange={onOpenChange}
    >
      <ModalContent
        className={etat.aUnFil ? CLASSES_MODALE_DISCUSSION : "bg-dashboard"}
      >
        {(onClose) =>
          etat.aUnFil ? (
            <ModalBody className="overflow-hidden p-0">
              <DiscussionThread
                key={justification.id}
                justificationId={justification.id}
                objectif={objectif}
                peutValider={false}
                viewer={viewer}
                onRetirer={handleAnnuler}
              />
            </ModalBody>
          ) : (
            <>
              <SaisieJustification
                contenu={contenu}
                erreur={erreur}
                etat={etat}
                fichier={selectedFile}
                objectif={objectif}
                onContenuChange={setContenu}
                onFichierChange={setSelectedFile}
              />

              <PiedJustification
                contenu={contenu}
                etat={etat}
                fichier={selectedFile}
                isPending={isSubmitting}
                onAnnuler={handleAnnuler}
                onFermer={onClose}
                onSoumettre={handleSubmit}
              />
            </>
          )
        }
      </ModalContent>
    </Modal>
  );
}

function envoyerSoumission(
  objectif: ObjectifAvecJustification,
  contenu: string,
  fichier: File | null,
) {
  return objectif.type === "COMPETENCE"
    ? submitCompetence(objectif.id, contenu)
    : submitRealisation(objectif.id, contenu, fichier || undefined);
}
