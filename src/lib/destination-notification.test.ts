import { describe, it, expect, vi, beforeEach } from "vitest";

import { destinationDe } from "@/lib/destination-notification";
import { dossierAValiderUrl, evaluateurThreadUrl } from "@/lib/links";

const ORIGINE = "https://progres.flambeaux.org";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("APP_URL", ORIGINE);
});

function justificationEtape(type: "ETAPE2" | "ETAPE3") {
  return { id: "j1", etapeId: "e1", etape: { type } };
}

describe("destinationDe : évènements 1 et 3, côté évaluateur", () => {
  it("ADR-0006 ligne 22 : une justification soumise sur une Étape 2 ouvre le fil dans l'espace référent, comme l'email", () => {
    const destination = destinationDe({
      type: "NOUVELLE_JUSTIFICATION",
      etapeId: null,
      chefConcerneId: null,
      justification: justificationEtape("ETAPE2"),
    });

    expect(destination).toEqual({
      type: "page",
      href: "/referent/dashboard?etapeId=e1&justification=j1",
    });
    expect(`${ORIGINE}${(destination as { href: string }).href}`).toBe(
      evaluateurThreadUrl({ id: "e1", type: "ETAPE2" }, "j1"),
    );
  });

  it("ADR-0006 ligne 22 : un message du chef sur une Étape 3 ouvre le fil dans l'espace commission, comme l'email", () => {
    const destination = destinationDe({
      type: "NOUVEAU_COMMENTAIRE",
      etapeId: null,
      chefConcerneId: null,
      justification: justificationEtape("ETAPE3"),
    });

    expect(destination).toEqual({
      type: "page",
      href: "/commission/evaluations?justification=j1",
    });
    expect(`${ORIGINE}${(destination as { href: string }).href}`).toBe(
      evaluateurThreadUrl({ id: "e1", type: "ETAPE3" }, "j1"),
    );
  });
});

describe("destinationDe : évènement 2, dossier prêt à valider", () => {
  it("ADR-0006 ligne 23 : le clic ouvre le dossier du chef concerné dans l'espace Coordination, comme l'email", () => {
    const destination = destinationDe({
      type: "DOSSIER_A_VALIDER",
      etapeId: "e3",
      chefConcerneId: "c1",
      justification: null,
    });

    expect(destination).toEqual({
      type: "page",
      href: "/coordination/dossier?chefId=c1&etapeId=e3",
    });
    expect(`${ORIGINE}${(destination as { href: string }).href}`).toBe(
      dossierAValiderUrl("c1", "e3"),
    );
  });

  it("ADR-0006 ligne 25 bis : une notification enregistrée avant la migration mène à l'accueil de la Coordination", () => {
    expect(
      destinationDe({
        type: "DOSSIER_A_VALIDER",
        etapeId: null,
        chefConcerneId: null,
        justification: null,
      }),
    ).toEqual({ type: "page", href: "/coordination/validations" });
  });
});

describe("destinationDe : évènement 6, étape validée", () => {
  it("ADR-0006 ligne 25 : le clic ouvre la fiche de cette étape, sans sous-onglet", () => {
    expect(
      destinationDe({
        type: "ETAPE_COMPLETE",
        etapeId: "e2",
        chefConcerneId: null,
        justification: null,
      }),
    ).toEqual({ type: "etape", etapeId: "e2", sousOnglet: null });
  });

  it("ADR-0006 ligne 25 bis : une notification enregistrée avant la migration mène à l'accueil du chef", () => {
    expect(
      destinationDe({
        type: "ETAPE_COMPLETE",
        etapeId: null,
        chefConcerneId: null,
        justification: null,
      }),
    ).toEqual({ type: "page", href: "/" });
  });
});

describe("destinationDe : évènements 4 et 5, côté chef (comportement d'avant conservé)", () => {
  it("une demande de précisions ouvre l'étape de la justification, sur l'onglet des réalisations", () => {
    expect(
      destinationDe({
        type: "DEMANDE_PRECISION",
        etapeId: null,
        chefConcerneId: null,
        justification: justificationEtape("ETAPE2"),
      }),
    ).toEqual({ type: "etape", etapeId: "e1", sousOnglet: "realisations" });
  });

  it("un objectif validé ouvre l'étape de la justification, sans sous-onglet", () => {
    expect(
      destinationDe({
        type: "JUSTIFICATION_VALIDEE",
        etapeId: null,
        chefConcerneId: null,
        justification: justificationEtape("ETAPE2"),
      }),
    ).toEqual({ type: "etape", etapeId: "e1", sousOnglet: null });
  });
});
