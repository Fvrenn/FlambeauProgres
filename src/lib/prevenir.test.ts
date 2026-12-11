import type { Evenement, JustificationAnnoncee } from "@/types";

import { describe, it, expect, vi, beforeEach } from "vitest";

import { identifiantDe, redigerAvis } from "@/lib/prevenir";

const ID_DU_FIL = "<justification-j1@flambeau-progres.app>";
const EN_REPONSE_AU_FIL = { "In-Reply-To": ID_DU_FIL, References: ID_DU_FIL };

const justificationEtape2: JustificationAnnoncee = {
  id: "j1",
  chefId: "c1",
  etapeId: "e2",
  objectif: {
    code: "G8",
    description: "Cuisiner un repas",
    type: "REALISATION",
  },
  etape: { name: "Cuisine", type: "ETAPE2" },
  chef: { name: "Chef", email: "chef@x.fr" },
};

const justificationEtape3: JustificationAnnoncee = {
  ...justificationEtape2,
  etapeId: "e3",
  etape: { name: "Leader", type: "ETAPE3" },
};

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("APP_URL", "https://progres.flambeaux.org");
});

describe("redigerAvis : justification soumise", () => {
  const evenement: Evenement = {
    nom: "JUSTIFICATION_SOUMISE",
    justificationId: "j1",
    chefName: "Chef",
    objectif: justificationEtape2.objectif,
    etape: { id: "e2", name: "Cuisine", type: "ETAPE2" },
  };

  it("annonce la soumission dans la notification, rattachée à la justification", () => {
    expect(redigerAvis(evenement).notification).toEqual({
      type: "NOUVELLE_JUSTIFICATION",
      titre: "Nouvelle réalisation à valider",
      message:
        'Chef a soumis une nouvelle réalisation pour l\'étape "Cuisine".',
      justificationId: "j1",
    });
  });

  it("ouvre le fil de la boîte mail : l'email pose le Message-ID que les suivants citent", () => {
    const { email } = redigerAvis(evenement);

    expect(email.messageId).toBe(ID_DU_FIL);
    expect(email.headers).toBeUndefined();
    expect(email.contenu.subject).toBe("[G8] Nouvelle réalisation à valider");
    expect(email.contenu.text).toContain(
      "https://progres.flambeaux.org/referent/dashboard?etapeId=e2&justification=j1",
    );
  });

  it("envoie la Commission dans son espace pour une Étape 3", () => {
    const { email } = redigerAvis({
      ...evenement,
      etape: { id: "e3", name: "Leader", type: "ETAPE3" },
    });

    expect(email.contenu.text).toContain(
      "https://progres.flambeaux.org/commission/evaluations?justification=j1",
    );
  });
});

describe("redigerAvis : dossier prêt à valider", () => {
  const evenement: Evenement = {
    nom: "DOSSIER_A_VALIDER",
    chefId: "c1",
    chefName: "Chef",
    etape: { id: "e3", name: "Leader" },
  };

  it("ADR-0006 ligne 23 : dit que la commission a évalué tout le dossier, rattaché à son étape et à son chef, sans justification", () => {
    expect(redigerAvis(evenement).notification).toEqual({
      type: "DOSSIER_A_VALIDER",
      titre: "Dossier prêt à valider",
      message:
        'La commission Formation a évalué tout le dossier de Chef pour l\'étape "Leader".',
      etapeId: "e3",
      chefConcerneId: "c1",
    });
  });

  it("mène l'email au dossier dans l'espace Coordination", () => {
    const { email } = redigerAvis(evenement);

    expect(email.contenu.subject).toBe("[Leader] Dossier prêt à valider");
    expect(email.contenu.text).toContain(
      "https://progres.flambeaux.org/coordination/dossier?chefId=c1&etapeId=e3",
    );
  });
});

describe("redigerAvis : message du chef", () => {
  const evenement: Evenement = {
    nom: "MESSAGE_DU_CHEF",
    justification: justificationEtape2,
    message: { auteur: "Chef", texte: "voici ma réponse" },
  };

  it("prévient les évaluateurs que le chef a répondu", () => {
    expect(redigerAvis(evenement).notification).toEqual({
      type: "NOUVEAU_COMMENTAIRE",
      titre: "Nouveau message du chef",
      message: 'Chef a répondu pour "G8".',
      justificationId: "j1",
    });
  });

  it("ADR-0006 ligne 3 : l'email cite le message, répond dans le fil et mène à la page du fil", () => {
    const { email } = redigerAvis(evenement);

    expect(email.contenu.subject).toBe("[G8] Nouveau message");
    expect(email.contenu.text).toContain("voici ma réponse");
    expect(email.headers).toEqual(EN_REPONSE_AU_FIL);
    expect(email.contenu.text).toContain(
      "https://progres.flambeaux.org/referent/dashboard?etapeId=e2&justification=j1",
    );
  });

  it("route vers la Commission quand l'étape est une Étape 3", () => {
    const { email } = redigerAvis({
      ...evenement,
      justification: justificationEtape3,
    });

    expect(email.contenu.text).toContain("/commission/evaluations");
  });
});

describe("redigerAvis : message d'un évaluateur", () => {
  const evenement: Evenement = {
    nom: "MESSAGE_D_EVALUATEUR",
    justification: justificationEtape2,
    message: { auteur: "Ref", texte: "peux-tu préciser ?" },
  };

  it("nomme le référent pour une Étape 2", () => {
    expect(redigerAvis(evenement).notification.message).toBe(
      'Nouveau message de votre référent au sujet de "G8".',
    );
  });

  it("nomme la commission Formation pour une Étape 3", () => {
    const { notification } = redigerAvis({
      ...evenement,
      justification: justificationEtape3,
    });

    expect(notification.message).toBe(
      'Nouveau message de la commission Formation au sujet de "G8".',
    );
  });

  it("ADR-0006 ligne 4 : l'email répond dans le fil et mène le chef à sa justification", () => {
    const { email } = redigerAvis(evenement);

    expect(email.headers).toEqual(EN_REPONSE_AU_FIL);
    expect(email.contenu.text).toContain("peux-tu préciser ?");
    expect(email.contenu.text).toContain(
      "https://progres.flambeaux.org/?justification=j1",
    );
  });
});

describe("redigerAvis : objectif validé", () => {
  const evenement: Evenement = {
    nom: "OBJECTIF_VALIDE",
    justification: justificationEtape2,
    valideurName: "Ref",
  };

  it("félicite le chef de la validation de sa réalisation", () => {
    expect(redigerAvis(evenement).notification).toEqual({
      type: "JUSTIFICATION_VALIDEE",
      titre: "Réalisation validée !",
      message: 'Votre réalisation "G8" a été validée par votre référent.',
      justificationId: "j1",
    });
  });

  it("ADR-0006 ligne 5 : l'email répond dans le fil et nomme celui qui a validé", () => {
    const { email } = redigerAvis(evenement);

    expect(email.contenu.subject).toBe("[G8] Réalisation validée");
    expect(email.contenu.text).toContain("Ref vient de valider");
    expect(email.headers).toEqual(EN_REPONSE_AU_FIL);
  });
});

describe("redigerAvis : étape validée", () => {
  const evenement: Evenement = {
    nom: "ETAPE_VALIDEE",
    chef: { id: "c1", email: "chef@x.fr" },
    etape: { id: "e2", name: "Cuisine" },
  };
  const TEXTE =
    'Félicitations ! Votre étape "Cuisine" a été validée. Votre écusson vous sera remis lors de la prochaine remise au weekend partAGe.';

  it("ADR-0006 ligne 6 : la notification dit le texte de l'étape validée, sans « coudre »", () => {
    const { notification } = redigerAvis(evenement);

    expect(notification).toMatchObject({
      type: "ETAPE_COMPLETE",
      titre: "Étape validée !",
      message: TEXTE,
    });
    expect(notification.message).not.toContain("coudre");
  });

  it("ADR-0006 ligne 25 : la notification est rattachée à l'étape validée, et à aucun chef (son destinataire est le chef)", () => {
    const { notification } = redigerAvis(evenement);

    expect(notification.etapeId).toBe("e2");
    expect(notification.chefConcerneId).toBeUndefined();
  });

  it("ADR-0006 ligne 6 : l'email dit le même texte, mène le chef à la fiche de cette étape, hors fil", () => {
    const { email } = redigerAvis(evenement);

    expect(email.contenu.text).toContain(TEXTE);
    expect(email.contenu.text).toContain(
      "https://progres.flambeaux.org/?etape=e2",
    );
    expect(email.messageId).toBeUndefined();
    expect(email.headers).toBeUndefined();
  });
});

describe("identifiantDe", () => {
  it("nomme la justification, ou le chef et l'étape, concernés par l'évènement", () => {
    expect(
      identifiantDe({
        nom: "OBJECTIF_VALIDE",
        justification: justificationEtape2,
        valideurName: "Ref",
      }),
    ).toBe("justification j1");
    expect(
      identifiantDe({
        nom: "DOSSIER_A_VALIDER",
        chefId: "c1",
        chefName: "Chef",
        etape: { id: "e3", name: "Leader" },
      }),
    ).toBe("chef c1, étape e3");
    expect(
      identifiantDe({
        nom: "ETAPE_VALIDEE",
        chef: { id: "c1", email: "chef@x.fr" },
        etape: { id: "e2", name: "Cuisine" },
      }),
    ).toBe("chef c1, étape e2");
  });
});
