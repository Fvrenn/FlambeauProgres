import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CLASSES_MASQUE_SUR_MOBILE, PageEntete } from "./page-entete";

function rendre(props: Parameters<typeof PageEntete>[0]) {
  return renderToStaticMarkup(createElement(PageEntete, props));
}

describe("PageEntete", () => {
  it("rend le titre dans un seul <h1>, jamais dans un <h4>", () => {
    const html = rendre({ titre: "Progression" });

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Progression</h1>");
    expect(html).not.toContain("<h4");
  });

  it("n'écrit la description et l'action que si on les donne", () => {
    expect(rendre({ titre: "Formation" })).not.toContain("<p");

    const html = rendre({
      titre: "Formation",
      description: "Les ressources",
      action: createElement("button", null, "Nouvelle"),
    });

    expect(html).toContain("Les ressources");
    expect(html).toContain("<button>Nouvelle</button>");
  });

  it("applique la classe de la page à l'en-tête", () => {
    const html = rendre({ titre: "Formation", className: "flex-shrink-0" });

    expect(html).toContain("flex-shrink-0");
  });
});

describe("CLASSES_MASQUE_SUR_MOBILE", () => {
  it("masque l'écran sans masquer le titre aux lecteurs d'écran, puis le montre dès md", () => {
    expect(CLASSES_MASQUE_SUR_MOBILE.split(" ")).toEqual([
      "sr-only",
      "md:not-sr-only",
    ]);
  });
});
