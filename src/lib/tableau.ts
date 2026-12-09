export type SensDeTri = "ascending" | "descending";

export function filtrerParTexte<T extends object>(
  elements: T[],
  terme: string,
): T[] {
  if (!terme) {
    return elements;
  }

  const termeMinuscule = terme.toLowerCase();

  return elements.filter((element) =>
    Object.values(element).some((valeur) =>
      String(valeur).toLowerCase().includes(termeMinuscule),
    ),
  );
}

export function trierParColonne<T>(
  elements: T[],
  colonne: PropertyKey,
  sens: SensDeTri,
): T[] {
  const valeurDe = (element: T) =>
    (element as Record<PropertyKey, number>)[colonne];

  return [...elements].sort((a, b) => {
    const [premier, second] = [valeurDe(a), valeurDe(b)];
    const comparaison = premier < second ? -1 : premier > second ? 1 : 0;

    return sens === "descending" ? -comparaison : comparaison;
  });
}
