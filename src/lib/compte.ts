import type { IdentiteWp } from "@/lib/wordpress-profile";
import type { User, UserRole } from "@prisma/client";

import { estEmailProvisoire } from "@/lib/email-provisoire";
import { estEncadrant } from "@/lib/roles";

type CompteEnregistre = Pick<
  User,
  "email" | "name" | "image" | "groupe" | "emailPlateformeEnConflit"
>;

export type ChampsAEnregistrer = {
  email?: string;
  name: string;
  image: string;
  groupe: string | null;
  emailPlateformeEnConflit?: string | null;
};

export function champsAEnregistrer(
  compte: CompteEnregistre,
  identite: IdentiteWp,
): ChampsAEnregistrer | null {
  const { email, name, image, groupe } = identite;
  const conflitAEffacer = compte.emailPlateformeEnConflit !== null;

  if (
    compte.email === email &&
    !autresChampsChangent(compte, identite) &&
    !conflitAEffacer
  ) {
    return null;
  }

  return {
    email,
    name,
    image,
    groupe,
    ...(conflitAEffacer ? { emailPlateformeEnConflit: null } : {}),
  };
}

export function champsAEnregistrerSansEmail(
  compte: CompteEnregistre,
  identite: IdentiteWp,
): ChampsAEnregistrer | null {
  const { email, name, image, groupe } = identite;

  if (
    compte.emailPlateformeEnConflit === email &&
    !autresChampsChangent(compte, identite)
  ) {
    return null;
  }

  return { name, image, groupe, emailPlateformeEnConflit: email };
}

function autresChampsChangent(
  compte: CompteEnregistre,
  { name, image, groupe }: IdentiteWp,
): boolean {
  return (
    compte.name !== name || compte.image !== image || compte.groupe !== groupe
  );
}

export function peutRattacherParEmail(
  ligne: { wpUserId: number | null; role: UserRole; email: string },
  wpUserId: number,
): boolean {
  return (
    ligne.wpUserId === null ||
    ligne.wpUserId === wpUserId ||
    (!estEncadrant(ligne.role) && !estEmailProvisoire(ligne.email))
  );
}
