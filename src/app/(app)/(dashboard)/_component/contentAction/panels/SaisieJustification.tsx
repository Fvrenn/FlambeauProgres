"use client";

import type { EtatSaisieJustification } from "@/lib/saisie-justification";

import { ModalBody, ModalHeader, Textarea } from "@heroui/react";
import { Divider } from "@heroui/divider";

import { REGLES_JUSTIFICATION } from "@/lib/fichiers";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";
import { FileDropzone } from "@/components/ui";

const CLASSES_CHAMP_TEXTE = {
  inputWrapper: "bg-dashboard-panel data-[hover=true]:bg-dashboard-panel-hover",
};

type SaisieJustificationProps = {
  objectif: { code: string; description: string };
  etat: EtatSaisieJustification;
  contenu: string;
  fichier: File | null;
  erreur: string | null;
  onContenuChange: (contenu: string) => void;
  onFichierChange: (fichier: File | null) => void;
};

export function SaisieJustification({
  objectif,
  etat,
  contenu,
  fichier,
  erreur,
  onContenuChange,
  onFichierChange,
}: SaisieJustificationProps) {
  const { estCompetence, competenceAEvaluer, texteObligatoire } = etat;

  const libelle = estCompetence
    ? "Ta justification"
    : "Description de ta réalisation";

  return (
    <>
      <ModalHeader className="flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-sm text-foreground border border-dashboard-border rounded-full w-10 h-10 flex items-center justify-center shrink-0">
            {objectif.code}
          </span>
          <span className="text-[17px]">{objectif.description}</span>
        </div>
      </ModalHeader>

      <Divider className="bg-dashboard-border" />

      <ModalBody>
        <p className="text-sm text-default-600 mb-4">
          {estCompetence ? (
            <>
              Décris comment tu as acquis ou démontré cette compétence.{" "}
              {competenceAEvaluer
                ? "Elle sera évaluée par la commission Formation."
                : "Ta justification sera automatiquement validée."}
            </>
          ) : (
            <>
              {etat.fichierObligatoire
                ? "Ajoute une preuve (photo, PDF, document)."
                : texteObligatoire
                  ? "Décris ta réalisation. Tu peux aussi joindre une preuve."
                  : "Décris ta réalisation ou joins une preuve."}{" "}
              Ta soumission sera envoyée {etat.destinataire} pour validation.
            </>
          )}
        </p>
        <Textarea
          className={estCompetence ? undefined : "mb-4"}
          classNames={CLASSES_CHAMP_TEXTE}
          description={`${contenu.length} caractères`}
          isRequired={texteObligatoire}
          label={texteObligatoire ? libelle : libelle + " (optionnel)"}
          maxLength={LONGUEUR_MAX_CONTENU}
          maxRows={estCompetence ? 12 : 8}
          minRows={estCompetence ? 6 : 4}
          placeholder={
            estCompetence
              ? "Explique comment tu as travaillé cette compétence..."
              : "Explique ce que tu as réalisé, comment et avec qui..."
          }
          value={contenu}
          onValueChange={onContenuChange}
        />
        {!estCompetence && (
          <FileDropzone
            aide="Images, PDF, ou documents Word acceptés"
            fichier={fichier}
            label={
              etat.fichierObligatoire
                ? "Fichier de preuve *"
                : "Fichier de preuve (optionnel)"
            }
            regles={REGLES_JUSTIFICATION}
            onChange={onFichierChange}
          />
        )}
        {erreur && (
          <p className="text-sm text-danger" role="alert">
            {erreur}
          </p>
        )}
      </ModalBody>
    </>
  );
}
