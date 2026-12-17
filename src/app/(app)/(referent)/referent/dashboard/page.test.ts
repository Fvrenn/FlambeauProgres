import type { ReactNode } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  etape: { findUnique: vi.fn() },
  etapeReferent: { findFirst: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/components/application/referent/ReferentDashboardClient", () => ({
  default: () => null,
}));
vi.mock("@/services/referent.service", () => ({
  ReferentService: { getDashboard: vi.fn(), getJustificationSuivie: vi.fn() },
}));

import ReferentDashboardPage from "./page";

import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import { ouvrirSession } from "@/lib/auth-server";
import { MESSAGE_AUTO_EVALUATION_VALIDER } from "@/lib/justification";
import { MESSAGE_PAS_REFERENT_ETAPE_2 } from "@/lib/roles";
import { ReferentService } from "@/services/referent.service";

const sessions = vi.mocked(ouvrirSession);
const dashboard = vi.mocked(ReferentService.getDashboard);

type PropsDuTableauDeBord = {
  description: string;
  justificationsAValider: {
    id: string;
    peutEcrire: boolean;
    peutValider: boolean;
    refusEvaluation: string;
  }[];
};

function justification(id: string, chefId: string) {
  return { id, chefId, statut: "SOUMISE" };
}

function connecterEn(role: string, id = "u1") {
  sessions.mockResolvedValue({ id, role, name: "Lecteur" } as never);
}

function etapeAssignee(estAssigne: boolean) {
  db.etape.findUnique.mockResolvedValue({ type: "ETAPE2" } as never);
  db.etapeReferent.findFirst.mockResolvedValue(
    (estAssigne ? { id: "a1" } : null) as never,
  );
}

function elementsDuTableauDeBord(noeud: ReactNode): PropsDuTableauDeBord[] {
  if (Array.isArray(noeud)) {
    return noeud.flatMap(elementsDuTableauDeBord);
  }

  if (noeud && typeof noeud === "object" && "props" in noeud) {
    const element = noeud as {
      type: unknown;
      props: { children?: ReactNode } & Record<string, unknown>;
    };

    return element.type === ReferentDashboardClient
      ? [element.props as unknown as PropsDuTableauDeBord]
      : elementsDuTableauDeBord(element.props.children);
  }

  return [];
}

async function ouvrir(parametres: { etapeId?: string } = { etapeId: "e2" }) {
  const page = await ReferentDashboardPage({
    searchParams: Promise.resolve(parametres),
  });

  return page as ReactNode;
}

beforeEach(() => {
  vi.clearAllMocks();
  dashboard.mockResolvedValue({
    dossiersAValider: [],
    justificationsAValider: [justification("j1", "c1")],
    justificationsEnAttente: [],
  } as never);
});

describe("/referent/dashboard — un message au lieu du tableau de bord", () => {
  function pageEn(noeud: ReactNode) {
    return renderToStaticMarkup(noeud as never);
  }

  it("sans étape choisie : un seul <h1> « Dashboard Référent », masqué sur téléphone, et l'invitation à choisir une étape", async () => {
    connecterEn("REFERENT");

    const html = pageEn(await ouvrir({}));

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Dashboard Référent</h1>");
    expect(html).toContain("sr-only md:not-sr-only");
    expect(html).toContain(
      "Veuillez sélectionner une étape dans le menu de gauche pour commencer.",
    );
    expect(dashboard).not.toHaveBeenCalled();
  });

  it("pour une étape qu'il ne suit pas : le même <h1>, et « Vous ne suivez pas cette étape. »", async () => {
    connecterEn("REFERENT");
    etapeAssignee(false);

    const html = pageEn(await ouvrir());

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Dashboard Référent</h1>");
    expect(html).toContain("Vous ne suivez pas cette étape.");
  });

  it("pour une étape qu'il suit : pas de message, c'est le tableau de bord qui porte le titre", async () => {
    connecterEn("REFERENT");
    etapeAssignee(true);

    const page = await ouvrir();

    expect(elementsDuTableauDeBord(page)).toHaveLength(1);
    expect(pageEn(page)).not.toContain("Vous ne suivez pas cette étape.");
  });
});

describe("/referent/dashboard — une Étape 2 ouverte en lecture seule (ADR-0001, lignes 38 à 45)", () => {
  it.each(["COMMISSION_FORMATION", "COORDINATEUR_NATIONAL"] as const)(
    "ADR-0001 ligne 45 : %s non assigné ouvre le tableau de bord de l'étape, sans écrire ni valider, avec le texte « pas référent »",
    async (role) => {
      connecterEn(role);
      etapeAssignee(false);

      const [tableau] = elementsDuTableauDeBord(await ouvrir());

      expect(tableau.justificationsAValider).toEqual([
        expect.objectContaining({
          id: "j1",
          peutEcrire: false,
          peutValider: false,
          refusEvaluation: MESSAGE_PAS_REFERENT_ETAPE_2,
        }),
      ]);
      expect(tableau.description).toContain("lecture seule");
    },
  );

  it("ADR-0001 ligne 3 : un référent non assigné n'ouvre rien : la page lui dit qu'il ne suit pas cette étape", async () => {
    connecterEn("REFERENT");
    etapeAssignee(false);

    expect(elementsDuTableauDeBord(await ouvrir())).toEqual([]);
    expect(dashboard).not.toHaveBeenCalled();
  });

  it("ADR-0001 ligne 2 : le référent assigné peut écrire et valider le travail d'un autre chef", async () => {
    connecterEn("REFERENT");
    etapeAssignee(true);

    const [tableau] = elementsDuTableauDeBord(await ouvrir());

    expect(tableau.justificationsAValider).toEqual([
      expect.objectContaining({
        peutEcrire: true,
        peutValider: true,
        refusEvaluation: "",
      }),
    ]);
    expect(tableau.description).not.toContain("lecture seule");
  });

  it("ADR-0001 ligne 43 : le référent assigné qui ouvre son propre travail écrit encore, mais lit pourquoi il ne peut pas valider", async () => {
    connecterEn("REFERENT", "ref1");
    etapeAssignee(true);
    dashboard.mockResolvedValue({
      dossiersAValider: [],
      justificationsAValider: [justification("j1", "ref1")],
      justificationsEnAttente: [],
    } as never);

    const [tableau] = elementsDuTableauDeBord(await ouvrir());

    expect(tableau.justificationsAValider).toEqual([
      expect.objectContaining({
        peutEcrire: true,
        peutValider: false,
        refusEvaluation: MESSAGE_AUTO_EVALUATION_VALIDER,
      }),
    ]);
  });

  it("ADR-0001 ligne 16 : un admin qui ouvre son propre travail peut le valider, sans texte de refus", async () => {
    connecterEn("ADMIN", "admin1");
    etapeAssignee(false);
    dashboard.mockResolvedValue({
      dossiersAValider: [],
      justificationsAValider: [justification("j1", "admin1")],
      justificationsEnAttente: [],
    } as never);

    const [tableau] = elementsDuTableauDeBord(await ouvrir());

    expect(tableau.justificationsAValider).toEqual([
      expect.objectContaining({
        peutEcrire: true,
        peutValider: true,
        refusEvaluation: "",
      }),
    ]);
  });
});
