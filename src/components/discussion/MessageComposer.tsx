"use client";

import React, { useRef, useState, useTransition } from "react";
import { Button, Chip, Textarea } from "@heroui/react";

import { Icon } from "@/lib/icons";
import { LONGUEUR_MAX_CONTENU } from "@/lib/justification";
import {
  REGLES_JUSTIFICATION,
  toAttributAccept,
  validerFichier,
} from "@/lib/fichiers";

interface MessageComposerProps {
  disabled?: boolean;
  onSend: (text: string, file: File | null) => Promise<boolean>;
}

export default function MessageComposer({
  disabled,
  onSend,
}: MessageComposerProps) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const busy = disabled || isPending;

  const resetFileInput = () => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handlePick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;

    if (picked) {
      const validationError = validerFichier(picked, REGLES_JUSTIFICATION);

      if (validationError) {
        setFileError(validationError);
        resetFileInput();

        return;
      }
    }

    setFileError(null);
    setFile(picked);
  };

  const clearFile = () => {
    setFile(null);
    resetFileInput();
  };

  const clearAll = () => {
    setText("");
    clearFile();
  };

  const handleSend = () => {
    if (!text.trim() && !file) {
      return;
    }

    startTransition(async () => {
      if (await onSend(text, file)) {
        clearAll();
      }
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const ecranTactile = window.matchMedia("(pointer: coarse)").matches;

    if (event.key === "Enter" && !event.shiftKey && !ecranTactile) {
      event.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {fileError && <p className="text-xs text-danger">{fileError}</p>}

      {file && (
        <Chip
          startContent={<Icon icon="solar:paperclip-linear" width={14} />}
          variant="flat"
          onClose={clearFile}
        >
          {file.name}
        </Chip>
      )}

      <div className="flex items-end gap-2">
        <input
          ref={inputRef}
          accept={toAttributAccept(REGLES_JUSTIFICATION)}
          className="hidden"
          type="file"
          onChange={handlePick}
        />

        <Button
          isIconOnly
          aria-label="Joindre un fichier"
          isDisabled={busy}
          variant="flat"
          onPress={() => inputRef.current?.click()}
        >
          <Icon icon="solar:paperclip-linear" width={20} />
        </Button>

        <Textarea
          aria-label="Message"
          className="flex-1"
          classNames={{
            input: "text-base sm:text-sm",
            inputWrapper:
              "bg-dashboard-panel data-[hover=true]:bg-dashboard-panel-hover",
          }}
          isDisabled={busy}
          maxLength={LONGUEUR_MAX_CONTENU}
          maxRows={4}
          minRows={1}
          placeholder="Écris ton message..."
          value={text}
          onKeyDown={handleKeyDown}
          onValueChange={setText}
        />

        <Button
          isIconOnly
          aria-label="Envoyer le message"
          className="bg-nav-active text-white data-[hover=true]:bg-nav-hover"
          isDisabled={busy || (!text.trim() && !file)}
          isLoading={isPending}
          onPress={handleSend}
        >
          <Icon icon="solar:plain-linear" width={20} />
        </Button>
      </div>
    </div>
  );
}
