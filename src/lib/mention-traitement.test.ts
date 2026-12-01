import { describe, it, expect } from "vitest";

import { mentionTraitement } from "@/lib/mention-traitement";

const NOTIFICATION_A = new Date("2026-12-01T10:00:00.000Z");
const AVANT = new Date("2026-12-01T09:00:00.000Z");
const APRES = new Date("2026-12-01T11:00:00.000Z");
const PLUS_TARD = new Date("2026-12-01T12:00:00.000Z");

const CHEF_ID = "chef";

function message(auteurId: string, nom: string, createdAt: Date) {
  return { auteurId, createdAt, auteur: { name: nom } };
}

function notificationDeJustification(
  type: "NOUVELLE_JUSTIFICATION" | "NOUVEAU_COMMENTAIRE",
  justification: {
    messages?: ReturnType<typeof message>[];
    valideeAt?: Date | null;
    valideePar?: { name: string } | null;
  },
) {
  return {
    type,
    createdAt: NOTIFICATION_A,
    etapeId: null,
    justification: {
      chefId: CHEF_ID,
      messages: justification.messages ?? [],
      valideeAt: justification.valideeAt ?? null,
      valideePar: justification.valideePar ?? null,
    },
    chefConcerne: null,
  };
}

describe("mentionTraitement : évènements 1 et 3", () => {
  it("ADR-0006 ligne 19 : un évaluateur a répondu après la notification, « Traité par » son nom", () => {
    const notification = notificationDeJustification("NOUVELLE_JUSTIFICATION", {
      messages: [message("referent", "Marie", APRES)],
    });

    expect(mentionTraitement(notification)).toBe("Traité par Marie");
  });

  it("ADR-0006 ligne 19 : c'est le premier évaluateur à répondre qui est nommé, quel que soit l'ordre des messages", () => {
    const notification = notificationDeJustification("NOUVEAU_COMMENTAIRE", {
      messages: [
        message("autre", "Paul", PLUS_TARD),
        message("referent", "Marie", APRES),
      ],
    });

    expect(mentionTraitement(notification)).toBe("Traité par Marie");
  });

  it("ADR-0006 ligne 20 : un évaluateur a validé, « Traité par » son nom (le message de validation est écrit par lui)", () => {
    const notification = notificationDeJustification("NOUVELLE_JUSTIFICATION", {
      messages: [message("referent", "Marie", APRES)],
      valideeAt: APRES,
      valideePar: { name: "Marie" },
    });

    expect(mentionTraitement(notification)).toBe("Traité par Marie");
  });

  it("ADR-0006 ligne 20 : une validation sans message nomme quand même le validateur", () => {
    const notification = notificationDeJustification("NOUVELLE_JUSTIFICATION", {
      valideeAt: APRES,
      valideePar: { name: "Marie" },
    });

    expect(mentionTraitement(notification)).toBe("Traité par Marie");
  });

  it("ADR-0006 ligne 21 : personne n'a agi, pas de mention", () => {
    expect(
      mentionTraitement(
        notificationDeJustification("NOUVELLE_JUSTIFICATION", {}),
      ),
    ).toBe("");
  });

  it("ADR-0006 ligne 21 : un message du chef après la notification ne la fait pas passer pour traitée", () => {
    const notification = notificationDeJustification("NOUVEAU_COMMENTAIRE", {
      messages: [message(CHEF_ID, "Chef", APRES)],
    });

    expect(mentionTraitement(notification)).toBe("");
  });

  it("ADR-0006 ligne 21 : une réponse d'avant la notification ne compte pas", () => {
    const notification = notificationDeJustification("NOUVEAU_COMMENTAIRE", {
      messages: [message("referent", "Marie", AVANT)],
      valideeAt: AVANT,
      valideePar: { name: "Marie" },
    });

    expect(mentionTraitement(notification)).toBe("");
  });
});

describe("mentionTraitement : évènement 2, dossier prêt à valider", () => {
  const dossierAValider = {
    type: "DOSSIER_A_VALIDER" as const,
    createdAt: NOTIFICATION_A,
    etapeId: "e3",
    justification: null,
  };

  it("ADR-0006 ligne 23 : l'étape est validée pour ce chef, « Validé par » le nom du validateur", () => {
    expect(
      mentionTraitement({
        ...dossierAValider,
        chefConcerne: {
          statutsEtapes: [{ etapeId: "e3", valideePar: { name: "Coordo" } }],
        },
      }),
    ).toBe("Validé par Coordo");
  });

  it("ADR-0006 ligne 23 : une autre étape validée du même chef ne compte pas", () => {
    expect(
      mentionTraitement({
        ...dossierAValider,
        chefConcerne: {
          statutsEtapes: [{ etapeId: "e2", valideePar: { name: "Coordo" } }],
        },
      }),
    ).toBe("");
  });

  it("ADR-0006 ligne 23 : une étape validée sans valideur connu (déclarée sur la plateforme) n'invente aucun nom", () => {
    expect(
      mentionTraitement({
        ...dossierAValider,
        chefConcerne: { statutsEtapes: [{ etapeId: "e3", valideePar: null }] },
      }),
    ).toBe("");
  });

  it("ADR-0006 ligne 25 bis : une notification enregistrée avant la migration n'affiche rien", () => {
    expect(
      mentionTraitement({
        ...dossierAValider,
        etapeId: null,
        chefConcerne: null,
      }),
    ).toBe("");
  });
});

describe("mentionTraitement : les autres évènements", () => {
  it("n'affiche rien pour une notification du chef (objectif validé, étape validée)", () => {
    expect(
      mentionTraitement({
        type: "JUSTIFICATION_VALIDEE",
        createdAt: NOTIFICATION_A,
        etapeId: null,
        justification: {
          chefId: CHEF_ID,
          messages: [message("referent", "Marie", APRES)],
          valideeAt: APRES,
          valideePar: { name: "Marie" },
        },
        chefConcerne: null,
      }),
    ).toBe("");
  });
});
