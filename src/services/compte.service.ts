import "server-only";

import type { ChampsAEnregistrer } from "@/lib/compte";
import type { IdentiteWp } from "@/lib/wordpress-profile";

import { Prisma, type User } from "@prisma/client";

import {
  champsAEnregistrer,
  champsAEnregistrerSansEmail,
  peutRattacherParEmail,
} from "@/lib/compte";
import { emailProvisoire } from "@/lib/email-provisoire";
import { prisma } from "@/lib/prisma";

export async function reconcilier(identite: IdentiteWp): Promise<User> {
  const connu = await prisma.user.findUnique({
    where: { wpUserId: identite.wpUserId },
  });

  if (connu) {
    return mettreAJour(connu, identite);
  }

  const parEmail = await prisma.user.findUnique({
    where: { email: identite.email },
    select: { id: true, wpUserId: true, role: true, email: true },
  });

  if (!parEmail) {
    return creer(identite);
  }

  if (!peutRattacherParEmail(parEmail, identite.wpUserId)) {
    return creerEnAttenteDeRattachement(identite, parEmail.id);
  }

  return rattacher(parEmail.id, identite);
}

function creer(identite: IdentiteWp): Promise<User> {
  return ecrireOuRelireSiCourse(
    () => prisma.user.create({ data: identite }),
    identite.wpUserId,
  );
}

async function rattacher(ligneId: string, identite: IdentiteWp): Promise<User> {
  const rattache = await prisma.user.update({
    where: { id: ligneId },
    data: { wpUserId: identite.wpUserId },
  });

  return mettreAJour(rattache, identite);
}

async function ecrireOuRelireSiCourse(
  ecrire: () => Promise<User>,
  wpUserId: number,
): Promise<User> {
  try {
    return await ecrire();
  } catch (erreur) {
    if (!estViolationDUnicite(erreur)) {
      throw erreur;
    }

    const ecriteParLAutreRequete = await prisma.user.findUnique({
      where: { wpUserId },
    });

    if (!ecriteParLAutreRequete) {
      throw erreur;
    }

    return ecriteParLAutreRequete;
  }
}

async function creerEnAttenteDeRattachement(
  identite: IdentiteWp,
  porteurId: string,
): Promise<User> {
  const compte = await ecrireOuRelireSiCourse(
    () =>
      prisma.user.create({
        data: {
          ...identite,
          email: emailProvisoire(identite.wpUserId),
          emailPlateformeEnConflit: identite.email,
        },
      }),
    identite.wpUserId,
  );

  console.error(
    "Rattachement par email refusé : l'adresse est celle d'un encadrant déjà lié à un autre compte de la plateforme.",
    { compteId: compte.id, porteurId },
  );

  return compte;
}

async function mettreAJour(compte: User, identite: IdentiteWp): Promise<User> {
  const porteur = await porteurDeLAdresse(compte, identite);

  if (porteur) {
    return enregistrerSansEmail(compte, identite, porteur.id);
  }

  try {
    return await enregistrer(compte, champsAEnregistrer(compte, identite));
  } catch (erreur) {
    if (!estViolationDUnicite(erreur)) {
      throw erreur;
    }

    const porteurTardif = await porteurDeLAdresse(compte, identite);

    return enregistrerSansEmail(compte, identite, porteurTardif?.id);
  }
}

async function porteurDeLAdresse(
  compte: User,
  { email }: IdentiteWp,
): Promise<{ id: string } | null> {
  if (compte.email === email) {
    return null;
  }

  const porteur = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  return porteur && porteur.id !== compte.id ? porteur : null;
}

async function enregistrerSansEmail(
  compte: User,
  identite: IdentiteWp,
  porteurId: string | undefined,
): Promise<User> {
  const enregistre = await enregistrer(
    compte,
    champsAEnregistrerSansEmail(compte, identite),
  );

  if (compte.emailPlateformeEnConflit !== identite.email) {
    console.error(
      "Email de la plateforme refusé : l'adresse est déjà portée par une autre ligne.",
      { compteId: compte.id, porteurId },
    );
  }

  return enregistre;
}

async function enregistrer(
  compte: User,
  champs: ChampsAEnregistrer | null,
): Promise<User> {
  if (!champs) {
    return compte;
  }

  return prisma.user.update({ where: { id: compte.id }, data: champs });
}

function estViolationDUnicite(erreur: unknown): boolean {
  return (
    erreur instanceof Prisma.PrismaClientKnownRequestError &&
    erreur.code === "P2002"
  );
}
