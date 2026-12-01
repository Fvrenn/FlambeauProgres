import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";

import { AlerteEtapesSansDestinataire } from "./AlerteEtapesSansDestinataire";

const etapesSansDestinataire = [
  { id: "e2", name: "Cuisine", type: "ETAPE2" as const },
  { id: "e3", name: "Leader", type: "ETAPE3" as const },
];

function afficher(props: {
  etapes: typeof etapesSansDestinataire;
  peutGererAssignations: boolean;
}) {
  return renderToStaticMarkup(
    createElement(AlerteEtapesSansDestinataire, props),
  );
}

describe("AlerteEtapesSansDestinataire", () => {
  it("ADR-0004 cas 5 : n'affiche rien quand toutes les étapes ont un destinataire", () => {
    expect(afficher({ etapes: [], peutGererAssignations: true })).toBe("");
  });

  it("ADR-0004 cas 4 : liste chaque étape sans destinataire avec sa cause", () => {
    const html = afficher({
      etapes: etapesSansDestinataire,
      peutGererAssignations: true,
    });

    expect(html).toContain("Cuisine");
    expect(html).toContain("aucun référent assigné");
    expect(html).toContain("Leader");
    expect(html).toContain("aucun membre de la Commission Formation");
  });

  it("ADR-0004 : mène vers /admin/assignations pour qui peut les gérer", () => {
    const html = afficher({
      etapes: etapesSansDestinataire,
      peutGererAssignations: true,
    });

    expect(html).toContain('href="/admin/assignations"');
  });

  it("n'offre pas le lien à qui ne peut pas ouvrir la page (le Coordinateur National lit le tableau de bord)", () => {
    const html = afficher({
      etapes: etapesSansDestinataire,
      peutGererAssignations: false,
    });

    expect(html).toContain("Cuisine");
    expect(html).not.toContain("/admin/assignations");
  });
});
