import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  cheminDossierAValider,
  cheminEvaluateurThread,
  chefThreadUrl,
  dossierAValiderUrl,
  etapeChefUrl,
  evaluateurThreadUrl,
} from "@/lib/links";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("APP_URL", "https://progres.flambeaux.org");
});

describe("evaluateurThreadUrl", () => {
  it("envoie le référent sur son dashboard pour une Étape 2", () => {
    expect(evaluateurThreadUrl({ id: "e2", type: "ETAPE2" }, "j1")).toBe(
      "https://progres.flambeaux.org/referent/dashboard?etapeId=e2&justification=j1",
    );
  });

  it("envoie la commission dans son espace pour une Étape 3", () => {
    expect(evaluateurThreadUrl({ id: "e3", type: "ETAPE3" }, "j1")).toBe(
      "https://progres.flambeaux.org/commission/evaluations?justification=j1",
    );
  });
});

describe("dossierAValiderUrl", () => {
  it("ouvre le dossier dans l'espace Coordination", () => {
    expect(dossierAValiderUrl("c1", "e3")).toBe(
      "https://progres.flambeaux.org/coordination/dossier?chefId=c1&etapeId=e3",
    );
  });
});

describe("liens vers l'écran du chef", () => {
  it("chefThreadUrl ouvre la justification sur le tableau de bord", () => {
    expect(chefThreadUrl("j1")).toBe(
      "https://progres.flambeaux.org/?justification=j1",
    );
  });

  it("etapeChefUrl ouvre la fiche de l'étape sur le tableau de bord", () => {
    expect(etapeChefUrl("e2")).toBe("https://progres.flambeaux.org/?etape=e2");
  });
});

describe("chemins relatifs (la destination d'une notification)", () => {
  it("cheminEvaluateurThread est la partie de l'URL de l'email qui suit l'origine", () => {
    const etape = { id: "e2", type: "ETAPE2" } as const;

    expect(evaluateurThreadUrl(etape, "j1")).toBe(
      `https://progres.flambeaux.org${cheminEvaluateurThread(etape, "j1")}`,
    );
  });

  it("cheminDossierAValider est la partie de l'URL de l'email qui suit l'origine", () => {
    expect(dossierAValiderUrl("c1", "e3")).toBe(
      `https://progres.flambeaux.org${cheminDossierAValider("c1", "e3")}`,
    );
  });
});
