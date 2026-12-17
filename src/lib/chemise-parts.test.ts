import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  MODELE_CHEMISE,
  ecussonsAllumes,
  estNoeudEcusson,
  niveauChemise,
  visibiliteChemise,
  toSceneNodeName,
} from "@/lib/chemise-parts";

const allumeFeu = { number: "0", type: "JALON", isValidated: true };
const decouvrir = { number: "1", type: "JALON", isValidated: true };
const specialite = { number: "2c", type: "ETAPE2", isValidated: true };
const profil = { number: "3c", type: "ETAPE3", isValidated: true };

describe("niveauChemise", () => {
  it("ignore Allume-feu, un parcours vide et les étapes non validées", () => {
    expect(niveauChemise([])).toBe(0);
    expect(
      niveauChemise([allumeFeu, { ...decouvrir, isValidated: false }]),
    ).toBe(0);
    expect(
      niveauChemise([decouvrir, { ...specialite, isValidated: false }]),
    ).toBe(1);
  });

  it("exige Découvrir même si une spécialité ou un profil est validé", () => {
    expect(niveauChemise([specialite, profil])).toBe(0);
  });

  it("distingue la première spécialité du livret Servir et du profil", () => {
    const servir = { ...allumeFeu, number: "3" };

    expect(niveauChemise([decouvrir, servir])).toBe(1);
    expect(
      niveauChemise([
        decouvrir,
        specialite,
        servir,
        { ...profil, isValidated: false },
      ]),
    ).toBe(2);
    expect(niveauChemise([decouvrir, specialite, profil])).toBe(3);
  });

  it("un profil validé donne aussi le deuxième passant", () => {
    expect(niveauChemise([decouvrir, profil])).toBe(3);
  });
});

describe("visibiliteChemise", () => {
  it.each([0, 1, 2, 3] as const)(
    "affiche les passants acquis au niveau %i",
    (niveau) => {
      const visibles = visibiliteChemise("PF", niveau);

      expect(visibles.size).toBe(8);
      expect(visibles.get("Epaulette_branche_PF_droite")).toBe(true);
      expect(visibles.get("Epaulette_branche_F_droite")).toBe(false);
      expect(visibles.get("Etape_1")).toBe(niveau >= 1);
      expect(visibles.get("Etape_2")).toBe(niveau >= 2);
      expect(visibles.get("Etape_3")).toBe(niveau >= 3);
      expect(visibles.get("Etape_1001")).toBe(false);
    },
  );

  it("laisse à l’animation le contrôle du seul passant célébré", () => {
    const visibles = visibiliteChemise(null, 1, 2);

    expect(visibles.get("Etape_1")).toBe(true);
    expect(visibles.has("Etape_2")).toBe(false);
    expect(visibles.get("Etape_3")).toBe(false);
  });

  it("renouvelle la clé de cache du chargeur 3D quand le modèle change", () => {
    const glb = readFileSync("public/chemise/chemise.glb");
    const version = createHash("sha256").update(glb).digest("hex").slice(0, 12);

    expect(MODELE_CHEMISE).toBe(`/chemise/chemise.glb?v=${version}`);
  });

  it("retrouve les pièces dans le modèle livré, y compris le doublon Blender", () => {
    const glb = readFileSync("public/chemise/chemise.glb");
    const { nodes } = JSON.parse(
      glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)),
    ) as { nodes: { name?: string }[] };
    const noms = nodes.map(({ name }) => toSceneNodeName(name ?? ""));

    for (const nom of visibiliteChemise(null, 0).keys())
      expect(noms).toContain(nom);
    expect(noms.filter(estNoeudEcusson)).toEqual(
      expect.arrayContaining(["badge_2C", "badge_3C"]),
    );
  });
});

describe("ecussonsAllumes", () => {
  it("garde les écussons obtenus allumés en sélectionnant un autre, sans tenir compte de la casse", () => {
    expect(ecussonsAllumes([decouvrir, specialite, profil], "2B")).toEqual(
      new Set(["badge_2c", "badge_3c", "badge_2b"]),
    );
  });
  it("ignore les jalons et les étapes non validées hors sélection", () => {
    expect(
      ecussonsAllumes([decouvrir, { ...profil, isValidated: false }]),
    ).toEqual(new Set());
  });
});
