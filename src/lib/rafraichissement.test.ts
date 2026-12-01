import { describe, expect, it } from "vitest";

import { adresseDeLEcran, doitRafraichir } from "./rafraichissement";

function naviguer(adresses: string[]) {
  let precedente: string | null = null;

  return adresses.map((adresse) => {
    const rafraichir = doitRafraichir(precedente, adresse);

    precedente = adresse;

    return rafraichir;
  });
}

describe("adresseDeLEcran : l'identité d'un écran est son adresse complète", () => {
  it("garde le chemin seul quand il n'y a pas de paramètre", () => {
    expect(adresseDeLEcran("/progression", "")).toBe("/progression");
  });

  it("ajoute les paramètres au chemin", () => {
    expect(adresseDeLEcran("/referent/dashboard", "etapeId=A")).toBe(
      "/referent/dashboard?etapeId=A",
    );
  });
});

describe("doitRafraichir : chaque navigation rafraîchit, pas la première charge", () => {
  it("ne rafraîchit pas la première charge, que le serveur vient de rendre", () => {
    expect(naviguer(["/progression"])).toEqual([false]);
  });

  it("ADR-0007 décision 4 : l'arrivée sur une adresse jamais ouverte rafraîchit, sinon le compteur de la barre latérale reste périmé", () => {
    expect(naviguer(["/commission/suivi", "/commission/evaluations"])).toEqual([
      false,
      true,
    ]);
  });

  it("rafraîchit aussi le retour sur une adresse déjà visitée", () => {
    expect(naviguer(["/", "/progression", "/"])).toEqual([false, true, true]);
  });

  it("rafraîchit un changement de paramètre seul, comme dans le menu des étapes du référent", () => {
    expect(
      naviguer([
        "/referent/dashboard?etapeId=A",
        "/referent/dashboard?etapeId=B",
        "/referent/dashboard?etapeId=A",
      ]),
    ).toEqual([false, true, true]);
  });

  it("ne rafraîchit pas une adresse inchangée (second passage d'un effet en développement)", () => {
    expect(naviguer(["/profil", "/profil"])).toEqual([false, false]);
  });

  it("ADR-0007 cas 22 : mille navigations rafraîchissent chacune, sans rien garder", () => {
    const adresses = Array.from(
      { length: 1000 },
      (_, i) => ["/", "/progression", "/profil"][i % 3],
    );
    const rafraichissements = naviguer(adresses);

    expect(rafraichissements[0]).toBe(false);
    expect(rafraichissements.slice(1).every(Boolean)).toBe(true);
  });
});
