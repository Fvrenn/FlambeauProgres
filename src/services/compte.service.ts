import "server-only";

import type { ChampsAEnregistrer } from "@/lib/compte";
import type { IdentiteWp } from "@/lib/wordpress-profile";

import { Prisma, type User } from "@prisma/client";

import {
  champsAEnregistrer,
  champsAEnregistrerSansEmail,
  peutNoterLaConnexion,
  emailProvisoire,
  peutRattacherParEmail,
} from "@/lib/compte";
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
    return prisma.user.create({ data: identite });
  }

  if (!peutRattacherParEmail(parEmail, identite.wpUserId)) {
    return creerEnAttenteDeRattachement(identite, parEmail.id);
  }

  const rattache = await prisma.user.update({
    where: { id: parEmail.id },
    data: { wpUserId: identite.wpUserId },
  });

  return mettreAJour(rattache, identite);
}

export async function noterConnexion(
  compte: Pick<User, "id" | "derniereConnexionAt">,
  maintenant: Date = new Date(),
): Promise<void> {
  if (!peutNoterLaConnexion(compte.derniereConnexionAt, maintenant)) {
    return;
  }

  try {
    await prisma.user.update({
      where: { id: compte.id },
      data: { derniereConnexionAt: maintenant },
    });
  } catch (erreur) {
    console.error("Dernière connexion non enregistrée.", {
      compteId: compte.id,
      erreur,
    });
  }
}

async function creerEnAttenteDeRattachement(
  identite: IdentiteWp,
  porteurId: string,
): Promise<User> {
  const compte = await prisma.user.create({
    data: {
      ...identite,
      email: emailProvisoire(identite.wpUserId),
      emailPlateformeEnConflit: identite.email,
    },
  });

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
