import { describe, expect, it } from "vitest";

import { adresseSignalement, buildMailtoSignalement } from "./signalement-bug";

describe("adresseSignalement", () => {
  it("rend l'adresse sans les espaces autour", () => {
    expect(adresseSignalement("  aide@flambeaux.org \n")).toBe(
      "aide@flambeaux.org",
    );
  });

  it("rend une chaîne vide quand la variable n'est pas définie", () => {
    expect(adresseSignalement(undefined)).toBe("");
  });

  it("rend une chaîne vide quand la variable ne contient que des espaces", () => {
    expect(adresseSignalement("   ")).toBe("");
  });
});

describe("buildMailtoSignalement", () => {
  const lien = buildMailtoSignalement({
    adresse: "aide@flambeaux.org",
    compte: "Camille Dupont (camille@exemple.org)",
    navigateur: "Firefox",
    date: "02/12/2026 10:30:00",
  });
  const [debut, requete] = lien.split("?");
  const parametres = new URLSearchParams(requete);

  it("adresse le mail à l'adresse de signalement", () => {
    expect(debut).toBe("mailto:aide@flambeaux.org");
  });

  it("pose l'objet du signalement", () => {
    expect(parametres.get("subject")).toBe("[Bug Flambeaux Progrès] ");
  });

  it("encode les caractères qui casseraient le lien (&, #, +, accents) : le corps relu est celui qu'on a écrit", () => {
    const [, requeteEncodee] = buildMailtoSignalement({
      adresse: "aide@flambeaux.org",
      compte: "Zoé & Fils #1 (c+d@exemple.org)",
      navigateur: "Mozilla/5.0 (X11; Linux)",
      date: "02/12/2026 10:30:00",
    }).split("?");
    const corps = new URLSearchParams(requeteEncodee).get("body") ?? "";

    expect(corps).toContain("Compte : Zoé & Fils #1 (c+d@exemple.org)");
    expect(corps).toContain("Navigateur : Mozilla/5.0 (X11; Linux)");
    expect(requeteEncodee).not.toMatch(/[ #+]/);
  });

  it("joint le compte, le navigateur et la date au corps du mail", () => {
    const corps = parametres.get("body") ?? "";

    expect(corps).toContain("Compte : Camille Dupont (camille@exemple.org)");
    expect(corps).toContain("Navigateur : Firefox");
    expect(corps).toContain("Date : 02/12/2026 10:30:00");
  });
});
