"use client";

import { useState } from "react";
import { Modal, ModalContent, ModalBody } from "@heroui/react";
import { useRouter } from "next/navigation";
import { Justification } from "@prisma/client";

import { ObjectifAvecJustification } from "../../DashboardClient";

import { PiedJustification } from "./PiedJustification";
import { SaisieJustification } from "./SaisieJustification";

import { justificationALaSoumission } from "@/lib/justification";
import { etatSaisieJustification } from "@/lib/saisie-justification";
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
  onUpdateJustification: (
    objectifId: string,
    justification: Partial<Justification>,
  ) => void;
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const handleAnnuler = async () => {
    const justification = objectif?.justifications[0];

    if (!objectif || !justification) {
      return { success: false, error: "Rien à annuler" };
    }

    const result = await annulerJustification(justification.id);

    if (result.success) {
      onUpdateJustification(objectif.id, {
        statut: "BROUILLON",
        soumiseAt: null,
        valideeAt: null,
      });
      onOpenChange();
      router.refresh();
    }

    return result;
  };

  const handleSubmit = async () => {
    if (!objectif) return;
    if (objectif.texteRequis && !contenu.trim()) return;

    if (objectif.type === "REALISATION" && !selectedFile) {
      setErreur("Ajoute un fichier de preuve pour ta réalisation");

      return;
    }

    setErreur(null);
    setIsSubmitting(true);

    onUpdateJustification(objectif.id, {
      contenu,
      ...justificationALaSoumission(objectif.type, niveauEtape, new Date()),
    });

    try {
      const result = await envoyerSoumission(objectif, contenu, selectedFile);

      if (result.success) {
        onOpenChange();
      } else {
        const previousJustification = objectif.justifications[0];

        if (previousJustification) {
          onUpdateJustification(objectif.id, previousJustification);
        }

        router.refresh();

        setErreur(result.error || "Une erreur est survenue");
      }
    } catch (error) {
      console.error("Erreur lors de la soumission:", error);
      setErreur("Une erreur est survenue lors de la soumission");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!objectif) return null;

  const etat = etatSaisieJustification({ objectif, niveauEtape, etapeValidee });
  const justification = objectif.justifications[0];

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
                objectif={{
                  code: objectif.code,
                  description: objectif.description,
                  type: objectif.type,
                }}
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
