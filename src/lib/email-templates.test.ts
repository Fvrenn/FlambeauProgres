import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  dossierAValiderEmail,
  etapeValideeEmail,
  newMessageEmail,
  newRealisationEmail,
  texteEtapeValidee,
  validationEmail,
} from "@/lib/email-templates";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("APP_URL", "https://progres.flambeaux.org");
});

const TEXTE_ETAPE_VALIDEE =
  'Félicitations ! Votre étape "Cuisine" a été officiellement validée par votre référent. Votre écusson vous sera remis lors de la prochaine remise au weekend partAGe.';

describe("etapeValideeEmail", () => {
  const email = etapeValideeEmail({
    etapeName: "Cuisine",
    validePar: "votre référent",
    viewUrl: "https://progres.flambeaux.org/",
  });

  it("ADR-0006 ligne 6 : dit mot pour mot le texte de l'étape validée, sans promettre l'écusson tout de suite", () => {
    expect(
      texteEtapeValidee({ etapeName: "Cuisine", validePar: "votre référent" }),
    ).toBe(TEXTE_ETAPE_VALIDEE);
    expect(email.text).toContain(TEXTE_ETAPE_VALIDEE);
    expect(email.text).not.toContain("coudre");
    expect(email.html).not.toContain("coudre");
  });

  it("ADR-0006 ligne 6 : porte le texte dans le corps HTML, protégé contre l'injection", () => {
    expect(email.html).toContain(
      "Félicitations ! Votre étape &quot;Cuisine&quot;",
    );
  });

  it("nomme l'étape dans le sujet et mène le bouton vers l'app", () => {
    expect(email.subject).toBe("[Cuisine] Étape validée");
    expect(email.html).toContain('href="https://progres.flambeaux.org/"');
    expect(email.text).toContain(
      "Voir ma progression : https://progres.flambeaux.org/",
    );
  });
});

describe("newMessageEmail", () => {
  const base = {
    authorName: "Jean",
    etapeName: "Cuisine",
    objectifCode: "G8",
    replyUrl: "https://progres.flambeaux.org/?justification=j1",
  };

  it("cite le message et le sujet porte le code de l'objectif", () => {
    const email = newMessageEmail({
      ...base,
      messageText: "peux-tu préciser ?",
    });

    expect(email.subject).toBe("[G8] Nouveau message");
    expect(email.text).toContain("peux-tu préciser ?");
    expect(email.text).toContain(base.replyUrl);
  });

  it("annonce une pièce jointe quand le message n'a pas de texte", () => {
    const email = newMessageEmail({ ...base, messageText: null });

    expect(email.text).toContain("📎 Pièce jointe");
  });

  it("protège le HTML contre un nom ou un message qui contient des balises", () => {
    const email = newMessageEmail({
      ...base,
      authorName: "<b>Jean</b>",
      messageText: "<script>x</script>",
    });

    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;b&gt;Jean&lt;/b&gt;");
  });
});

describe("newRealisationEmail", () => {
  it("annonce la nouvelle soumission avec son type et son lien", () => {
    const email = newRealisationEmail({
      chefName: "Chef",
      etapeName: "Cuisine",
      objectifCode: "G8",
      objectifDescription: "Cuisiner un repas",
      libelle: "réalisation",
      reviewUrl: "https://progres.flambeaux.org/referent/dashboard",
    });

    expect(email.subject).toBe("[G8] Nouvelle réalisation à valider");
    expect(email.text).toContain("Chef a soumis une nouvelle réalisation");
    expect(email.html).toContain("Voir la réalisation");
  });
});

describe("dossierAValiderEmail", () => {
  it("dit que la commission Formation a tout évalué et mène au dossier", () => {
    const email = dossierAValiderEmail({
      chefName: "Chef",
      etapeName: "Leader",
      dossierUrl: "https://progres.flambeaux.org/coordination/dossier",
    });

    expect(email.subject).toBe("[Leader] Dossier prêt à valider");
    expect(email.text).toContain("La commission Formation a évalué");
    expect(email.text).toContain("coordination/dossier");
  });
});

describe("validationEmail", () => {
  it("met une majuscule au type validé dans le sujet", () => {
    const email = validationEmail({
      chefName: "Chef",
      referentName: "Ref",
      etapeName: "Cuisine",
      objectifCode: "G8",
      objectifDescription: "Cuisiner un repas",
      libelle: "réalisation",
      viewUrl: "https://progres.flambeaux.org/?justification=j1",
    });

    expect(email.subject).toBe("[G8] Réalisation validée");
    expect(email.text).toContain("Ref vient de valider ta réalisation");
  });
});
