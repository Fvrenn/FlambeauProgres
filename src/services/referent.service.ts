import "server-only";

import type { Etape, Prisma } from "@prisma/client";
import type { Acteur, ServiceResult, UserResume } from "@/types";

import { type EtatDossier, refusDeValidation } from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import {
  type DroitsSurEtape,
  peutTraiterDossierDe,
  type TypeEtapeAObtenir,
} from "@/lib/roles";
import { droitsSurEtapeDeType } from "@/services/acces.service";
import {
  getDossiersAValider,
  getEtatDossier,
} from "@/services/dossier.service";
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

export const MESSAGE_DOSSIER_INACCESSIBLE =
  "Dossier introuvable ou accès refusé";

export const JUSTIFICATION_SUIVIE_INCLUDE = {
  chef: { select: USER_RESUME_SELECT },
  etape: { select: { name: true } },
  objectif: { select: { id: true, code: true, description: true, type: true } },
  messages: { select: { auteurId: true } },
} satisfies Prisma.JustificationInclude;

export class ReferentService {
  static async getDashboard(etapeId: string) {
    const etape = await prisma.etape.findUnique({
      where: { id: etapeId },
      select: { id: true, name: true, niveau: true, type: true },
    });

    const [dossiersAValider, justificationsAValider, justificationsEnAttente] =
      await Promise.all([
        etape ? getDossiersAValider(etape) : [],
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

    return {
      dossiersAValider,
      justificationsAValider,
      justificationsEnAttente,
    };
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
  contenu: EtatDossier;
}) {
  const { acteur, chefId, type, droits, contenu } = input;
  const refus = refusDeValidation({
    type,
    aLeDroit: droits.peutValider,
    peutTraiterCeChef: peutTraiterDossierDe(acteur.role, acteur.id, chefId),
    etat: contenu,
  });

  return { peutValider: refus === null, refusValidation: refus ?? "" };
}

async function lireContenuDossier(chefId: string, etapeId: string) {
  const etape = await prisma.etape.findUnique({
    where: { id: etapeId },
    select: { id: true, name: true, niveau: true },
  });

  if (!etape) {
    return null;
  }

  const [chef, objectifs, etat] = await Promise.all([
    prisma.user.findUnique({
      where: { id: chefId },
      select: USER_RESUME_SELECT,
    }),
    prisma.objectif.findMany({
      where: { etapeId },
      include: { justifications: { where: { chefId } } },
      orderBy: { code: "asc" },
    }),
    getEtatDossier(chefId, etape),
  ]);

  return chef
    ? { chef, etape: { id: etape.id, name: etape.name }, objectifs, ...etat }
    : null;
}
