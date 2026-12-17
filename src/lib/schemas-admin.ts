import { UserRole, TypeObjectif } from "@prisma/client";
import { z } from "zod";

export const userSchema = z.object({
  role: z.enum(UserRole, { error: "Choisissez un rôle" }),
});

export const formationSchema = z.object({
  titre: z.string().min(1, "Le titre est requis").max(200),
  imageUrl: z.string().url("URL d'image invalide").max(2048),
  lien: z.string().url("Lien invalide").max(2048),
});

export const objectifSchema = z.object({
  code: z.string().min(1, "Code requis").max(50),
  description: z.string().min(1, "Description requise").max(2000),
  type: z.enum(TypeObjectif),
  fichiersRequis: z.boolean(),
  texteRequis: z.boolean(),
});

export const etapeSchema = z.object({
  number: z.string().min(1, "Le numéro est requis").max(50),
  name: z.string().min(1, "Le nom est requis").max(120),
  description: z.string().min(1, "La description est requise").max(2000),
  ordre: z
    .number()
    .int("L'ordre doit être entier")
    .min(1, "L'ordre doit être positif"),
  wpValue: z.string().max(50),
  objectifs: z.array(objectifSchema).max(100),
});

export type FormationInput = z.infer<typeof formationSchema>;
export type ObjectifInput = z.infer<typeof objectifSchema>;
