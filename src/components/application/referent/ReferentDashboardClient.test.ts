import type { JustificationSuivieAvecDroits } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./ReferentValidationModal", () => ({
  default: ({
    isOpen,
    justification,
  }: {
    isOpen: boolean;
    justification: { id: string } | null;
  }) =>
    createElement("div", {
      "data-modale": isOpen ? justification?.id : "fermee",
    }),
}));
vi.mock("./ReferentTabs", () => ({
  default: ({ selectedKey }: { selectedKey: string }) =>
    createElement("div", { "data-onglet": selectedKey }),
}));
vi.mock("./panels/JustificationsPanel", () => ({
  default: ({ liste }: { liste: string }) =>
    createElement("div", { "data-liste": liste }),
}));
vi.mock("./DossiersAValiderList", () => ({ default: () => null }));

import ReferentDashboardClient from "./ReferentDashboardClient";

const viewer = { id: "u1", name: "Référent", image: null };

function justification(
  id: string,
  statut: "SOUMISE" | "DEMANDE_PRECISION",
): JustificationSuivieAvecDroits {
  return { id, statut } as unknown as JustificationSuivieAvecDroits;
}

function afficher(justificationCiblee: JustificationSuivieAvecDroits | null) {
  return renderToStaticMarkup(
    createElement(ReferentDashboardClient, {
      titre: "Dashboard Référent",
      description: "Description",
      justificationsAValider: [justification("j1", "SOUMISE")],
      justificationsEnAttente: [justification("j2", "DEMANDE_PRECISION")],
      dossiersAValider: [],
      justificationCiblee,
      viewer,
      espace: "referent",
    }),
  );
}

describe("ReferentDashboardClient - lien profond", () => {
  it("sans lien profond : la fenêtre est fermée et le premier onglet est affiché", () => {
    const html = afficher(null);

    expect(html).toContain('data-modale="fermee"');
    expect(html).toContain('data-onglet="a-valider"');
  });

  it("avec une justification à valider : la fenêtre s'ouvre sur elle, sans changer d'onglet", () => {
    const html = afficher(justification("j1", "SOUMISE"));

    expect(html).toContain('data-modale="j1"');
    expect(html).toContain('data-onglet="a-valider"');
  });

  it("avec une demande de précision : la fenêtre s'ouvre et l'onglet « en attente du chef » est choisi", () => {
    const html = afficher(justification("j2", "DEMANDE_PRECISION"));

    expect(html).toContain('data-modale="j2"');
    expect(html).toContain('data-onglet="attente-du-chef"');
  });
});
