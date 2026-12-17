import "server-only";

import type { ServiceResult } from "@/types";
import type { OrigineValidation, TypeEtape } from "@prisma/client";
import type { WpTaxonomyEntry } from "@/lib/wordpress-profile";

import { prisma } from "@/lib/prisma";
import { fetchWpProgression } from "@/lib/wordpress-auth";
import { estEntreeSelectionnable } from "@/lib/wordpress-profile";
import {
  resoudreProgressionWp,
  valeursWpPourEtapes,
} from "@/lib/wordpress-progression";
import {
  ecritureProgressionActive,
  pousserProgressionVersWp,
} from "@/lib/wordpress-progression-client";
import { WpProgressionService } from "@/services/wp-progression.service";

export const MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE =
  "Impossible de lire la progression actuelle sur la plateforme.";

export type EtapeProgressionPlateforme = {
  id: string;
  number: string;
  name: string;
  image_src: string | null;
  couleur: string | null;
  niveau: number;
  type: TypeEtape;
  wpValue: string | null;
  declaree: boolean;
  origine: OrigineValidation | null;
};

export type EtatProgressionPlateforme = {
  etapes: EtapeProgressionPlateforme[];
  ecritureActive: boolean;
};

const ETAPE_PLATEFORME_SELECT = {
  id: true,
  number: true,
  name: true,
  image_src: true,
  couleur: true,
  niveau: true,
  type: true,
  wpValue: true,
} as const;

export async function getEtatProgressionPlateforme(
  chefId: string,
): Promise<EtatProgressionPlateforme> {
  const [etapes, statuts] = await Promise.all([
    prisma.etape.findMany({
      orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
      select: ETAPE_PLATEFORME_SELECT,
    }),
    prisma.chefEtapeStatut.findMany({
      where: { chefId, statut: "VALIDE" },
      select: { etapeId: true, origine: true },
    }),
  ]);

  const originesParEtape = new Map(
    statuts.map((statut) => [statut.etapeId, statut.origine]),
  );

  return {
    etapes: etapes.map((etape) => ({
      ...etape,
      declaree: originesParEtape.has(etape.id),
      origine: originesParEtape.get(etape.id) ?? null,
    })),
    ecritureActive: ecritureProgressionActive(),
  };
}

export async function declarerSurPlateforme(
  chefId: string,
  etapeIds: string[],
): Promise<ServiceResult> {
  const { etapes, valideesParApp, entreesActuelles } =
    await lireContexteDeclaration(chefId);

  if (!entreesActuelles) {
    return { success: false, error: MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE };
  }

  const cibles = [...new Set([...etapeIds, ...valideesParApp])];
  const { valeurs, sansCorrespondance } = valeursWpPourEtapes(cibles, etapes);

  journaliserSansCorrespondance(sansCorrespondance);

  const aConserver = valeursPlateformeAConserver(entreesActuelles, etapes);
  const envoi = await pousserProgressionVersWp([
    ...new Set([...aConserver, ...valeurs]),
  ]);

  if (!envoi.success) {
    return envoi;
  }

  await enregistrerDeclaration(chefId, cibles);

  return { success: true };
}

async function enregistrerDeclaration(
  chefId: string,
  etapeIds: string[],
): Promise<void> {
  await WpProgressionService.appliquerEtapesDeclarees(chefId, etapeIds);
  await prisma.user.update({
    where: { id: chefId },
    data: { wpProgressionSyncAt: new Date() },
  });
}

async function lireContexteDeclaration(chefId: string) {
  const [etapes, validees, entreesActuelles] = await Promise.all([
    prisma.etape.findMany({
      select: { id: true, name: true, wpValue: true },
    }),
    prisma.chefEtapeStatut.findMany({
      where: { chefId, statut: "VALIDE", origine: "APP" },
      select: { etapeId: true },
    }),
    fetchWpProgression(),
  ]);

  return {
    etapes,
    valideesParApp: validees.map((statut) => statut.etapeId),
    entreesActuelles,
  };
}

function valeursPlateformeAConserver(
  entreesActuelles: WpTaxonomyEntry[],
  etapes: { id: string; name: string; wpValue: string | null }[],
): string[] {
  const { nonReconnues } = resoudreProgressionWp(
    entreesActuelles.filter(estEntreeSelectionnable),
    etapes,
  );

  return nonReconnues.map((entry) => entry.value);
}

function journaliserSansCorrespondance(sansCorrespondance: string[]): void {
  if (sansCorrespondance.length > 0) {
    console.warn(
      "Étapes sans équivalent sur la plateforme, non transmises:",
      sansCorrespondance,
    );
  }
}
