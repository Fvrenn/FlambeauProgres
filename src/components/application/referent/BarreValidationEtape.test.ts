import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/application/referent/ValidationFinaleButton", () => ({
  default: () => createElement("button", null, "Valider l'étape"),
}));

import { BarreValidationEtape } from "./BarreValidationEtape";

const REFUS = "Cette étape est déjà validée pour ce chef";
const INVITATION = "Validez l&#x27;étape pour notifier le chef.";

function rendre(peutValider: boolean) {
  return renderToStaticMarkup(
    createElement(BarreValidationEtape, {
      chefId: "chef-1",
      etapeId: "etape-1",
      peutValider,
      refusValidation: peutValider ? "" : REFUS,
      validerEtape: async () => ({ success: true }),
    }),
  );
}

describe("BarreValidationEtape", () => {
  it("quand le serveur autorise la validation : propose le bouton et invite à valider", () => {
    const html = rendre(true);

    expect(html).toContain("Valider l&#x27;étape");
    expect(html).toContain(INVITATION);
    expect(html).not.toContain(REFUS);
  });

  it("quand le serveur refuse : écrit le motif qu'il a calculé (sur grand écran et près du bouton sur téléphone), sans bouton", () => {
    const html = rendre(false);

    expect(html.split(REFUS)).toHaveLength(3);
    expect(html).not.toContain("<button");
    expect(html).not.toContain(INVITATION);
  });
});
