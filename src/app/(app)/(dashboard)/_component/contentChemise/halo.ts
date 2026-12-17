import { CanvasTexture } from "three";

const COTE = 64;

export function creerHalo(): CanvasTexture {
  const toile = document.createElement("canvas");

  toile.width = COTE;
  toile.height = COTE;

  const contexte = toile.getContext("2d");

  if (contexte) {
    const degrade = contexte.createRadialGradient(
      COTE / 2,
      COTE / 2,
      0,
      COTE / 2,
      COTE / 2,
      COTE / 2,
    );

    degrade.addColorStop(0, "rgba(255,255,255,1)");
    degrade.addColorStop(0.35, "rgba(255,226,150,0.85)");
    degrade.addColorStop(1, "rgba(255,200,80,0)");
    contexte.fillStyle = degrade;
    contexte.fillRect(0, 0, COTE, COTE);
  }

  return new CanvasTexture(toile);
}
