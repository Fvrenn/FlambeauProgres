import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ClientPage from "./ClientPage";

import { BUG_REPORT_EMAIL } from "@/config/navigation";

describe("page « Remonter un bug »", () => {
  it("affiche l'adresse de signalement et propose d'écrire le mail et de copier l'adresse", () => {
    const html = renderToStaticMarkup(
      createElement(ClientPage, { compte: "Camille Dupont" }),
    ).replaceAll("&#x27;", "'");

    expect(html).toContain(BUG_REPORT_EMAIL);
    expect(html).toContain("Écrire le mail");
    expect(html).toContain("Copier l'adresse mail");
  });
});
