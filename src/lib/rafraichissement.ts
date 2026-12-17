export function adresseDeLEcran(chemin: string, parametres: string): string {
  return parametres ? `${chemin}?${parametres}` : chemin;
}

export function doitRafraichir(
  adressePrecedente: string | null,
  adresse: string,
): boolean {
  return adressePrecedente !== null && adressePrecedente !== adresse;
}
