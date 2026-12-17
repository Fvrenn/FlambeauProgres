import { z } from "zod";

import { REGLES_ICONE_ETAPE, validerFichier } from "@/lib/fichiers";

export const idSchema = z.string().min(1);

export const iconeEtapeSchema = z
  .instanceof(File)
  .refine((icone) => validerFichier(icone, REGLES_ICONE_ETAPE) === null)
  .optional();
