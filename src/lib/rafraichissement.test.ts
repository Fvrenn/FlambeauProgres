import { describe, expect, it } from "vitest";

import {
  adresseDeLEcran,
  type AdressesVisitees,
  NB_MAX_ADRESSES_GARDEES,
  visiter,
} from "./rafraichissement";

function naviguer(adresses: string[]) {
  let visites: AdressesVisitees = new Set();
  const rafraichissements: boolean[] = [];

  for (const adresse of adresses) {
    const suite = visiter(visites, adresse);

    visites = suite.visites;
    rafraichissements.push(suite.rafraichir);
  }

  return { visites, rafraichissements };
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

describe("visiter : revoir un écran déjà affiché le rafraîchit", () => {
  it("ne rafraîchit pas une première visite", () => {
    expect(naviguer(["/progression"]).rafraichissements).toEqual([false]);
  });

  it("rafraîchit le retour sur une adresse déjà visitée, pas l'arrivée sur une autre", () => {
    const { rafraichissements } = naviguer(["/", "/progression", "/"]);

    expect(rafraichissements).toEqual([false, false, true]);
  });

  it("rafraîchit le retour sur une étape du menu référent, que seul le paramètre distingue", () => {
    const { rafraichissements } = naviguer([
      "/referent/dashboard?etapeId=A",
      "/referent/dashboard?etapeId=B",
      "/referent/dashboard?etapeId=A",
    ]);

    expect(rafraichissements).toEqual([false, false, true]);
  });

  it("ne modifie pas l'ensemble reçu", () => {
    const visites: AdressesVisitees = new Set(["/"]);

    visiter(visites, "/progression");

    expect([...visites]).toEqual(["/"]);
  });

  it("ADR-0007 cas 22 : mille navigations entre trois écrans ne grossissent pas l'ensemble", () => {
    const adresses = Array.from(
      { length: 1000 },
      (_, i) => ["/", "/progression", "/profil"][i % 3],
    );

    expect(naviguer(adresses).visites.size).toBe(3);
  });

  it("ADR-0007 cas 22 : mille adresses distinctes restent sous la borne", () => {
    const adresses = Array.from(
      { length: 1000 },
      (_, i) => `/admin/etapes/${i}`,
    );

    expect(naviguer(adresses).visites.size).toBe(NB_MAX_ADRESSES_GARDEES);
  });

  it("oublie d'abord l'adresse visitée il y a le plus longtemps", () => {
    const adresses = Array.from(
      { length: NB_MAX_ADRESSES_GARDEES + 1 },
      (_, i) => `/etapes/${i}`,
    );
    const { visites } = naviguer(adresses);

    expect(visites.has("/etapes/0")).toBe(false);
    expect(visites.has("/etapes/1")).toBe(true);
  });
});
