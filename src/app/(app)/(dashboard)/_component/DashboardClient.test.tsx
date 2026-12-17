// @vitest-environment jsdom
import type { EtapeAvecObjectifs } from "./DashboardClient";
import type { ReactNode } from "react";

import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import DashboardClient from "./DashboardClient";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/actions/dashboard/competence.actions", () => ({
  submitCompetence: vi.fn().mockRejectedValue(new Error("hors ligne")),
}));
vi.mock("@/actions/dashboard/realisation.actions", () => ({}));
vi.mock("@/actions/dashboard/justification.actions", () => ({}));
vi.mock("@/actions/notification/notification.actions", () => ({}));
vi.mock("./contentAction/contentAction", () => ({ default: () => null }));
vi.mock("./contentChemise/contentChemise", () => ({
  default: ({ etapes }: { etapes: EtapeAvecObjectifs[] }) =>
    etapes[0].objectifs[0].justifications[0]?.statut ?? "aucune",
}));
vi.mock("@heroui/react", () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
  ModalContent: ({ children }: { children: () => ReactNode }) => children(),
}));
vi.mock("@/components/discussion/DiscussionThread", () => ({
  default: () => null,
}));
vi.mock("./contentAction/panels/SaisieJustification", () => ({
  SaisieJustification: ({ erreur }: { erreur: string }) => erreur,
}));
vi.mock("./contentAction/panels/PiedJustification", () => ({
  PiedJustification: ({ onSoumettre }: { onSoumettre: () => void }) => (
    <button type="button" onClick={onSoumettre}>
      Valider
    </button>
  ),
}));

it("restaure la première compétence après une panne réseau", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const journal = vi.spyOn(console, "error").mockImplementation(() => {});
  const conteneur = document.createElement("div");
  const root = createRoot(conteneur);
  const dates = { createdAt: new Date(), updatedAt: new Date() };
  const etape: EtapeAvecObjectifs = {
    id: "e",
    number: "1",
    name: "Cuisine",
    niveau: 2,
    type: "ETAPE2",
    ordre: 1,
    actif: true,
    description: "",
    image_src: null,
    couleur: null,
    wpValue: null,
    specialiteId: null,
    ...dates,
    objectifs: [
      {
        id: "o",
        etapeId: "e",
        code: "C",
        type: "COMPETENCE",
        description: "",
        texteRequis: false,
        fichiersRequis: false,
        justifications: [],
        ...dates,
      },
    ],
  };

  try {
    await act(async () =>
      root.render(
        <DashboardClient
          branche={null}
          cible={{ etapeId: "e", objectifId: "o", justificationId: null }}
          etapes={[etape]}
          notifications={[]}
          viewer={null}
        />,
      ),
    );
    await act(async () => conteneur.querySelector("button")!.click());
    expect(conteneur.textContent).toContain("erreur");
    expect(conteneur.textContent).toContain("aucune");
  } finally {
    await act(() => root.unmount());
    journal.mockRestore();
    vi.unstubAllGlobals();
  }
});
