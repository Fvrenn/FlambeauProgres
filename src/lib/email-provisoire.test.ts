import { describe, expect, it } from "vitest";

import {
  DOMAINE_EMAIL_PROVISOIRE,
  emailProvisoire,
  estEmailProvisoire,
  libelleEmail,
  LIBELLE_EMAIL_PROVISOIRE,
} from "./email-provisoire";

describe("emailProvisoire", () => {
  it("est propre à chaque compte de la plateforme et sur un domaine réservé, jamais joignable", () => {
    expect(emailProvisoire(20)).toBe("attente-20@email-provisoire.invalid");
    expect(emailProvisoire(20)).not.toBe(emailProvisoire(21));
    expect(emailProvisoire(20).endsWith(`@${DOMAINE_EMAIL_PROVISOIRE}`)).toBe(
      true,
    );
    expect(DOMAINE_EMAIL_PROVISOIRE.endsWith(".invalid")).toBe(true);
  });
});

describe("estEmailProvisoire", () => {
  it("reconnaît l'adresse provisoire, sans tenir compte de la casse", () => {
    expect(estEmailProvisoire(emailProvisoire(20))).toBe(true);
    expect(estEmailProvisoire(emailProvisoire(20).toUpperCase())).toBe(true);
  });

  it("ne prend jamais une vraie adresse pour une adresse provisoire", () => {
    expect(estEmailProvisoire("marie@neuf.fr")).toBe(false);
    expect(estEmailProvisoire("marie@email-provisoire.invalid.fr")).toBe(false);
  });
});

describe("libelleEmail", () => {
  it("ADR-0008 ligne 29 : montre « Adresse en attente de vérification » à la place de l'adresse provisoire", () => {
    expect(libelleEmail(emailProvisoire(20))).toBe(LIBELLE_EMAIL_PROVISOIRE);
    expect(LIBELLE_EMAIL_PROVISOIRE).toBe("Adresse en attente de vérification");
  });

  it("ADR-0008 ligne 29 : ne montre jamais l'adresse inventée", () => {
    expect(libelleEmail(emailProvisoire(20))).not.toContain("attente-20");
    expect(libelleEmail(emailProvisoire(20))).not.toContain(".invalid");
  });

  it("ADR-0008 ligne 29 : laisse une vraie adresse telle quelle", () => {
    expect(libelleEmail("marie@neuf.fr")).toBe("marie@neuf.fr");
  });
});
