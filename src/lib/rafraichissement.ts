export const NB_MAX_ADRESSES_GARDEES = 200;

export type AdressesVisitees = ReadonlySet<string>;

export function adresseDeLEcran(chemin: string, parametres: string): string {
  return parametres ? `${chemin}?${parametres}` : chemin;
}

export function visiter(
  visites: AdressesVisitees,
  adresse: string,
): { visites: AdressesVisitees; rafraichir: boolean } {
  const suivantes = new Set(visites);

  suivantes.delete(adresse);
  suivantes.add(adresse);

  if (suivantes.size > NB_MAX_ADRESSES_GARDEES) {
    const [plusAncienne] = suivantes;

    suivantes.delete(plusAncienne);
  }

  return { visites: suivantes, rafraichir: visites.has(adresse) };
}
