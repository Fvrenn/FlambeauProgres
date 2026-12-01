import type { ReactNode } from "react";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth-server", () => ({ getUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/components/application/referent/ReferentDashboardClient", () => ({
  default: () => null,
}));
vi.mock(
  "@/components/application/rafraichissement/RafraichissementArrierePlan",
  () => ({ RafraichissementArrierePlan: () => null }),
);
vi.mock(
  "@/components/application/rafraichissement/RafraichissementSurNotification",
  () => ({ RafraichissementSurNotification: () => null }),
);
vi.mock("@/services/notification.service", () => ({
  NotificationService: { getSignature: vi.fn().mockResolvedValue("signature") },
}));
vi.mock("@/services/suivi-etape3.service", () => ({
  SuiviEtape3Service: {
    getDossiersAValider: vi.fn(),
    getJustificationSuivie: vi.fn(),
  },
}));

import ValidationsPage from "./page";

import ReferentDashboardClient from "@/components/application/referent/ReferentDashboardClient";
import { getUser } from "@/lib/auth-server";
import { messageRefusEvaluation } from "@/lib/roles";
import { SuiviEtape3Service } from "@/services/suivi-etape3.service";

const sessions = vi.mocked(getUser);
const justificationSuivie = vi.mocked(
  SuiviEtape3Service.getJustificationSuivie,
);

type PropsDuTableauDeBord = {
  justificationCiblee: {
    peutEcrire: boolean;
    peutValider: boolean;
    refusEvaluation: string;
  } | null;
};

function connecterEn(role: string, id = "u1") {
  sessions.mockResolvedValue({ id, role, name: "Lecteur" } as never);
}

function tableauDeBord(noeud: ReactNode): PropsDuTableauDeBord | null {
  if (Array.isArray(noeud)) {
    return noeud.map(tableauDeBord).find(Boolean) ?? null;
  }

  if (noeud && typeof noeud === "object" && "props" in noeud) {
    const element = noeud as {
      type: unknown;
      props: { children?: ReactNode } & Record<string, unknown>;
    };

    return element.type === ReferentDashboardClient
      ? (element.props as unknown as PropsDuTableauDeBord)
      : tableauDeBord(element.props.children);
  }

  return null;
}

async function ouvrirLeFilDeLaJustification(chefId: string) {
  justificationSuivie.mockResolvedValue({
    id: "j1",
    chefId,
    statut: "SOUMISE",
  } as never);

  const page = await ValidationsPage({
    searchParams: Promise.resolve({ justification: "j1" }),
  });

  return tableauDeBord(page as ReactNode)?.justificationCiblee;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(SuiviEtape3Service.getDossiersAValider).mockResolvedValue([]);
});

describe("/coordination/validations — le fil d'une Étape 3 suit les droits calculés par le serveur (ADR-0001, lignes 13 et 14)", () => {
  it("ADR-0001 ligne 13 : le Coordinateur National lit le fil sans l'évaluer, avec le texte du refus du serveur", async () => {
    connecterEn("COORDINATEUR_NATIONAL");

    expect(await ouvrirLeFilDeLaJustification("c1")).toMatchObject({
      peutEcrire: false,
      peutValider: false,
      refusEvaluation: messageRefusEvaluation("ETAPE3"),
    });
  });

  it("ADR-0001 ligne 14 : un admin évalue aussi depuis l'espace Coordination, comme le serveur l'accepte", async () => {
    connecterEn("ADMIN");

    expect(await ouvrirLeFilDeLaJustification("c1")).toMatchObject({
      peutEcrire: true,
      peutValider: true,
      refusEvaluation: "",
    });
  });

  it("ADR-0001 ligne 16 : un admin qui ouvre son propre travail peut le valider", async () => {
    connecterEn("ADMIN", "admin1");

    expect(await ouvrirLeFilDeLaJustification("admin1")).toMatchObject({
      peutEcrire: true,
      peutValider: true,
      refusEvaluation: "",
    });
  });

  it("ADR-0001 ligne 13 : le Coordinateur National qui ouvre son propre travail écrit encore (il en est le propriétaire), sans pouvoir l'évaluer", async () => {
    connecterEn("COORDINATEUR_NATIONAL", "cn1");

    expect(await ouvrirLeFilDeLaJustification("cn1")).toMatchObject({
      peutEcrire: true,
      peutValider: false,
      refusEvaluation: messageRefusEvaluation("ETAPE3"),
    });
  });
});
