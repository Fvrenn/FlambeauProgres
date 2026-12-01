import type { ContexteParcours, MotifRefus } from "@/lib/parcours";

import { describe, it, expect } from "vitest";

import {
  niveauMaxDebloque,
  etapeEstDebloquee,
  jalonsImplicites,
  auMoinsUneSpecialiteValidee,
  construireContexteParcours,
  accessibilite,
  MESSAGES_REFUS_ACCES,
  jalonProfilsEstValide,
  estJalonBloquant,
  estEtapeAObtenir,
  estProfilExpert,
  NIVEAU_PROFILS,
} from "@/lib/parcours";

const jalons = [
  { id: "af", niveau: 0 },
  { id: "e1", niveau: 1 },
];

describe("niveauMaxDebloque", () => {
  it("ne débloque que le niveau 0 pour un chef sans validation", () => {
    expect(niveauMaxDebloque(jalons, new Set())).toBe(0);
  });

  it("débloque jusqu'au niveau 1 quand l'Allume-feu est validé", () => {
    expect(niveauMaxDebloque(jalons, new Set(["af"]))).toBe(1);
  });

  it("débloque tous les niveaux quand tous les jalons sont validés", () => {
    expect(niveauMaxDebloque(jalons, new Set(["af", "e1"]))).toBe(
      Number.POSITIVE_INFINITY,
    );
  });

  it("reste borné par le jalon non validé le plus bas", () => {
    expect(niveauMaxDebloque(jalons, new Set(["e1"]))).toBe(0);
  });

  it("ignore les validations qui ne correspondent à aucun jalon", () => {
    expect(niveauMaxDebloque(jalons, new Set(["etape-x"]))).toBe(0);
  });

  it("débloque tout en l'absence de jalon", () => {
    expect(niveauMaxDebloque([], new Set())).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("etapeEstDebloquee", () => {
  it("débloque une étape sous le plafond", () => {
    expect(etapeEstDebloquee(0, 1)).toBe(true);
  });

  it("débloque une étape pile au plafond", () => {
    expect(etapeEstDebloquee(1, 1)).toBe(true);
  });

  it("verrouille une étape au-dessus du plafond", () => {
    expect(etapeEstDebloquee(2, 1)).toBe(false);
  });

  it("débloque tout quand le plafond est infini", () => {
    expect(etapeEstDebloquee(3, Number.POSITIVE_INFINITY)).toBe(true);
  });
});

describe("jalonsImplicites", () => {
  it("deduit Allume-feu quand la plateforme declare l'Etape 1", () => {
    expect(jalonsImplicites([{ id: "e1", niveau: 1 }], jalons)).toEqual(["af"]);
  });

  it("deduit les deux jalons quand une etape 2 est declaree", () => {
    expect(jalonsImplicites([{ id: "2h", niveau: 2 }], jalons)).toEqual([
      "af",
      "e1",
    ]);
  });

  it("ne deduit rien quand seul le niveau 0 est declare", () => {
    expect(jalonsImplicites([{ id: "af", niveau: 0 }], jalons)).toEqual([]);
  });

  it("ne redeclare pas un jalon deja present", () => {
    expect(
      jalonsImplicites(
        [
          { id: "af", niveau: 0 },
          { id: "e1", niveau: 1 },
        ],
        jalons,
      ),
    ).toEqual([]);
  });

  it("ne deduit rien sans etape declaree", () => {
    expect(jalonsImplicites([], jalons)).toEqual([]);
  });
});

const catalogue = [
  { id: "af", niveau: 0, type: "JALON" },
  { id: "e1", niveau: 1, type: "JALON" },
  { id: "2h", niveau: 2, type: "ETAPE2" },
  { id: "3c", niveau: 3, type: "ETAPE3" },
];

const profil = { id: "3c", niveau: 3, type: "ETAPE3" };

describe("auMoinsUneSpecialiteValidee", () => {
  it("detecte une specialite de niveau 2 validee", () => {
    expect(auMoinsUneSpecialiteValidee(catalogue, new Set(["2h"]))).toBe(true);
  });

  it("ignore les jalons et les profils", () => {
    expect(
      auMoinsUneSpecialiteValidee(catalogue, new Set(["af", "e1", "3c"])),
    ).toBe(false);
  });
});

describe("jalonProfilsEstValide", () => {
  const avecJalon = [
    { id: "3", niveau: 3, type: "JALON" },
    { id: "3c", niveau: 3, type: "ETAPE3" },
  ];

  it("est vrai quand aucun jalon de niveau 3 n'existe", () => {
    expect(jalonProfilsEstValide(catalogue, new Set())).toBe(true);
  });

  it("est faux tant que le livret Servir n'est pas validé", () => {
    expect(jalonProfilsEstValide(avecJalon, new Set())).toBe(false);
  });

  it("est vrai une fois le livret Servir validé", () => {
    expect(jalonProfilsEstValide(avecJalon, new Set(["3"]))).toBe(true);
  });
});

const ACCESSIBLE = { accessible: true };

function refuse(motif: MotifRefus) {
  return { accessible: false, motif };
}

describe("accessibilite", () => {
  const contexte = (surcharge: Partial<ContexteParcours> = {}) => ({
    niveauMax: Number.POSITIVE_INFINITY,
    specialiteValidee: true,
    jalonProfilsValide: true,
    etapesValidees: new Set<string>(),
    ...surcharge,
  });

  it("verrouille un profil sans specialite validee", () => {
    expect(
      accessibilite(profil, contexte({ specialiteValidee: false })),
    ).toEqual(refuse("specialite-manquante"));
  });

  it("ouvre un profil des qu'une specialite est validee", () => {
    expect(accessibilite(profil, contexte())).toEqual(ACCESSIBLE);
  });

  it("n'ouvre pas un profil si le niveau reste bloque par un jalon", () => {
    expect(accessibilite(profil, contexte({ niveauMax: 1 }))).toEqual(
      refuse("niveau-bloque"),
    );
  });

  it("laisse toujours visible un profil deja valide", () => {
    expect(
      accessibilite(
        profil,
        contexte({
          niveauMax: 0,
          specialiteValidee: false,
          etapesValidees: new Set(["3c"]),
        }),
      ),
    ).toEqual(ACCESSIBLE);
  });

  it("n'impose pas de specialite aux etapes de niveau inferieur", () => {
    expect(
      accessibilite(
        { id: "2h", niveau: 2, type: "ETAPE2" },
        contexte({ specialiteValidee: false }),
      ),
    ).toEqual(ACCESSIBLE);
  });

  it("verrouille un profil tant que le livret Servir n'est pas lu", () => {
    expect(
      accessibilite(profil, contexte({ jalonProfilsValide: false })),
    ).toEqual(refuse("livret-servir-non-lu"));
  });

  it("laisse le jalon Servir accessible avant sa propre validation", () => {
    expect(
      accessibilite(
        { id: "3", niveau: 3, type: "JALON" },
        contexte({ jalonProfilsValide: false }),
      ),
    ).toEqual(ACCESSIBLE);
  });

  it("verrouille le jalon Servir sans specialite validee", () => {
    expect(
      accessibilite(
        { id: "3", niveau: 3, type: "JALON" },
        contexte({ specialiteValidee: false, jalonProfilsValide: false }),
      ),
    ).toEqual(refuse("specialite-manquante"));
  });

  describe("priorité des motifs quand plusieurs conditions échouent", () => {
    const toutEchoue = contexte({
      niveauMax: 1,
      specialiteValidee: false,
      jalonProfilsValide: false,
    });

    it("le niveau d'abord", () => {
      expect(accessibilite(profil, toutEchoue)).toEqual(
        refuse("niveau-bloque"),
      );
    });

    it("puis la specialite", () => {
      expect(
        accessibilite(profil, { ...toutEchoue, niveauMax: Infinity }),
      ).toEqual(refuse("specialite-manquante"));
    });

    it("puis le livret Servir", () => {
      expect(
        accessibilite(profil, {
          ...toutEchoue,
          niveauMax: Infinity,
          specialiteValidee: true,
        }),
      ).toEqual(refuse("livret-servir-non-lu"));
    });
  });
});

describe("accessibilite — profil Expert", () => {
  const expertCuisine = {
    id: "3a-2h",
    niveau: 3,
    type: "ETAPE3",
    specialiteId: "2h",
  };
  const contexte = (surcharge: Partial<ContexteParcours> = {}) => ({
    niveauMax: Number.POSITIVE_INFINITY,
    specialiteValidee: true,
    jalonProfilsValide: true,
    etapesValidees: new Set<string>(["2h"]),
    ...surcharge,
  });

  it("ouvre l'Expert d'une specialite validee", () => {
    expect(accessibilite(expertCuisine, contexte())).toEqual(ACCESSIBLE);
  });

  it("verrouille l'Expert quand seule une autre specialite est validee, et dit que c'est la sienne qui manque", () => {
    expect(
      accessibilite(
        expertCuisine,
        contexte({ etapesValidees: new Set(["2f"]) }),
      ),
    ).toEqual(refuse("specialite-de-l-expert-manquante"));
  });

  it("verrouille l'Expert tant que le livret Servir n'est pas lu", () => {
    expect(
      accessibilite(expertCuisine, contexte({ jalonProfilsValide: false })),
    ).toEqual(refuse("livret-servir-non-lu"));
  });

  it("annonce la specialite de l'Expert avant le livret Servir", () => {
    expect(
      accessibilite(
        expertCuisine,
        contexte({ etapesValidees: new Set(), jalonProfilsValide: false }),
      ),
    ).toEqual(refuse("specialite-de-l-expert-manquante"));
  });

  it("ouvre chaque Expert independamment des autres", () => {
    const expertNature = { ...expertCuisine, id: "3a-2l", specialiteId: "2l" };
    const validees = contexte({ etapesValidees: new Set(["2h", "2l"]) });

    expect(accessibilite(expertCuisine, validees)).toEqual(ACCESSIBLE);
    expect(accessibilite(expertNature, validees)).toEqual(ACCESSIBLE);
  });

  it("laisse visible un Expert deja valide", () => {
    expect(
      accessibilite(
        expertCuisine,
        contexte({ etapesValidees: new Set(["3a-2h"]) }),
      ),
    ).toEqual(ACCESSIBLE);
  });
});

describe("MESSAGES_REFUS_ACCES", () => {
  it("donne un texte distinct à chaque motif de refus", () => {
    const textes = Object.values(MESSAGES_REFUS_ACCES);

    expect(new Set(textes).size).toBe(textes.length);
    expect(textes.every((texte) => texte.length > 0)).toBe(true);
  });
});

describe("construireContexteParcours", () => {
  const parcours = [
    { id: "af", niveau: 0, type: "JALON" },
    { id: "e1", niveau: 1, type: "JALON" },
    { id: "b2", niveau: 2, type: "ETAPE2" },
    { id: "servir", niveau: 3, type: "JALON" },
  ];

  it("s'arrête au premier jalon non validé", () => {
    const contexte = construireContexteParcours(parcours, new Set(["af"]));

    expect(contexte.niveauMax).toBe(1);
    expect(contexte.specialiteValidee).toBe(false);
    expect(contexte.jalonProfilsValide).toBe(false);
  });

  it("repère la spécialité et le jalon Servir validés", () => {
    const contexte = construireContexteParcours(
      parcours,
      new Set(["af", "e1", "b2", "servir"]),
    );

    expect(contexte.niveauMax).toBe(Number.POSITIVE_INFINITY);
    expect(contexte.specialiteValidee).toBe(true);
    expect(contexte.jalonProfilsValide).toBe(true);
  });
});

describe("estJalonBloquant", () => {
  const jalon = (niveau: number, isValidated = false, verrouille = false) => ({
    type: "JALON",
    niveau,
    isValidated,
    verrouille,
  });

  it("bloque sur Allume-feu ou Découvrir non validé et débloqué", () => {
    expect(estJalonBloquant(jalon(0))).toBe(true);
    expect(estJalonBloquant(jalon(1))).toBe(true);
  });

  it("ne bloque pas sur Servir, même accessible et non validé", () => {
    expect(estJalonBloquant(jalon(NIVEAU_PROFILS))).toBe(false);
  });

  it("ne bloque pas sur un jalon validé, verrouillé ou une étape 2", () => {
    expect(estJalonBloquant(jalon(1, true))).toBe(false);
    expect(estJalonBloquant(jalon(1, false, true))).toBe(false);
    expect(estJalonBloquant({ ...jalon(1), type: "ETAPE2" })).toBe(false);
  });
});

describe("estProfilExpert", () => {
  it("reconnait une etape reliee a une specialite", () => {
    expect(estProfilExpert({ specialiteId: "2h" })).toBe(true);
  });

  it("ne confond pas les autres etapes avec un Expert", () => {
    expect(estProfilExpert({ specialiteId: null })).toBe(false);
    expect(estProfilExpert({})).toBe(false);
  });
});

describe("estEtapeAObtenir", () => {
  it("regroupe les étapes 2 et 3, qu'on obtient en validant des objectifs", () => {
    expect(estEtapeAObtenir({ type: "ETAPE2" })).toBe(true);
    expect(estEtapeAObtenir({ type: "ETAPE3" })).toBe(true);
  });

  it("exclut les jalons, qu'on franchit", () => {
    expect(estEtapeAObtenir({ type: "JALON" })).toBe(false);
  });
});
