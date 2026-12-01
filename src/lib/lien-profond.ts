type EtapeAvecJustifications = {
  id: string;
  objectifs: { id: string; justifications: { id: string }[] }[];
};

export type CibleDuLien = {
  etapeId: string | null;
  objectifId: string | null;
  justificationId: string | null;
};

export function cibleDuLien(
  etapes: EtapeAvecJustifications[],
  parametres: { etape?: string; justification?: string },
): CibleDuLien {
  const { etape, justification } = parametres;

  for (const { id, objectifs } of etapes) {
    const objectif = objectifs.find(({ justifications }) =>
      justifications.some((candidate) => candidate.id === justification),
    );

    if (justification && objectif) {
      return {
        etapeId: id,
        objectifId: objectif.id,
        justificationId: justification,
      };
    }
  }

  return {
    etapeId: etapes.some(({ id }) => id === etape) ? (etape ?? null) : null,
    objectifId: null,
    justificationId: null,
  };
}
