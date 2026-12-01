import "server-only";

import type { EtapeSansDestinataire } from "@/types";

import { prisma } from "@/lib/prisma";
import { ROLES_ADMIN } from "@/lib/roles";
import { getEvaluateursEtape } from "@/services/destinataires.service";
import {
  FILTRE_ETAPES_A_OBTENIR,
  FILTRE_ETAPES_PAR_ASSIGNATION,
} from "@/services/etape-filtres.service";

type AdminDashboardStats = {
  chefs: number;
  referents: number;
  admins: number;
  etapes: number;
  objectifs: number;
  formations: number;
  etapesSansReferent: number;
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
      etapesSansReferent,
      justificationsEnAttente,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "CHEF" } }),
      prisma.user.count({ where: { role: "REFERENT" } }),
      prisma.user.count({ where: { role: { in: ROLES_ADMIN } } }),
      prisma.etape.count({ where: FILTRE_ETAPES_A_OBTENIR }),
      prisma.objectif.count(),
      prisma.formationCard.count(),
      prisma.etape.count({
        where: { referents: { none: {} }, ...FILTRE_ETAPES_PAR_ASSIGNATION },
      }),
      prisma.justification.count({ where: { statut: "SOUMISE" } }),
    ]);

    return {
      chefs,
      referents,
      admins,
      etapes,
      objectifs,
      formations,
      etapesSansReferent,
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
}
