import "server-only";

import type { Etape, Prisma } from "@prisma/client";
import type { Acteur, ChefAReviser, ServiceResult, UserResume } from "@/types";

import {
  chefsAyantToutValide,
  compterParType,
  filtreJustificationsValidantes,
  MESSAGE_AUTO_VALIDATION,
  MESSAGE_DOSSIER_INCOMPLET,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import {
  type DroitsSurEtape,
  messageRefusValidation,
  peutTraiterDossierDe,
  type TypeEtapeAObtenir,
} from "@/lib/roles";
import { droitsSurEtapeDeType } from "@/services/acces.service";
import { EtapeService } from "@/services/etape.service";
import { USER_RESUME_SELECT } from "@/services/user.service";

type ObjectifAvecJustifications = Prisma.ObjectifGetPayload<{
  include: { justifications: true };
}>;

export type Dossier = {
  chef: UserResume;
  etape: Pick<Etape, "id" | "name">;
  objectifs: ObjectifAvecJustifications[];
  estComplet: boolean;
  estValidee: boolean;
  peutValider: boolean;
  refusValidation: string;
};

export const MESSAGE_ETAPE_VALIDEE =
  "Cette étape est déjà validée pour ce chef";
const MESSAGE_DOSSIER_INACCESSIBLE = "Dossier introuvable ou accès refusé";

export const JUSTIFICATION_SUIVIE_INCLUDE = {
  chef: { select: USER_RESUME_SELECT },
  etape: { select: { name: true } },
  objectif: true,
  messages: { select: { auteurId: true } },
} satisfies Prisma.JustificationInclude;

export class ReferentService {
  static async getDashboard(etapeId: string) {
    const etape = await prisma.etape.findUnique({
      where: { id: etapeId },
      select: { niveau: true, name: true },
    });
    const niveau = etape?.niveau ?? 0;

    const [chefsAReviser, justificationsAValider, justificationsEnAttente] =
      await Promise.all([
        chefsAReviserPourEtape({
          id: etapeId,
          name: etape?.name ?? "",
          niveau,
        }),
        prisma.justification.findMany({
          where: { etapeId, statut: "SOUMISE" },
          include: JUSTIFICATION_SUIVIE_INCLUDE,
          orderBy: { soumiseAt: "asc" },
        }),
        prisma.justification.findMany({
          where: { etapeId, statut: "DEMANDE_PRECISION" },
          include: JUSTIFICATION_SUIVIE_INCLUDE,
          orderBy: { updatedAt: "asc" },
        }),
      ]);

    return { chefsAReviser, justificationsAValider, justificationsEnAttente };
  }

  static getJustificationSuivie(justificationId: string, etapeId: string) {
    return prisma.justification.findFirst({
      where: { id: justificationId, etapeId },
      include: JUSTIFICATION_SUIVIE_INCLUDE,
    });
  }

  static async chargerDossier(input: {
    acteur: Acteur;
    chefId: string;
    etapeId: string;
    type: TypeEtapeAObtenir;
  }): Promise<ServiceResult<Dossier>> {
    const { acteur, chefId, etapeId, type } = input;
    const droits = await droitsSurEtapeDeType(acteur, etapeId, type);

    if (!droits.peutOuvrir) {
      return { success: false, error: MESSAGE_DOSSIER_INACCESSIBLE };
    }

    return lireDossier({ acteur, chefId, etapeId, type, droits });
  }
}

async function lireDossier(input: {
  acteur: Acteur;
  chefId: string;
  etapeId: string;
  type: TypeEtapeAObtenir;
  droits: DroitsSurEtape;
}): Promise<ServiceResult<Dossier>> {
  const { acteur, chefId, etapeId, type, droits } = input;
  const contenu = await lireContenuDossier(chefId, etapeId);

  if (!contenu) {
    return { success: false, error: MESSAGE_DOSSIER_INACCESSIBLE };
  }

  return {
    success: true,
    data: {
      ...contenu,
      ...conditionsDeValidation({ acteur, chefId, type, droits, contenu }),
    },
  };
}

function conditionsDeValidation(input: {
  acteur: Acteur;
  chefId: string;
  type: TypeEtapeAObtenir;
  droits: DroitsSurEtape;
  contenu: { estComplet: boolean; estValidee: boolean };
}) {
  const { acteur, chefId, type, droits, contenu } = input;
  const { estComplet, estValidee } = contenu;
  const peutValiderCeChef = peutTraiterDossierDe(
    acteur.role,
    acteur.id,
    chefId,
  );

  return {
    peutValider:
      droits.peutValider && peutValiderCeChef && estComplet && !estValidee,
    refusValidation: motifRefusValidation({
      type,
      aLeDroit: droits.peutValider,
      peutValiderCeChef,
      estValidee,
    }),
  };
}

async function lireContenuDossier(chefId: string, etapeId: string) {
  const [etape, chef, objectifs, estComplet, estValidee] = await Promise.all([
    prisma.etape.findUnique({
      where: { id: etapeId },
      select: { id: true, name: true },
    }),
    prisma.user.findUnique({
      where: { id: chefId },
      select: USER_RESUME_SELECT,
    }),
    prisma.objectif.findMany({
      where: { etapeId },
      include: { justifications: { where: { chefId } } },
      orderBy: { code: "asc" },
    }),
    EtapeService.estDossierComplet(chefId, etapeId),
    EtapeService.estValideePourChef(chefId, etapeId),
  ]);

  return etape && chef
    ? { chef, etape, objectifs, estComplet, estValidee }
    : null;
}

function motifRefusValidation(input: {
  type: TypeEtapeAObtenir;
  aLeDroit: boolean;
  peutValiderCeChef: boolean;
  estValidee: boolean;
}): string {
  const { type, aLeDroit, peutValiderCeChef, estValidee } = input;

  if (estValidee) {
    return MESSAGE_ETAPE_VALIDEE;
  }

  if (!aLeDroit) {
    return messageRefusValidation(type);
  }

  return peutValiderCeChef
    ? MESSAGE_DOSSIER_INCOMPLET
    : MESSAGE_AUTO_VALIDATION;
}

export async function chefsAReviserPourEtape(etape: {
  id: string;
  name: string;
  niveau: number;
}): Promise<ChefAReviser[]> {
  const [totaux, validations, statutsValides] = await Promise.all([
    prisma.objectif.groupBy({
      by: ["type"],
      where: { etapeId: etape.id },
      _count: { id: true },
    }),
    prisma.justification.findMany({
      where: {
        etapeId: etape.id,
        ...filtreJustificationsValidantes(etape.niveau),
      },
      select: { chefId: true, objectif: { select: { type: true } } },
    }),
    prisma.chefEtapeStatut.findMany({
      where: { etapeId: etape.id, statut: "VALIDE" },
      select: { chefId: true },
    }),
  ]);

  const dejaValides = new Set(statutsValides.map(({ chefId }) => chefId));
  const chefsIds = chefsAyantToutValide(
    validations.map(({ chefId, objectif }) => ({
      chefId,
      type: objectif.type,
    })),
    {
      competences: compterParType(totaux, "COMPETENCE"),
      realisations: compterParType(totaux, "REALISATION"),
    },
  ).filter((chefId) => !dejaValides.has(chefId));

  if (chefsIds.length === 0) {
    return [];
  }

  const chefs = await prisma.user.findMany({
    where: { id: { in: chefsIds } },
    select: USER_RESUME_SELECT,
  });

  return chefs.map((chef) => ({
    chef,
    etapeId: etape.id,
    etapeName: etape.name,
  }));
}
