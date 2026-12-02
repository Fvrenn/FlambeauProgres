export const MESSAGE_SIGNALEMENT_NON_CONFIGURE =
  "L'adresse de signalement n'est pas configurée sur cette installation : prévenez directement la personne qui gère l'application.";

export function adresseSignalement(valeur: string | undefined): string {
  return valeur?.trim() ?? "";
}

const OBJET_SIGNALEMENT = "[Bug Flambeaux Progrès] ";

const MODELE_CORPS_SIGNALEMENT = [
  "Ce qui s'est passé :",
  "",
  "",
  "Ce que j'attendais :",
  "",
  "",
  "Page concernée :",
  "",
  "",
  "Comment reproduire (étape par étape) :",
  "1.",
  "2.",
  "3.",
  "",
  "Le problème revient-il à chaque fois ? (oui / non / parfois) :",
  "",
  "",
  "Capture d'écran jointe : (oui / non)",
  "",
  "---",
];

export function buildMailtoSignalement({
  adresse,
  compte,
  navigateur,
  date,
}: {
  adresse: string;
  compte: string;
  navigateur: string;
  date: string;
}): string {
  const corps = [
    ...MODELE_CORPS_SIGNALEMENT,
    `Compte : ${compte}`,
    `Navigateur : ${navigateur}`,
    `Date : ${date}`,
  ].join("\n");

  return `mailto:${adresse}?subject=${encodeURIComponent(OBJET_SIGNALEMENT)}&body=${encodeURIComponent(corps)}`;
}
