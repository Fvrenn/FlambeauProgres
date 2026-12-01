import "server-only";

import type { Acteur, ServiceResult } from "@/types";
import type { OrigineValidation, TypeEtape } from "@prisma/client";

import { Prisma } from "@prisma/client";

import {
  MESSAGE_REVALIDATION_REFUSEE,
  refusDeValidation,
  STATUTS_VALIDES,
} from "@/lib/justification";
import {
  type Accessibilite,
  accessibilite,
  construireContexteParcours,
  MESSAGES_REFUS_ACCES,
} from "@/lib/parcours";
import { prisma } from "@/lib/prisma";
import { peutTraiterDossierDe, type TypeEtapeAObtenir } from "@/lib/roles";
import { droitsSurEtape } from "@/services/acces.service";
import { getEtatDossier } from "@/services/dossier.service";
import { prevenir } from "@/services/prevenir.service";

export const MESSAGE_ETAPE_OU_CHEF_INTROUVABLE = "Étape ou Chef introuvable";
export const MESSAGE_ETAPE_INTROUVABLE = "Étape introuvable";
export const MESSAGE_JALON_DEJA_VALIDE = "Tu as déjà validé cette étape";
const MESSAGE_JALON_INTROUVABLE = "Étape introuvable ou non auto-validable";

type ValidationEtapeInput = {
  chefId: string;
  etapeId: string;
  valideur: Acteur;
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
      verrouille: !accessibilite(etape, contexte).accessible,
      isValidated: etapesValidees.has(etape.id),
      origineValidation: originesParEtape.get(etape.id) ?? null,
    }));
  }

  static async verifierAcces(
    chefId: string,
    etapeId: string,
  ): Promise<ServiceResult> {
    const { etapes, etapesValidees } = await getParcoursDuChef(chefId);

    const etape = etapes.find((candidate) => candidate.id === etapeId);

    if (!etape) {
      return { success: false, error: MESSAGE_ETAPE_INTROUVABLE };
    }

    return buildResultatAcces(
      accessibilite(etape, construireContexteParcours(etapes, etapesValidees)),
    );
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
      verrouille: !accessibilite(etape, contexte).accessible,
    }));
  }

  static validerEtape2(input: ValidationEtapeInput): Promise<ServiceResult> {
    return validerEtape("ETAPE2", input);
  }

  static validerEtape3(input: ValidationEtapeInput): Promise<ServiceResult> {
    return validerEtape("ETAPE3", input);
  }

  static async autoValiderJalon(
    chefId: string,
    etapeId: string,
  ): Promise<ServiceResult> {
    const { etapes, etapesValidees } = await getParcoursDuChef(chefId);

    const etape = etapes.find((candidate) => candidate.id === etapeId);

    if (!etape || etape.type !== "JALON") {
      return { success: false, error: MESSAGE_JALON_INTROUVABLE };
    }

    if (etapesValidees.has(etapeId)) {
      return { success: false, error: MESSAGE_JALON_DEJA_VALIDE };
    }

    const acces = buildResultatAcces(
      accessibilite(etape, construireContexteParcours(etapes, etapesValidees)),
    );

    if (!acces.success) {
      return acces;
    }

    return validerLeJalon(chefId, etapeId);
  }
}

async function validerLeJalon(
  chefId: string,
  etapeId: string,
): Promise<ServiceResult> {
  const estEnregistree = await enregistrerSiPasDejaValidee(
    chefId,
    etapeId,
    null,
  );

  return estEnregistree
    ? { success: true }
    : { success: false, error: MESSAGE_JALON_DEJA_VALIDE };
}

function buildResultatAcces(acces: Accessibilite): ServiceResult {
  return acces.accessible
    ? { success: true }
    : { success: false, error: MESSAGES_REFUS_ACCES[acces.motif] };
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

  const estEnregistree = await enregistrerSiPasDejaValidee(
    chefId,
    etapeId,
    valideur.id,
  );

  if (!estEnregistree) {
    return { success: false, error: MESSAGE_REVALIDATION_REFUSEE };
  }

  await prevenir({
    nom: "ETAPE_VALIDEE",
    chef: verification.data.chef,
    etape: { id: etapeId, name: verification.data.nomEtape },
  });

  return { success: true };
}

async function verifierValidation(
  type: TypeEtapeAObtenir,
  input: ValidationEtapeInput,
): Promise<
  ServiceResult<{ nomEtape: string; chef: { id: string; email: string } }>
> {
  const { chefId, etapeId, valideur } = input;

  const [etape, chef, droits] = await Promise.all([
    prisma.etape.findUnique({
      where: { id: etapeId },
      select: { name: true, type: true, niveau: true },
    }),
    prisma.user.findUnique({
      where: { id: chefId },
      select: { id: true, email: true },
    }),
    droitsSurEtape(valideur, etapeId),
  ]);

  if (!etape || !chef || etape.type !== type) {
    return { success: false, error: MESSAGE_ETAPE_OU_CHEF_INTROUVABLE };
  }

  const refus = refusDeValidation({
    type,
    aLeDroit: droits.peutValider,
    peutTraiterCeChef: peutTraiterDossierDe(valideur.role, valideur.id, chefId),
    etat: await getEtatDossier(chefId, { id: etapeId, niveau: etape.niveau }),
  });

  if (refus) {
    return { success: false, error: refus };
  }

  return { success: true, data: { nomEtape: etape.name, chef } };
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

async function enregistrerSiPasDejaValidee(
  chefId: string,
  etapeId: string,
  valideeParId: string | null,
): Promise<boolean> {
  const validation = {
    statut: "VALIDE" as const,
    origine: "APP" as const,
    valideeAt: new Date(),
    valideeParId,
  };

  const { count } = await prisma.chefEtapeStatut.updateMany({
    where: { chefId, etapeId, statut: { not: "VALIDE" } },
    data: validation,
  });

  return count > 0 || (await creerSansDoublon(chefId, etapeId, validation));
}

async function creerSansDoublon(
  chefId: string,
  etapeId: string,
  validation: Omit<
    Prisma.ChefEtapeStatutUncheckedCreateInput,
    "chefId" | "etapeId"
  >,
): Promise<boolean> {
  try {
    await prisma.chefEtapeStatut.create({
      data: { ...validation, chefId, etapeId },
    });

    return true;
  } catch (erreur) {
    if (
      erreur instanceof Prisma.PrismaClientKnownRequestError &&
      erreur.code === "P2002"
    ) {
      return false;
    }

    throw erreur;
  }
}
