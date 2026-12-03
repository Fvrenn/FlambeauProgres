import path from "path";

const DOSSIER_PAR_DEFAUT = "uploads";
const BASE_PAR_DEFAUT = "fichier";

export function nettoyerDossier(dossier: string): string {
  return (
    dossier.replace(/[^a-z0-9_-]/gi, "").toLowerCase() || DOSSIER_PAR_DEFAUT
  );
}

export function nomFichierStocke(
  nomOriginal: string,
  suffixeUnique: string,
): string {
  const extensionOriginale = path.extname(nomOriginal);
  const extension = extensionOriginale
    .replace(/[^a-z0-9.]/gi, "")
    .toLowerCase();
  const base = path
    .basename(nomOriginal, extensionOriginale)
    .replace(/[^a-z0-9]/gi, "-")
    .toLowerCase();

  return `${base || BASE_PAR_DEFAUT}-${suffixeUnique}${extension}`;
}
