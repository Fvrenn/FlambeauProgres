export type Branche = "F" | "PF";

export type WpTaxonomyEntry = { value: string; label: string };

export type WpProfile = {
  group: string | null;
  groupValue: string | null;
  branche: Branche | null;
  fonctions: string[];
  progression: string[];
  progressionEntries: WpTaxonomyEntry[];
};

const BRANCHE_BY_FONCTION_VALUE: Record<string, Branche> = {
  "102": "PF",
  "103": "F",
};

export function normalizeWpLabel(label: string): string {
  return label
    .replace(/<[^>]*>/g, "")
    .replace(/^[\s-]+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function estEntreeSelectionnable(entry: WpTaxonomyEntry): boolean {
  return !/<b[\s>]/i.test(entry.label);
}

export function detectBranche(
  fonctions: WpTaxonomyEntry[] | undefined,
): Branche | null {
  if (!fonctions?.length) {
    return null;
  }

  for (const entry of fonctions) {
    const known = BRANCHE_BY_FONCTION_VALUE[entry.value];

    if (known) {
      return known;
    }
  }

  for (const entry of fonctions) {
    const label = normalizeWpLabel(entry.label);

    if (/\bpf\b/.test(label) || label.includes("petits flambeaux")) {
      return "PF";
    }

    if (/\bflbx\b/.test(label) || label.includes("flambeaux")) {
      return "F";
    }
  }

  return null;
}

export function nettoyerLibelleWp(label: string): string {
  return label.replace(/<[^>]*>/g, "").trim();
}

export function parseWpProfile(wp: {
  group?: string | null;
  group_value?: string | number | null;
  fonction?: WpTaxonomyEntry[];
  progression?: WpTaxonomyEntry[];
}): WpProfile {
  return {
    group: wp.group?.trim() || null,
    groupValue:
      wp.group_value === null || wp.group_value === undefined
        ? null
        : String(wp.group_value),
    branche: detectBranche(wp.fonction),
    fonctions: (wp.fonction ?? []).map((entry) =>
      normalizeWpLabel(entry.label),
    ),
    progression: (wp.progression ?? []).map((entry) =>
      normalizeWpLabel(entry.label),
    ),
    progressionEntries: (wp.progression ?? []).filter(estEntreeSelectionnable),
  };
}

export type CompteWp = {
  id: number;
  nickname: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string;
};

export type IdentiteWp = {
  wpUserId: number;
  email: string;
  name: string;
  image: string;
  groupe: string | null;
};

export function identiteWp(compte: CompteWp, profil: WpProfile): IdentiteWp {
  const nomComplet = [compte.first_name, compte.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    wpUserId: compte.id,
    email: compte.email,
    name: nomComplet || compte.nickname,
    image: compte.avatar_url,
    groupe: profil.group,
  };
}

export function getWpProfile(user: unknown): WpProfile | null {
  if (user && typeof user === "object" && "wp" in user) {
    return (user as { wp?: WpProfile | null }).wp ?? null;
  }

  return null;
}
