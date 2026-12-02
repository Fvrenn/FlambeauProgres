import "server-only";

import type {
  EmailEnConflit,
  EtapeSansDestinataire,
  RattachementEnAttente,
  ReferentAbsent,
} from "@/types";
import type { Prisma } from "@prisma/client";

import { dateLimiteDAbsence, moisEntiersEcoules } from "@/lib/absence-referent";
import { DOMAINE_EMAIL_PROVISOIRE } from "@/lib/compte";
import { prisma } from "@/lib/prisma";
import { ROLES_ADMIN } from "@/lib/roles";
import { getEvaluateursEtape } from "@/services/destinataires.service";
import { FILTRE_ETAPES_A_OBTENIR } from "@/services/etape-filtres.service";

const FILTRE_EMAIL_PROVISOIRE = {
  email: { endsWith: `@${DOMAINE_EMAIL_PROVISOIRE}` },
} satisfies Prisma.UserWhereInput;

const REFERENT_ABSENT_SELECT = {
  id: true,
  name: true,
  derniereConnexionAt: true,
  assigneEtapes: {
    select: { etape: { select: { name: true } } },
    orderBy: { etape: { ordre: "asc" } },
  },
} as const;

type AdminDashboardStats = {
  chefs: number;
  referents: number;
  admins: number;
  etapes: number;
  objectifs: number;
  formations: number;
  justificationsEnAttente: number;
};

export class AdminDashboardService {
  static async getStats(): Promise<AdminDashboardStats> {
    const [
      chefs,
      referents,
      admins,
      etapes,
      objectifs,
      formations,
      justificationsEnAttente,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "CHEF" } }),
      prisma.user.count({ where: { role: "REFERENT" } }),
      prisma.user.count({ where: { role: { in: ROLES_ADMIN } } }),
      prisma.etape.count({ where: FILTRE_ETAPES_A_OBTENIR }),
      prisma.objectif.count(),
      prisma.formationCard.count(),
      prisma.justification.count({ where: { statut: "SOUMISE" } }),
    ]);

    return {
      chefs,
      referents,
      admins,
      etapes,
      objectifs,
      formations,
      justificationsEnAttente,
    };
  }

  static async getEtapesSansDestinataire(): Promise<EtapeSansDestinataire[]> {
    const etapes = await prisma.etape.findMany({
      where: { ...FILTRE_ETAPES_A_OBTENIR, actif: true },
      select: { id: true, name: true, type: true },
      orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
    });
    const evaluateurs = await Promise.all(
      etapes.map((etape) => getEvaluateursEtape(etape)),
    );

    return etapes.filter((_etape, index) => evaluateurs[index].length === 0);
  }

  static async getEmailsEnConflit(): Promise<EmailEnConflit[]> {
    const conflits = await lireConflitsVivants({
      NOT: FILTRE_EMAIL_PROVISOIRE,
    });

    return conflits.map(({ personne, porteur }) => ({
      id: personne.id,
      name: personne.name,
      emailGarde: personne.email,
      emailAnnonce: personne.emailAnnonce,
      porteur: porteur.name,
    }));
  }

  static async getRattachementsEnAttente(): Promise<RattachementEnAttente[]> {
    const conflits = await lireConflitsVivants(FILTRE_EMAIL_PROVISOIRE);

    return conflits.map(({ personne, porteur }) => ({
      id: personne.id,
      name: personne.name,
      emailAnnonce: personne.emailAnnonce,
      porteur: porteur.name,
      rolePorteur: porteur.role,
    }));
  }

  static async getReferentsAbsents(
    maintenant: Date = new Date(),
  ): Promise<ReferentAbsent[]> {
    const referents = await prisma.user.findMany({
      where: {
        assigneEtapes: { some: {} },
        OR: [
          { derniereConnexionAt: null },
          { derniereConnexionAt: { lt: dateLimiteDAbsence(maintenant) } },
        ],
      },
      select: REFERENT_ABSENT_SELECT,
      orderBy: { name: "asc" },
    });

    return referents.map((referent) => ({
      id: referent.id,
      name: referent.name,
      etapes: referent.assigneEtapes.map(({ etape }) => etape.name),
      moisSansConnexion: referent.derniereConnexionAt
        ? moisEntiersEcoules(referent.derniereConnexionAt, maintenant)
        : null,
    }));
  }
}

async function lirePersonnesEnConflit(filtre: Prisma.UserWhereInput) {
  const personnes = await prisma.user.findMany({
    where: { emailPlateformeEnConflit: { not: null }, ...filtre },
    select: {
      id: true,
      name: true,
      email: true,
      emailPlateformeEnConflit: true,
    },
    orderBy: { name: "asc" },
  });

  return personnes.flatMap(({ emailPlateformeEnConflit, ...personne }) =>
    emailPlateformeEnConflit
      ? [{ ...personne, emailAnnonce: emailPlateformeEnConflit }]
      : [],
  );
}

async function lireConflitsVivants(filtre: Prisma.UserWhereInput) {
  const personnes = await lirePersonnesEnConflit(filtre);
  const porteurs = await Promise.all(personnes.map(lirePorteur));

  return personnes.flatMap((personne, index) => {
    const porteur = porteurs[index];

    return porteur ? [{ personne, porteur }] : [];
  });
}

function lirePorteur({
  id,
  emailAnnonce,
}: {
  id: string;
  emailAnnonce: string;
}) {
  return prisma.user.findFirst({
    where: { email: emailAnnonce, id: { not: id } },
    select: { name: true, role: true },
  });
}
