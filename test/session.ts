import { UserRole } from "@prisma/client";
import { vi } from "vitest";

import { ouvrirSession } from "@/lib/auth-server";
import { parseWpProfile } from "@/lib/wordpress-profile";

export const REFUS_DE_ROLE = { success: false, error: "Non autorisé" };
export const REFUS_DE_DONNEES = { success: false, error: "Données invalides" };
export const PANNE = { success: false, error: "Erreur serveur" };
export const TOUS_LES_ROLES = Object.values(UserRole);

export function session(role: UserRole, identite = { id: "u1", name: "Alex" }) {
  vi.mocked(ouvrirSession).mockResolvedValue({
    ...identite,
    email: "alex@exemple.fr",
    role,
    image: null,
    groupe: null,
    accueilTermineAt: null,
    wp: parseWpProfile({}),
    etapesSuivies: [],
  });
}
