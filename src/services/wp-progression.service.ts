import "server-only";

import type { WpTaxonomyEntry } from "@/lib/wordpress-profile";

import { prisma } from "@/lib/prisma";
import {
  planifierEtapesDeclarees,
  resoudreProgressionWp,
  valeursWpPourEtapes,
} from "@/lib/wordpress-progression";
import {
  ecritureProgressionActive,
  pousserProgressionVersWp,
} from "@/lib/wordpress-progression-client";
import { ecrirePlanDeclaration } from "@/services/chef-etape-statut.service";

const INTERVALLE_SYNC_MS = 5 * 60 * 1000;

type ResultatSyncProgression = {
  importees: number;
  retirees: number;
  envoyees: number;
  nonReconnues: WpTaxonomyEntry[];
};

type ValidationsAEnvoyer = {
  chefId: string;
  entries: WpTaxonomyEntry[];
  etapeIdsSurPlateforme: string[];
  etapes: { id: string; name: string; wpValue: string | null }[];
};

type DemandeSynchronisation = {
  chefId: string;
  entries: WpTaxonomyEntry[];
  dernierSync: Date | null;
  maintenant?: Date;
};

export class WpProgressionService {
  static async appliquerEtapesDeclarees(
    chefId: string,
    etapeIds: string[],
  ): Promise<{ importees: number; retirees: number }> {
    const [statuts, etapes] = await Promise.all([
      prisma.chefEtapeStatut.findMany({
        where: { chefId },
        select: { id: true, etapeId: true, statut: true, origine: true },
      }),
      prisma.etape.findMany({ select: { id: true, niveau: true, type: true } }),
    ]);

    const plan = planifierEtapesDeclarees({ etapeIds, statuts, etapes });
    const compteurs = {
      importees: plan.etapesACreer.length + plan.statutsAPromouvoir.length,
      retirees: plan.statutsARetirer.length,
    };

    if (compteurs.importees + compteurs.retirees > 0) {
      await ecrirePlanDeclaration(chefId, plan);
    }

    return compteurs;
  }

  static async synchroniser(
    chefId: string,
    entries: WpTaxonomyEntry[],
  ): Promise<ResultatSyncProgression> {
    const [etapes, declareesHorsPlateforme] = await Promise.all([
      prisma.etape.findMany({
        select: { id: true, name: true, wpValue: true },
      }),
      lireDeclareesHorsPlateforme(chefId),
    ]);

    const { etapeIds, nonReconnues } = resoudreProgressionWp(entries, etapes);
    const compteurs = await this.appliquerEtapesDeclarees(chefId, [
      ...etapeIds,
      ...declareesHorsPlateforme,
    ]);
    const envoyees = await this.envoyerValidationsManquantes({
      chefId,
      entries,
      etapeIdsSurPlateforme: etapeIds,
      etapes,
    });

    return { ...compteurs, envoyees, nonReconnues };
  }

  static async envoyerValidationsManquantes({
    chefId,
    entries,
    etapeIdsSurPlateforme,
    etapes,
  }: ValidationsAEnvoyer): Promise<number> {
    if (!ecritureProgressionActive()) {
      return 0;
    }

    const valeurs = await lireValeursManquantes(
      chefId,
      etapeIdsSurPlateforme,
      etapes,
    );

    return valeurs.length === 0 ? 0 : envoyerValeurs(entries, valeurs);
  }

  static async synchroniserSiNecessaire({
    chefId,
    entries,
    dernierSync,
    maintenant = new Date(),
  }: DemandeSynchronisation): Promise<ResultatSyncProgression | null> {
    if (
      dernierSync &&
      maintenant.getTime() - dernierSync.getTime() < INTERVALLE_SYNC_MS
    ) {
      return null;
    }

    try {
      const resultat = await this.synchroniser(chefId, entries);

      await prisma.user.update({
        where: { id: chefId },
        data: { wpProgressionSyncAt: maintenant },
      });
      journaliserNonReconnues(resultat.nonReconnues);

      return resultat;
    } catch (error) {
      console.error("Erreur de synchronisation de la progression WP:", error);

      return null;
    }
  }
}

async function lireDeclareesHorsPlateforme(chefId: string): Promise<string[]> {
  const statuts = await prisma.chefEtapeStatut.findMany({
    where: {
      chefId,
      statut: "VALIDE",
      origine: "PLATEFORME",
      etape: { wpValue: null, type: { not: "JALON" } },
    },
    select: { etapeId: true },
  });

  return statuts.map((statut) => statut.etapeId);
}

async function lireValeursManquantes(
  chefId: string,
  etapeIdsSurPlateforme: string[],
  etapes: ValidationsAEnvoyer["etapes"],
): Promise<string[]> {
  const validees = await prisma.chefEtapeStatut.findMany({
    where: { chefId, statut: "VALIDE", origine: "APP" },
    select: { etapeId: true },
  });

  const surPlateforme = new Set(etapeIdsSurPlateforme);
  const { valeurs } = valeursWpPourEtapes(
    validees
      .map((statut) => statut.etapeId)
      .filter((etapeId) => !surPlateforme.has(etapeId)),
    etapes,
  );

  return valeurs;
}

async function envoyerValeurs(
  entries: WpTaxonomyEntry[],
  valeurs: string[],
): Promise<number> {
  const envoi = await pousserProgressionVersWp([
    ...new Set([...entries.map((entry) => entry.value), ...valeurs]),
  ]);

  if (!envoi.success) {
    console.warn(
      "Progression non envoyée à la plateforme:",
      envoi.error,
      valeurs,
    );

    return 0;
  }

  return valeurs.length;
}

function journaliserNonReconnues(nonReconnues: WpTaxonomyEntry[]): void {
  if (nonReconnues.length > 0) {
    console.warn(
      "Progression plateforme non reconnue:",
      nonReconnues.map((entry) => `${entry.value} ${entry.label}`),
    );
  }
}
