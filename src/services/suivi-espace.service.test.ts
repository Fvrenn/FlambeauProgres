import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

vi.mock("@/services/suivi.service", () => ({
  SuiviService: {
    getEnAttente: vi.fn(),
    getARemettre: vi.fn(),
    getRemises: vi.fn(),
    getRemisesExistantes: vi.fn(),
  },
}));

import { SuiviService } from "@/services/suivi.service";
import { getSuivi } from "@/services/suivi-espace.service";

const suivi = vi.mocked(SuiviService, true);

const chef = {
  id: "c1",
  name: "Jean",
  email: "jean@x.fr",
  image: null,
  groupe: null,
};
const cuisine = {
  id: "e2",
  name: "Cuisine",
  niveau: 2,
  type: "ETAPE2" as const,
};
const formateur = {
  id: "e3",
  name: "Formateur",
  niveau: 3,
  type: "ETAPE3" as const,
};
const justification = (
  id: string,
  etape: typeof cuisine | typeof formateur,
) => ({
  id,
  soumiseAt: new Date("2026-11-01T10:00:00Z"),
  updatedAt: new Date("2026-11-03T10:00:00Z"),
  chef,
  etape,
  objectif: { code: "C1", description: "Cuisiner", type: "COMPETENCE" },
});
const enAttente = {
  etapes: [cuisine, formateur],
  aEvaluer: [justification("j1", cuisine), justification("j2", formateur)],
  enAttenteDuChef: [justification("j3", cuisine)],
  aValider: [{ chef, etape: formateur }],
};
const demande = {
  espace: "referent" as const,
  perimetre: "tout" as const,
  peutGerer: false,
};

beforeEach(() => {
  vi.resetAllMocks();
  suivi.getEnAttente.mockResolvedValue(enAttente as never);
  suivi.getARemettre.mockResolvedValue([{ id: "s1" }] as never);
  suivi.getRemises.mockResolvedValue([] as never);
  suivi.getRemisesExistantes.mockResolvedValue([{ id: "r1" }] as never);
});

describe("getSuivi", () => {
  it.each(["referent", "commission", "coordination"] as const)(
    "compte dans chaque onglet exactement les lignes qu'il affichera (espace %s)",
    async (espace) => {
      const { compteurs, lignes } = await getSuivi({ ...demande, espace });
      const nombreDeLignes = (type: string) =>
        lignes.filter((ligne) => ligne.type === type).length;

      expect(compteurs).toEqual({
        aEvaluer: nombreDeLignes("a-evaluer"),
        enAttenteDuChef: nombreDeLignes("attente-chef"),
        aValider: nombreDeLignes("a-valider"),
        aRemettre: 1,
      });
      expect(compteurs.aEvaluer).toBe(2);
    },
  );

  it("donne la synthèse par étape des mêmes lignes que le détail", async () => {
    const { synthese, lignes } = await getSuivi(demande);

    expect(synthese).toHaveLength(2);

    for (const ligneDeSynthese of synthese) {
      const delEtape = lignes.filter(
        ({ etape }) => etape.id === ligneDeSynthese.id,
      );

      expect(ligneDeSynthese.aEvaluer).toBe(
        delEtape.filter(({ type }) => type === "a-evaluer").length,
      );
      expect(ligneDeSynthese.enAttenteDuChef).toBe(
        delEtape.filter(({ type }) => type === "attente-chef").length,
      );
      expect(ligneDeSynthese.aValider).toBe(
        delEtape.filter(({ type }) => type === "a-valider").length,
      );
    }
  });

  it("construit les liens selon l'espace demandé : l'Étape 3 dans l'espace de l'encadrement, l'Étape 2 dans l'espace Référent", async () => {
    const commission = await getSuivi({ ...demande, espace: "commission" });

    expect(
      commission.lignes.map(({ etape, lien }) => [etape.id, lien]),
    ).toEqual([
      ["e2", "/referent/dashboard?etapeId=e2&justification=j1"],
      ["e3", "/commission/evaluations?justification=j2"],
      ["e2", "/referent/dashboard?etapeId=e2&justification=j3"],
      ["e3", "/commission/dossier?chefId=c1&etapeId=e3"],
    ]);
  });

  it("transmet le périmètre aux lectures du suivi", async () => {
    const perimetre = { etapeIds: ["e2"] };

    await getSuivi({ ...demande, perimetre });

    expect(suivi.getEnAttente).toHaveBeenCalledWith(perimetre);
    expect(suivi.getARemettre).toHaveBeenCalledWith(perimetre);
    expect(suivi.getRemises).toHaveBeenCalledWith(perimetre);
  });

  it("ne lit les remises existantes que pour qui peut les gérer", async () => {
    const lecture = await getSuivi(demande);
    const gestion = await getSuivi({ ...demande, peutGerer: true });

    expect(lecture.remisesExistantes).toEqual([]);
    expect(gestion.remisesExistantes).toEqual([{ id: "r1" }]);
    expect(suivi.getRemisesExistantes).toHaveBeenCalledTimes(1);
  });
});
