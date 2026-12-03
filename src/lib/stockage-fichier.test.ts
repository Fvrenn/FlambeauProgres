import { describe, expect, it } from "vitest";

import { nettoyerDossier, nomFichierStocke } from "./stockage-fichier";

describe("nettoyerDossier", () => {
  it("garde un nom simple en minuscules", () => {
    expect(nettoyerDossier("Justifications")).toBe("justifications");
  });

  it("retire tout ce qui permettrait de remonter ou de changer de dossier", () => {
    expect(nettoyerDossier("../../etc")).toBe("etc");
    expect(nettoyerDossier("a/b\\c")).toBe("abc");
  });

  it("retombe sur le dossier par défaut quand il ne reste rien", () => {
    expect(nettoyerDossier("../..")).toBe("uploads");
    expect(nettoyerDossier("")).toBe("uploads");
  });
});

describe("nomFichierStocke", () => {
  it("garde l'extension et assainit le nom", () => {
    expect(nomFichierStocke("Ma Photo été.JPG", "1-2")).toBe(
      "ma-photo--t--1-2.jpg",
    );
  });

  it("ne garde que les caractères sûrs de l'extension", () => {
    expect(nomFichierStocke("rapport.p%df", "1-2")).toBe("rapport-1-2.pdf");
  });

  it("remplace chaque caractère inconnu du nom par un tiret", () => {
    expect(nomFichierStocke("???.png", "1-2")).toBe("----1-2.png");
  });

  it("nomme un fichier dont le nom est vide", () => {
    expect(nomFichierStocke("", "1-2")).toBe("fichier-1-2");
  });

  it("garde un fichier sans extension sans extension", () => {
    expect(nomFichierStocke("LISEZMOI", "1-2")).toBe("lisezmoi-1-2");
  });

  it("n'écrase pas un autre fichier du même nom : le suffixe est dans le nom", () => {
    expect(nomFichierStocke("preuve.pdf", "10-20")).not.toBe(
      nomFichierStocke("preuve.pdf", "10-21"),
    );
  });
});
