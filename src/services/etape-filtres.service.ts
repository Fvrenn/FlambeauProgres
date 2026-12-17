import "server-only";

import type { Prisma } from "@prisma/client";

import { TYPES_ETAPE_A_OBTENIR } from "@/lib/parcours";

export const FILTRE_ETAPES_A_OBTENIR = {
  type: { in: TYPES_ETAPE_A_OBTENIR },
} satisfies Prisma.EtapeWhereInput;

export const FILTRE_ETAPES_PAR_ASSIGNATION = {
  type: "ETAPE2",
} satisfies Prisma.EtapeWhereInput;
