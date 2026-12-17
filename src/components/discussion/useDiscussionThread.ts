"use client";

import type { StatutJustification } from "@prisma/client";
import type { ThreadMessage } from "@/services/discussion.service";
import type { DiscussionViewer } from "./DiscussionThread";
import type { UiMessage } from "./types";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  annulerValidationRealisation,
  getThread,
  postMessage,
  validerRealisation,
} from "@/actions/discussion/discussion.actions";
import { REGLES_JUSTIFICATION, validerFichier } from "@/lib/fichiers";
import { estJustificationValidee } from "@/lib/justification";

const POLL_INTERVAL_MS = 7000;
const MESSAGE_NON_ENVOYE =
  "Message non envoyé : vérifie ta connexion puis réessaie";

function toUiMessage(message: ThreadMessage): UiMessage {
  return { ...message, createdAt: new Date(message.createdAt) };
}

async function lireFil(justificationId: string) {
  return getThread(justificationId).catch(() => ({
    success: false as const,
    error: "Impossible de charger la discussion. Vérifie ta connexion.",
  }));
}

function useLectureFil(justificationId: string) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [statut, setStatut] = useState<StatutJustification | null>(null);
  const [etapeValidee, setEtapeValidee] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const derniereLecture = useRef<symbol | null>(null);
  const refresh = useCallback(() => {
    const lecture = Symbol();

    derniereLecture.current = lecture;

    return lireFil(justificationId).then((result) => {
      if (lecture !== derniereLecture.current) return;
      setIsLoading(false);
      if (!result.success) {
        setError(result.error);

        return;
      }

      const server = result.data.messages.map(toUiMessage);

      setMessages((prev) => [...server, ...prev.filter((m) => m.pending)]);
      setStatut(result.data.statut);
      setEtapeValidee(result.data.etapeValidee);
      setError(null);
    });
  }, [justificationId]);

  useEffect(() => {
    void refresh();
    const tick = () => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };

    const intervalId = setInterval(tick, POLL_INTERVAL_MS);

    document.addEventListener("visibilitychange", tick);

    return () => {
      derniereLecture.current = null;
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  return {
    messages,
    setMessages,
    setStatut,
    statut,
    etapeValidee,
    isLoading,
    error,
    setError,
    refresh,
  };
}

export function useDiscussionThread(
  justificationId: string,
  viewer: DiscussionViewer,
) {
  const { setMessages, setStatut, setError, refresh, ...fil } =
    useLectureFil(justificationId);

  const sendMessage = async ({
    text,
    file,
  }: {
    text: string;
    file: File | null;
  }): Promise<boolean> => {
    const trimmed = text.trim();

    if ((!trimmed && !file) || !viewer) {
      return false;
    }

    if (file) {
      const fileError = validerFichier(file, REGLES_JUSTIFICATION);

      if (fileError) {
        setError(fileError);

        return false;
      }
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic: UiMessage = {
      id: tempId,
      auteurId: viewer.id,
      contenu: trimmed || null,
      type: "USER",
      createdAt: new Date(),
      auteur: viewer,
      fichier: file
        ? { id: tempId, nomOriginal: file.name, mimeType: file.type }
        : null,
      pending: true,
    };

    setMessages((prev) => [...prev, optimistic]);
    setError(null);

    const result = await postMessage(
      justificationId,
      trimmed,
      file ?? undefined,
    ).catch(() => ({ success: false as const, error: MESSAGE_NON_ENVOYE }));

    if (!result.success) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setError(result.error);

      return false;
    }

    const real = toUiMessage(result.data);

    setMessages((prev) =>
      prev
        .filter((m) => m.id !== real.id)
        .map((m) => (m.id === tempId ? real : m)),
    );
    await refresh();

    return true;
  };

  const modifierValidation = async (statut: "VALIDEE" | "SOUMISE") => {
    if (!viewer) return { success: false, error: "Non authentifié" };
    const valider = statut === "VALIDEE";
    const action = valider ? validerRealisation : annulerValidationRealisation;
    const result = await action(justificationId).catch(() => ({
      success: false as const,
      error: valider
        ? "Validation non enregistrée : vérifie ta connexion puis réessaie"
        : "Annulation non enregistrée : vérifie ta connexion puis réessaie",
    }));

    if (!result.success) return result;
    setStatut(statut);
    await refresh();

    return { success: true };
  };

  return {
    ...fil,
    readOnly: fil.statut ? estJustificationValidee(fil.statut) : false,
    sendMessage,
    validate: () => modifierValidation("VALIDEE"),
    annulerValidation: () => modifierValidation("SOUMISE"),
  };
}
