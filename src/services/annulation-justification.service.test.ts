import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", async () =>
  (await import("../../test/fil-discussion")).baseDeTest(),
);

vi.mock("@/services/dossier.service", () => ({
  estValideePourChef: vi.fn(),
}));

vi.mock("@/services/prevenir.service", () => ({
  supprimerPourEvaluateurs: vi.fn(),
}));

import { simulerFil } from "../../test/fil-discussion";

import {
  MESSAGE_JUSTIFICATION_INTROUVABLE,
  MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
  LIBELLE_TYPE_OBJECTIF,
} from "@/lib/justification";
import { prisma } from "@/lib/prisma";
import { annulerSoumission } from "@/services/annulation-justification.service";
import { estValideePourChef } from "@/services/dossier.service";
import { supprimerPourEvaluateurs } from "@/services/prevenir.service";

const { db, preparerFil } = simulerFil(prisma);
const lireValidee = vi.mocked(estValideePourChef);
const supprimer = vi.mocked(supprimerPourEvaluateurs);

beforeEach(() => {
  vi.resetAllMocks();
  preparerFil();
  lireValidee.mockResolvedValue(false);
});

describe("annulerSoumission", () => {
  const justification = (statut: string, type = "REALISATION") => ({
    id: "j1",
    chefId: "c1",
    etapeId: "e1",
    statut,
    objectif: { type },
  });

  it("repasse une compétence auto-validée en brouillon sans message", async () => {
    db.justification.findUnique.mockResolvedValue(
      justification("AUTO_VALIDEE", "COMPETENCE") as never,
    );

    const result = await annulerSoumission({
      chefId: "c1",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(db.justification.updateMany).toHaveBeenCalledWith({
      where: { id: "j1", statut: "AUTO_VALIDEE" },
      data: { statut: "BROUILLON", soumiseAt: null, valideeAt: null },
    });
    expect(db.message.create).not.toHaveBeenCalled();
    expect(supprimer).not.toHaveBeenCalled();
  });

  it("ADR-0006 ligne 18 : retire une réalisation en attente et supprime les notifications des évaluateurs", async () => {
    db.justification.findUnique.mockResolvedValue(
      justification("SOUMISE") as never,
    );

    const result = await annulerSoumission({
      chefId: "c1",
      justificationId: "j1",
    });

    expect(result.success).toBe(true);
    expect(db.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: "SYSTEM" }),
      }),
    );
    expect(supprimer).toHaveBeenCalledWith("j1", "c1");
  });

  it("refuse une réalisation déjà validée par l'évaluateur", async () => {
    db.justification.findUnique.mockResolvedValue(
      justification("VALIDEE") as never,
    );

    const result = await annulerSoumission({
      chefId: "c1",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: `Cette ${LIBELLE_TYPE_OBJECTIF.REALISATION} a déjà été validée par ton évaluateur`,
    });
    expect(db.justification.updateMany).not.toHaveBeenCalled();
  });

  it("refuse quand l'étape est déjà validée", async () => {
    db.justification.findUnique.mockResolvedValue(
      justification("AUTO_VALIDEE", "COMPETENCE") as never,
    );
    lireValidee.mockResolvedValue(true);

    const result = await annulerSoumission({
      chefId: "c1",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_RETOUR_EN_ARRIERE_REFUSE,
    });
    expect(db.justification.updateMany).not.toHaveBeenCalled();
  });

  it("refuse la justification d'un autre chef", async () => {
    db.justification.findUnique.mockResolvedValue(
      justification("SOUMISE") as never,
    );

    const result = await annulerSoumission({
      chefId: "autre",
      justificationId: "j1",
    });

    expect(result).toEqual({
      success: false,
      error: MESSAGE_JUSTIFICATION_INTROUVABLE,
    });
    expect(db.justification.updateMany).not.toHaveBeenCalled();
  });
});

describe("ADR-0006 : une panne de notification ne fait pas échouer l'annulation (avec la vraie interface de notification)", () => {
  const panne = new Error("panne de base");

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const vrai = await vi.importActual<
      typeof import("@/services/prevenir.service")
    >("@/services/prevenir.service");

    supprimer.mockImplementation(vrai.supprimerPourEvaluateurs);
    db.notification.deleteMany.mockRejectedValue(panne);
  });

  it("ADR-0006 ligne 14 : la soumission retirée reste retirée, avec un succès, quand la suppression des notifications échoue", async () => {
    db.justification.findUnique.mockResolvedValue({
      id: "j1",
      chefId: "c1",
      etapeId: "e1",
      statut: "SOUMISE",
      objectif: { type: "REALISATION" },
    } as never);

    const result = await annulerSoumission({
      chefId: "c1",
      justificationId: "j1",
    });

    expect(result).toEqual({ success: true });
    expect(db.justification.updateMany).toHaveBeenCalledWith({
      where: { id: "j1", statut: "SOUMISE" },
      data: { statut: "BROUILLON", soumiseAt: null, valideeAt: null },
    });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("retirée, justification j1"),
      panne,
    );
  });
});
