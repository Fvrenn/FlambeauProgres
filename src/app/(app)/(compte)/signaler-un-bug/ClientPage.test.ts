import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ClientPage from "./ClientPage";

import { MESSAGE_SIGNALEMENT_NON_CONFIGURE } from "@/lib/signalement-bug";

function afficher(adresse: string): string {
  return renderToStaticMarkup(
    createElement(ClientPage, { adresse, compte: "Camille Dupont" }),
  );
}

function sansApostropheEchappee(html: string): string {
  return html.replaceAll("&#x27;", "'");
}

describe("page « Remonter un bug »", () => {
  it("avec une adresse : l'affiche et propose d'écrire le mail et de copier l'adresse", () => {
    const html = sansApostropheEchappee(afficher("aide@flambeaux.org"));

    expect(html).toContain("aide@flambeaux.org");
    expect(html).toContain("Écrire le mail");
    expect(html).toContain("Copier l'adresse mail");
  });

  it("sans adresse : dit que l'adresse n'est pas configurée et ne propose aucun bouton d'envoi", () => {
    const html = sansApostropheEchappee(afficher(""));

    expect(html).toContain(MESSAGE_SIGNALEMENT_NON_CONFIGURE);
    expect(html).not.toContain("Écrire le mail");
    expect(html).not.toContain("Copier l'adresse mail");
  });
});
