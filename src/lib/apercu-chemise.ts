import type { Branche } from "@/lib/wordpress-profile";
import type { NiveauChemise } from "@/lib/chemise-parts";

export const REQUETE_TELEPHONE = "(max-width: 767px)";

export function cheminApercuChemise(
  format: "ordinateur" | "telephone",
  branche: Branche | null,
  niveau: NiveauChemise = 0,
): string {
  const marque = branche?.toLowerCase() ?? "sans-branche";
  const suffixe = niveau === 0 ? "" : `-etape${niveau}`;

  return `/chemise/apercu-${format}-${marque}${suffixe}.webp`;
}
