import "server-only";

import type { Acteur, ServiceResult } from "@/types";

import {
  MESSAGE_REVALIDATION_REFUSEE,
  refusDeValidation,
} from "@/lib/justification";
import { accessibilite, construireContexteParcours } from "@/lib/parcours";
import { prisma } from "@/lib/prisma";
import { peutTraiterDossierDe, type TypeEtapeAObtenir } from "@/lib/roles";
import { droitsSurEtape } from "@/services/acces.service";
import { enregistrerSiPasDejaValidee } from "@/services/chef-etape-statut.service";
import { getEtatDossier } from "@/services/dossier.service";
import {
  buildResultatAcces,
  getParcoursDuChef,
} from "@/services/etape.service";
import { prevenir } from "@/services/prevenir.service";

export const MESSAGE_ETAPE_OU_CHEF_INTROUVABLE = "Étape ou Chef introuvable";
export const MESSAGE_JALON_DEJA_VALIDE = "Tu as déjà validé cette étape";
export const MESSAGE_JALON_INTROUVABLE =
  "Étape introuvable ou non auto-validable";

type ValidationEtapeInput = {
  chefId: string;
  etapeId: string;
  valideur: Acteur;
};

export function validerEtape2PourChef(
  input: ValidationEtapeInput,
): Promise<ServiceResult> {
  return validerEtape("ETAPE2", input);
}

export function validerEtape3PourChef(
  input: ValidationEtapeInput,
): Promise<ServiceResult> {
  return validerEtape("ETAPE3", input);
}

export async function autoValiderJalon(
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
  const { etape, chef, droits } = await lireValidation(input);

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

async function lireValidation({
  chefId,
  etapeId,
  valideur,
}: ValidationEtapeInput) {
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

  return { etape, chef, droits };
}
