import "server-only";

import type { Acteur, ServiceResult } from "@/types";
import type { OrigineValidation, TypeEtape } from "@prisma/client";

import {
  chefsAyantToutValide,
  compterParType,
  filtreJustificationsValidantes,
  MESSAGE_AUTO_VALIDATION,
  MESSAGE_DOSSIER_INCOMPLET,
  STATUTS_VALIDES,
} from "@/lib/justification";
import {
  auMoinsUneSpecialiteValidee,
  construireContexteParcours,
  etapeEstAccessible,
  etapeEstDebloquee,
  NIVEAU_PROFILS,
  niveauMaxDebloque,
} from "@/lib/parcours";
import { prisma } from "@/lib/prisma";
import {
  type DroitsSurEtape,
  messageRefusValidation,
  peutTraiterDossierDe,
  type TypeEtapeAObtenir,
} from "@/lib/roles";
import { droitsSurEtape } from "@/services/acces.service";
import { NotificationService } from "@/services/notification.service";

export const MESSAGE_ETAPE_OU_CHEF_INTROUVABLE = "Étape ou Chef introuvable";

type ValidationEtapeInput = {
  chefId: string;
  etapeId: string;
  valideur: Acteur;
};

const VALIDEUR_PAR_TYPE: Record<TypeEtapeAObtenir, string> = {
  ETAPE2: "votre référent",
  ETAPE3: "le Coordinateur National",
};

type EtapeProgressForChef = {
  id: string;
  number: string;
  name: string;
  imageSrc: string | null;
  couleur: string | null;
  niveau: number;
  type: TypeEtape;
  done: number;
  total: number;
  verrouille: boolean;
  isValidated: boolean;
  origineValidation: OrigineValidation | null;
};

export class EtapeService {
  static async getProgressForChef(
    chefId: string,
  ): Promise<EtapeProgressForChef[]> {
    const [etapes, validees, validations] = await Promise.all([
      prisma.etape.findMany({
        orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
        select: {
          id: true,
          number: true,
          name: true,
          image_src: true,
          couleur: true,
          niveau: true,
          type: true,
          specialiteId: true,
          _count: { select: { objectifs: true } },
        },
      }),
      prisma.justification.groupBy({
        by: ["etapeId"],
        where: { chefId, statut: { in: STATUTS_VALIDES } },
        _count: { id: true },
      }),
      getValidationsDuChef(chefId),
    ]);

    const { etapesValidees, originesParEtape } = validations;
    const doneByEtape = new Map(validees.map((v) => [v.etapeId, v._count.id]));
    const contexte = construireContexteParcours(etapes, etapesValidees);

    return etapes.map((etape) => ({
      id: etape.id,
      number: etape.number,
      name: etape.name,
      imageSrc: etape.image_src,
      couleur: etape.couleur,
      niveau: etape.niveau,
      type: etape.type,
      done: doneByEtape.get(etape.id) ?? 0,
      total: etape._count.objectifs,
      verrouille: !etapeEstAccessible(etape, contexte),
      isValidated: etapesValidees.has(etape.id),
      origineValidation: originesParEtape.get(etape.id) ?? null,
    }));
  }

  static async estAccessiblePourChef(
    chefId: string,
    etapeId: string,
  ): Promise<boolean> {
    const { etapes, etapesValidees } = await getParcoursDuChef(chefId);

    const etape = etapes.find((candidate) => candidate.id === etapeId);

    if (!etape) {
      return false;
    }

    return etapeEstAccessible(
      etape,
      construireContexteParcours(etapes, etapesValidees),
    );
  }

  static async estValideePourChef(
    chefId: string,
    etapeId: string,
  ): Promise<boolean> {
    const statut = await prisma.chefEtapeStatut.findUnique({
      where: { chefId_etapeId: { chefId, etapeId } },
      select: { statut: true },
    });

    return statut?.statut === "VALIDE";
  }

  static async getDashboardEtapesForChef(chefId: string) {
    const [etapes, { etapesValidees, originesParEtape }] = await Promise.all([
      prisma.etape.findMany({
        orderBy: [{ niveau: "asc" }, { ordre: "asc" }],
        include: {
          objectifs: {
            include: { justifications: { where: { chefId } } },
          },
        },
      }),
      getValidationsDuChef(chefId),
    ]);

    const contexte = construireContexteParcours(etapes, etapesValidees);

    return etapes.map((etape) => ({
      ...etape,
      isValidated: etapesValidees.has(etape.id),
      origineValidation: originesParEtape.get(etape.id) ?? null,
      verrouille: !etapeEstAccessible(etape, contexte),
    }));
  }

  static validerEtape2(input: ValidationEtapeInput): Promise<ServiceResult> {
    return validerEtape("ETAPE2", input);
  }

  static validerEtape3(input: ValidationEtapeInput): Promise<ServiceResult> {
    return validerEtape("ETAPE3", input);
  }

  static async estDossierComplet(
    chefId: string,
    etapeId: string,
  ): Promise<boolean> {
    const etape = await prisma.etape.findUnique({
      where: { id: etapeId },
      select: { niveau: true },
    });

    if (!etape) {
      return false;
    }

    const [totaux, validations] = await Promise.all([
      prisma.objectif.groupBy({
        by: ["type"],
        where: { etapeId },
        _count: { id: true },
      }),
      prisma.justification.findMany({
        where: {
          chefId,
          etapeId,
          ...filtreJustificationsValidantes(etape.niveau),
        },
        select: { chefId: true, objectif: { select: { type: true } } },
      }),
    ]);

    return chefsAyantToutValide(
      validations.map(({ objectif }) => ({ chefId, type: objectif.type })),
      {
        competences: compterParType(totaux, "COMPETENCE"),
        realisations: compterParType(totaux, "REALISATION"),
      },
    ).includes(chefId);
  }

  static async autoValiderJalon(
    chefId: string,
    etapeId: string,
  ): Promise<ServiceResult> {
    const { etapes, etapesValidees } = await getParcoursDuChef(chefId);

    const etape = etapes.find((candidate) => candidate.id === etapeId);

    if (!etape || etape.type !== "JALON") {
      return {
        success: false,
        error: "Étape introuvable ou non auto-validable",
      };
    }

    const jalons = etapes.filter((candidate) => candidate.type === "JALON");
    const niveauMax = niveauMaxDebloque(jalons, etapesValidees);

    if (!etapeEstDebloquee(etape.niveau, niveauMax)) {
      return {
        success: false,
        error: "Tu dois d'abord valider l'étape précédente",
      };
    }

    if (
      etape.niveau >= NIVEAU_PROFILS &&
      !auMoinsUneSpecialiteValidee(etapes, etapesValidees)
    ) {
      return {
        success: false,
        error: "Tu dois d'abord valider une spécialité",
      };
    }

    await enregistrerValidation(chefId, etapeId, null);

    return { success: true };
  }
}

async function validerEtape(
  type: TypeEtapeAObtenir,
  input: ValidationEtapeInput,
): Promise<ServiceResult> {
  const verification = await verifierValidation(type, input);

  if (!verification.success) {
    return verification;
  }

  const { chefId, etapeId, valideur } = input;

  await enregistrerValidation(chefId, etapeId, valideur.id);

  await NotificationService.createNotification({
    destinataireId: chefId,
    type: "ETAPE_COMPLETE",
    titre: "Étape validée !",
    message: `Félicitations ! Votre étape "${verification.data.nomEtape}" a été officiellement validée par ${VALIDEUR_PAR_TYPE[type]}. Vous pouvez coudre son écusson sur votre chemise !`,
  });

  return { success: true };
}

function refusDeValidation(input: {
  type: TypeEtapeAObtenir;
  valideur: Acteur;
  chefId: string;
  droits: DroitsSurEtape;
}): string | null {
  const { type, valideur, chefId, droits } = input;

  if (!droits.peutValider) {
    return messageRefusValidation(type);
  }

  return peutTraiterDossierDe(valideur.role, valideur.id, chefId)
    ? null
    : MESSAGE_AUTO_VALIDATION;
}

async function verifierValidation(
  type: TypeEtapeAObtenir,
  input: ValidationEtapeInput,
): Promise<ServiceResult<{ nomEtape: string }>> {
  const { chefId, etapeId, valideur } = input;

  const [etape, chef, droits] = await Promise.all([
    prisma.etape.findUnique({
      where: { id: etapeId },
      select: { name: true, type: true },
    }),
    prisma.user.findUnique({ where: { id: chefId }, select: { id: true } }),
    droitsSurEtape(valideur, etapeId),
  ]);

  if (!etape || !chef || etape.type !== type) {
    return { success: false, error: MESSAGE_ETAPE_OU_CHEF_INTROUVABLE };
  }

  const refus = refusDeValidation({ type, valideur, chefId, droits });

  if (refus) {
    return { success: false, error: refus };
  }

  if (!(await EtapeService.estDossierComplet(chefId, etapeId))) {
    return { success: false, error: MESSAGE_DOSSIER_INCOMPLET };
  }

  return { success: true, data: { nomEtape: etape.name } };
}

async function getParcoursDuChef(chefId: string) {
  const [etapes, { etapesValidees }] = await Promise.all([
    prisma.etape.findMany({
      select: { id: true, niveau: true, type: true, specialiteId: true },
    }),
    getValidationsDuChef(chefId),
  ]);

  return { etapes, etapesValidees };
}

async function getValidationsDuChef(chefId: string) {
  const statuts = await prisma.chefEtapeStatut.findMany({
    where: { chefId, statut: "VALIDE" },
    select: { etapeId: true, origine: true },
  });

  return {
    etapesValidees: new Set(statuts.map((statut) => statut.etapeId)),
    originesParEtape: new Map(
      statuts.map((statut) => [statut.etapeId, statut.origine]),
    ),
  };
}

function enregistrerValidation(
  chefId: string,
  etapeId: string,
  valideeParId: string | null,
) {
  const validation = {
    statut: "VALIDE" as const,
    origine: "APP" as const,
    valideeAt: new Date(),
    valideeParId,
  };

  return prisma.chefEtapeStatut.upsert({
    where: { chefId_etapeId: { chefId, etapeId } },
    update: validation,
    create: { chefId, etapeId, ...validation },
  });
}
