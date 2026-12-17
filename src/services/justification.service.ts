import "server-only";

import type { ServiceResult } from "@/types";
import type { TypeObjectif } from "@prisma/client";
import type { FichierData } from "@/services/piece-jointe.service";

import {
  justificationALaSoumission,
  LIBELLE_TYPE_OBJECTIF,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { messageDejaValidee } from "@/lib/statut-de-depart";
import { reglesSoumission, refusSoumission } from "@/lib/saisie-justification";
import {
  CONFLIT_JUSTIFICATION,
  DiscussionService,
} from "@/services/discussion.service";
import { EtapeService } from "@/services/etape.service";
import { prevenir } from "@/services/prevenir.service";

export const MESSAGE_OBJECTIF_INTROUVABLE = "Objectif non trouvé";

type Soumission = {
  chefId: string;
  chefName: string;
  objectifId: string;
  contenu: string;
};

type SoumissionAvecFichier = Soumission & { fichierData: FichierData | null };

export class JustificationService {
  static submitCompetence(input: Soumission) {
    return soumettre({ ...input, fichierData: null }, "COMPETENCE");
  }

  static submitRealisation(input: SoumissionAvecFichier) {
    return soumettre(input, "REALISATION");
  }
}

function refus(error: string) {
  return { success: false as const, error };
}

function lireObjectif(objectifId: string) {
  return prisma.objectif.findUnique({
    where: { id: objectifId },
    include: { etape: { select: { niveau: true, name: true, type: true } } },
  });
}

async function soumettre(
  input: SoumissionAvecFichier,
  typeAttendu: TypeObjectif,
): Promise<ServiceResult> {
  const { chefId, objectifId, contenu, fichierData } = input;
  const objectif = await lireObjectif(objectifId);

  if (!objectif) {
    return refus(MESSAGE_OBJECTIF_INTROUVABLE);
  }

  if (objectif.type !== typeAttendu) {
    return refus(
      `Cet objectif n'est pas une ${LIBELLE_TYPE_OBJECTIF[typeAttendu]}`,
    );
  }

  const acces = await EtapeService.verifierAcces(chefId, objectif.etapeId);

  if (!acces.success) {
    return refus(acces.error);
  }

  const regles = reglesSoumission(objectif, objectif.etape.niveau);
  const erreur = refusSoumission(regles, {
    contenu,
    aUnFichier: !!fichierData,
  });

  if (erreur) return refus(erreur);

  return enregistrerSoumission({ ...input, contenu: contenu.trim() }, objectif);
}

async function enregistrerSoumission(
  input: SoumissionAvecFichier,
  objectif: NonNullable<Awaited<ReturnType<typeof lireObjectif>>>,
): Promise<ServiceResult> {
  const { chefId, chefName, objectifId, contenu, fichierData } = input;
  const { etapeId, etape, type } = objectif;
  const existante = await prisma.justification.findFirst({
    where: { objectifId, chefId },
    select: { id: true, statut: true },
  });

  if (existante?.statut === "VALIDEE") return refus(messageDejaValidee(type));

  const data = {
    contenu: contenu || null,
    ...justificationALaSoumission(type, etape.niveau, new Date()),
  };
  const justificationId = await prisma.$transaction(async (tx) => {
    let id = existante?.id;

    if (existante) {
      const { count } = await tx.justification.updateMany({
        where: existante,
        data,
      });

      if (!count) return null;
    } else {
      const creee = await tx.justification.create({
        data: { objectifId, chefId, etapeId, ...data },
      });

      id = creee.id;
    }

    if (id && data.statut === "SOUMISE") {
      await DiscussionService.addMessage(tx, {
        justificationId: id,
        auteurId: chefId,
        contenu: data.contenu,
        type: "USER",
        fichierData,
      });
    }

    return id;
  });

  if (!justificationId) return CONFLIT_JUSTIFICATION;

  if (data.statut === "SOUMISE") {
    await prevenir({
      nom: "JUSTIFICATION_SOUMISE",
      justificationId,
      chefName,
      objectif,
      etape: { id: etapeId, name: etape.name, type: etape.type },
    });
  }

  return { success: true };
}
