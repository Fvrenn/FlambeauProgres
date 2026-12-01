import { describe, it, expect, vi, beforeEach } from "vitest";

import { CAS_DROITS_ADR_0001 } from "../../test/cas-droits-etape";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    etape: { findUnique: vi.fn(), findMany: vi.fn() },
    justification: { findUnique: vi.fn() },
    etapeReferent: { findFirst: vi.fn(), findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  droitsSurEtape,
  droitsSurEtapeDeType,
  etapesSuivies,
  peutOuvrirJustification,
} from "@/services/acces.service";

const db = vi.mocked(prisma, true);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("droitsSurEtape (ADR-0001)", () => {
  it.each(CAS_DROITS_ADR_0001)(
    "%s",
    async (
      _libelle,
      { role, type, estAssigne, peutOuvrir, peutEvaluer, peutValider },
    ) => {
      db.etape.findUnique.mockResolvedValue({ type } as never);
      db.etapeReferent.findFirst.mockResolvedValue(
        (estAssigne ? { id: "a1" } : null) as never,
      );

      expect(await droitsSurEtape({ id: "u1", role }, "e1")).toEqual({
        type,
        peutOuvrir,
        peutEvaluer,
        peutValider,
      });
    },
  );

  it("refuse une étape inexistante, sans erreur serveur", async () => {
    db.etape.findUnique.mockResolvedValue(null as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      await droitsSurEtape({ id: "u1", role: "ADMIN" }, "absente"),
    ).toEqual({
      type: null,
      peutOuvrir: false,
      peutEvaluer: false,
      peutValider: false,
    });
  });

  it("cherche l'assignation de l'acteur sur cette étape", async () => {
    db.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    await droitsSurEtape({ id: "ref1", role: "REFERENT" }, "e1");

    expect(db.etapeReferent.findFirst).toHaveBeenCalledWith({
      where: { referentId: "ref1", etapeId: "e1" },
      select: { id: true },
    });
  });
});

describe("droitsSurEtapeDeType", () => {
  it("donne les droits quand l'étape est du type attendu", async () => {
    db.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      (await droitsSurEtapeDeType({ id: "a1", role: "ADMIN" }, "e1", "ETAPE2"))
        .peutOuvrir,
    ).toBe(true);
  });

  it("ne donne aucun droit sur une étape d'un autre type, même à un admin", async () => {
    db.etape.findUnique.mockResolvedValue({ type: "ETAPE3" } as never);
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      await droitsSurEtapeDeType({ id: "a1", role: "ADMIN" }, "e1", "ETAPE2"),
    ).toEqual({
      type: "ETAPE3",
      peutOuvrir: false,
      peutEvaluer: false,
      peutValider: false,
    });
  });
});

describe("peutOuvrirJustification", () => {
  function justificationDe(chefId: string, type: "ETAPE2" | "ETAPE3") {
    db.justification.findUnique.mockResolvedValue({
      chefId,
      etapeId: "e1",
    } as never);
    db.etape.findUnique.mockResolvedValue({ type } as never);
  }

  it("ADR-0001 ligne 26 : refuse une justification inexistante", async () => {
    db.justification.findUnique.mockResolvedValue(null as never);

    expect(
      await peutOuvrirJustification({ id: "u1", role: "CHEF" }, "j1"),
    ).toBe(false);
  });

  it.each([
    "CHEF",
    "REFERENT",
    "COMMISSION_FORMATION",
    "COORDINATEUR_NATIONAL",
    "ADMIN",
  ] as const)(
    "ADR-0001 ligne 24 : laisse le propriétaire, de rôle %s, lire ses propres justifications",
    async (role) => {
      justificationDe("u1", "ETAPE2");
      db.etapeReferent.findFirst.mockResolvedValue(null as never);

      expect(await peutOuvrirJustification({ id: "u1", role }, "j1")).toBe(
        true,
      );
    },
  );

  it("ADR-0001 ligne 25 : refuse un chef qui n'est pas le propriétaire", async () => {
    justificationDe("autre", "ETAPE2");
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      await peutOuvrirJustification({ id: "u1", role: "CHEF" }, "j1"),
    ).toBe(false);
  });

  it("ADR-0001 ligne 27 : ouvre une Étape 2 au référent assigné, pas au référent non assigné", async () => {
    justificationDe("autre", "ETAPE2");
    db.etapeReferent.findFirst.mockResolvedValueOnce({ id: "a1" } as never);

    expect(
      await peutOuvrirJustification({ id: "ref1", role: "REFERENT" }, "j1"),
    ).toBe(true);

    db.etapeReferent.findFirst.mockResolvedValueOnce(null as never);

    expect(
      await peutOuvrirJustification({ id: "ref1", role: "REFERENT" }, "j1"),
    ).toBe(false);
  });

  it("ADR-0001 ligne 28 : ouvre une Étape 2 à un admin, sans assignation", async () => {
    justificationDe("autre", "ETAPE2");
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      await peutOuvrirJustification({ id: "admin1", role: "ADMIN" }, "j1"),
    ).toBe(true);
  });

  it("ADR-0001 ligne 40 : ouvre une Étape 2 à la Commission et au Coordinateur, sans assignation (remplace la ligne 29)", async () => {
    justificationDe("autre", "ETAPE2");
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      await peutOuvrirJustification(
        { id: "cf1", role: "COMMISSION_FORMATION" },
        "j1",
      ),
    ).toBe(true);
    expect(
      await peutOuvrirJustification(
        { id: "cn1", role: "COORDINATEUR_NATIONAL" },
        "j1",
      ),
    ).toBe(true);
  });

  it("ADR-0001 ligne 30 : ouvre une Étape 3 à la Commission, au Coordinateur et à l'admin, sans assignation", async () => {
    justificationDe("autre", "ETAPE3");
    db.etapeReferent.findFirst.mockResolvedValue(null as never);

    expect(
      await peutOuvrirJustification(
        { id: "cf1", role: "COMMISSION_FORMATION" },
        "j1",
      ),
    ).toBe(true);
    expect(
      await peutOuvrirJustification(
        { id: "cn1", role: "COORDINATEUR_NATIONAL" },
        "j1",
      ),
    ).toBe(true);
    expect(
      await peutOuvrirJustification({ id: "admin1", role: "ADMIN" }, "j1"),
    ).toBe(true);
  });

  it("ADR-0001 ligne 31 : refuse une Étape 3 à un référent, même assigné", async () => {
    justificationDe("autre", "ETAPE3");
    db.etapeReferent.findFirst.mockResolvedValue({ id: "a1" } as never);

    expect(
      await peutOuvrirJustification({ id: "ref1", role: "REFERENT" }, "j1"),
    ).toBe(false);
  });
});

describe("etapesSuivies (ADR-0001, lignes 21 à 23)", () => {
  const etape2 = { id: "e1", name: "Pionnier", image_src: null };
  const autreEtape2 = { id: "e2", name: "Cuisinier", image_src: null };
  const SELECT_ETAPE = { id: true, name: true, image_src: true };

  it("ADR-0001 ligne 21 : donne à l'admin toutes les Étapes 2, sans lire d'assignation", async () => {
    db.etape.findMany.mockResolvedValue([etape2, autreEtape2] as never);

    const suivies = await etapesSuivies({ id: "admin1", role: "ADMIN" });

    expect(suivies).toEqual([etape2, autreEtape2]);
    expect(db.etape.findMany).toHaveBeenCalledWith({
      where: { type: "ETAPE2" },
      select: SELECT_ETAPE,
      orderBy: { ordre: "asc" },
    });
    expect(db.etapeReferent.findMany).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 22 : donne au référent les seules étapes qui lui sont assignées", async () => {
    db.etapeReferent.findMany.mockResolvedValue([{ etape: etape2 }] as never);

    const suivies = await etapesSuivies({ id: "ref1", role: "REFERENT" });

    expect(suivies).toEqual([etape2]);
    expect(db.etape.findMany).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 22 : ne retient, parmi ses assignations, que des Étapes 2 dans l'ordre du parcours", async () => {
    db.etapeReferent.findMany.mockResolvedValue([] as never);

    await etapesSuivies({ id: "ref1", role: "REFERENT" });

    expect(db.etapeReferent.findMany).toHaveBeenCalledWith({
      where: { referentId: "ref1", etape: { type: "ETAPE2" } },
      select: { etape: { select: SELECT_ETAPE } },
      orderBy: { etape: { ordre: "asc" } },
    });
  });

  it("ADR-0001 ligne 35 : n'envoie que l'identité de chaque étape (id, nom, image), pour l'admin comme pour le référent", async () => {
    db.etape.findMany.mockResolvedValue([] as never);
    db.etapeReferent.findMany.mockResolvedValue([] as never);

    await etapesSuivies({ id: "admin1", role: "ADMIN" });
    await etapesSuivies({ id: "ref1", role: "REFERENT" });

    expect(db.etape.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ select: SELECT_ETAPE }),
    );
    expect(db.etapeReferent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ select: { etape: { select: SELECT_ETAPE } } }),
    );
  });

  it("ADR-0001 ligne 23 : ne donne rien à la commission sans assignation", async () => {
    db.etapeReferent.findMany.mockResolvedValue([] as never);

    expect(
      await etapesSuivies({ id: "cf1", role: "COMMISSION_FORMATION" }),
    ).toEqual([]);
    expect(db.etape.findMany).not.toHaveBeenCalled();
  });
});
