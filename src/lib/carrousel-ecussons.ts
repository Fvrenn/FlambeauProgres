export const LIGNES_MAX = 4;
const LIGNES_MIN = 2;

const LIGNES_SELON_HAUTEUR = [
  { requete: "(min-height: 900px)", lignes: LIGNES_MAX },
  { requete: "(min-height: 780px)", lignes: 3 },
];

export const REQUETES_HAUTEUR = LIGNES_SELON_HAUTEUR.map(
  ({ requete }) => requete,
);

export function lignesSelonHauteur(
  correspond: (requete: string) => boolean,
): number {
  return (
    LIGNES_SELON_HAUTEUR.find(({ requete }) => correspond(requete))?.lignes ??
    LIGNES_MIN
  );
}
