export const DOMAINE_EMAIL_PROVISOIRE = "email-provisoire.invalid";

export const LIBELLE_EMAIL_PROVISOIRE = "Adresse en attente de vérification";

export function emailProvisoire(wpUserId: number): string {
  return `attente-${wpUserId}@${DOMAINE_EMAIL_PROVISOIRE}`;
}

export function estEmailProvisoire(email: string): boolean {
  return email.toLowerCase().endsWith(`@${DOMAINE_EMAIL_PROVISOIRE}`);
}

export function libelleEmail(email: string): string {
  return estEmailProvisoire(email) ? LIBELLE_EMAIL_PROVISOIRE : email;
}
