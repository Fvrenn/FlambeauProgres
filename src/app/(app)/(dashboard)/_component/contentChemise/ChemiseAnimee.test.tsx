// @vitest-environment jsdom
import type { ChemiseGLBProps } from "./ChemiseGLB";

import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import ChemiseAnimee from "./ChemiseAnimee";

vi.mock("next/dynamic", () => ({
  default:
    () =>
    ({ niveauACelebrer, onCelebrationTerminee }: ChemiseGLBProps) =>
      niveauACelebrer && (
        <button data-animation type="button" onClick={onCelebrationTerminee}>
          {niveauACelebrer}
        </button>
      ),
}));

const decouvrir = { number: "1", type: "JALON", isValidated: true };
const specialite = { number: "2b", type: "ETAPE2", isValidated: true };
const cle = "flambeaux:passant-vu:chef";
const conteneur = document.createElement("div");
let racine: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  racine = createRoot(conteneur);
});

afterEach(async () => {
  await act(() => racine.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function afficher(etapes: (typeof decouvrir)[], chefId = "chef") {
  await act(async () =>
    racine.render(
      <StrictMode>
        <ChemiseAnimee
          branche="F"
          chefId={chefId}
          etapes={etapes}
          telephone={false}
        />
      </StrictMode>,
    ),
  );
}

function animation() {
  return conteneur.querySelector<HTMLButtonElement>("[data-animation]");
}

it("mémorise le premier affichage puis attend la fin de la célébration pour enregistrer le nouveau niveau", async () => {
  await afficher([decouvrir]);
  expect(animation()).toBeNull();
  expect(localStorage.getItem(cle)).toBe("1");
  await afficher([decouvrir, specialite]);
  expect(animation()?.textContent).toBe("2");
  expect(conteneur.querySelector("img")?.src).toContain("-etape1.webp");
  expect(localStorage.getItem(cle)).toBe("1");
  await act(() => animation()?.click());
  expect(localStorage.getItem(cle)).toBe("2");
  expect(conteneur.querySelector("img")?.src).toContain("-etape2.webp");
  await afficher([decouvrir, specialite]);
  expect(animation()).toBeNull();
});

it("retrouve une validation reçue hors ligne sans la présenter à un autre Chef", async () => {
  localStorage.setItem(cle, "0");
  await afficher([decouvrir], "autre");
  expect(animation()).toBeNull();
  await afficher([decouvrir]);
  expect(animation()?.textContent).toBe("1");
});

it("affiche les passants acquis même quand le stockage est bloqué", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Accès refusé");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Accès refusé");
  });
  await afficher([decouvrir, specialite]);
  expect(animation()).toBeNull();
  expect(conteneur.querySelector("img")?.src).toContain("-etape2.webp");
});
