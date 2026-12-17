import type { TypeObjectif } from "@prisma/client";
import type { ThreadMessage } from "@/services/discussion.service";

export type ThreadFile = NonNullable<ThreadMessage["fichier"]>;
export type UiMessage = Pick<
  ThreadMessage,
  "id" | "auteurId" | "contenu" | "type" | "createdAt" | "auteur" | "fichier"
> & { pending?: boolean };

export type ThreadObjectif = {
  code: string;
  description: string;
  type: TypeObjectif;
};

export const CLASSES_MODALE_DISCUSSION =
  "m-0 h-[100dvh] max-h-[100dvh] rounded-none bg-dashboard sm:mx-6 sm:my-16 sm:h-[80vh] sm:max-h-[80vh] sm:rounded-large";
