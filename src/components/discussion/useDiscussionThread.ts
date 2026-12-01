"use client";

import type { StatutJustification } from "@prisma/client";
import type { ThreadMessage } from "@/services/discussion.service";
import type { ThreadAuthor, UiMessage } from "./types";

import { useCallback, useEffect, useState } from "react";

import {
  annulerValidationRealisation,
  getThread,
  postMessage,
  validateRealisation,
} from "@/actions/discussion/discussion.actions";
import { REGLES_JUSTIFICATION, validerFichier } from "@/lib/fichiers";
import { estJustificationValidee } from "@/lib/justification";

const POLL_INTERVAL_MS = 7000;
const MESSAGE_NON_ENVOYE =
  "Message non envoyé : vérifie ta connexion puis réessaie";

function toUiMessage(message: ThreadMessage): UiMessage {
  return {
    id: message.id,
    auteurId: message.auteurId,
    contenu: message.contenu,
    type: message.type,
    createdAt: new Date(message.createdAt),
    auteur: {
      id: message.auteur.id,
      name: message.auteur.name,
      image: message.auteur.image,
    },
    fichier: message.fichier
      ? {
          id: message.fichier.id,
          nomOriginal: message.fichier.nomOriginal,
          mimeType: message.fichier.mimeType,
        }
      : null,
  };
}

type Viewer = { id: string | undefined; author: ThreadAuthor | null };

type ResultatFil = Awaited<ReturnType<typeof getThread>>;

export function useDiscussionThread(justificationId: string, viewer: Viewer) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [statut, setStatut] = useState<StatutJustification | null>(null);
  const [etapeValidee, setEtapeValidee] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const appliquerSiLu = useCallback((result: ResultatFil) => {
    if (!result.success) {
      return;
    }

    const server = result.data.messages.map(toUiMessage);

    setMessages((prev) => [...server, ...prev.filter((m) => m.pending)]);
    setStatut(result.data.statut);
    setEtapeValidee(result.data.etapeValidee);
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    appliquerSiLu(await getThread(justificationId));
  }, [justificationId, appliquerSiLu]);

  useEffect(() => {
    let estAnnule = false;

    getThread(justificationId).then((result) => {
      if (estAnnule) {
        return;
      }

      appliquerSiLu(result);

      if (!result.success) {
        setError(result.error);
      }

      setIsLoading(false);
    });

    return () => {
      estAnnule = true;
    };
  }, [justificationId, appliquerSiLu]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };

    const intervalId = setInterval(tick, POLL_INTERVAL_MS);

    document.addEventListener("visibilitychange", tick);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const sendMessage = async ({
    text,
    file,
  }: {
    text: string;
    file: File | null;
  }): Promise<boolean> => {
    const trimmed = text.trim();
    const { id: viewerId, author } = viewer;

    if ((!trimmed && !file) || !viewerId || !author) {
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
      auteurId: viewerId,
      contenu: trimmed || null,
      type: "USER",
      createdAt: new Date(),
      auteur: author,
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

    setMessages((prev) => prev.map((m) => (m.id === tempId ? real : m)));
    await refresh();

    return true;
  };

  const validate = async () => {
    if (!viewer.id) {
      return;
    }

    const result = await validateRealisation(justificationId).catch(() => ({
      success: false as const,
      error: "Validation non enregistrée : vérifie ta connexion puis réessaie",
    }));

    if (result.success) {
      await refresh();
    } else {
      setError(result.error);
    }
  };

  const annulerValidation = async () => {
    const result = await annulerValidationRealisation(justificationId).catch(
      () => ({
        success: false as const,
        error:
          "Annulation non enregistrée : vérifie ta connexion puis réessaie",
      }),
    );

    if (result.success) {
      await refresh();

      return { success: true };
    }

    return { success: false, error: result.error };
  };

  return {
    messages,
    statut,
    etapeValidee,
    isLoading,
    error,
    readOnly: statut ? estJustificationValidee(statut) : false,
    sendMessage,
    validate,
    annulerValidation,
  };
}
