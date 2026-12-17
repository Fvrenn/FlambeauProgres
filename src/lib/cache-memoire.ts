type Entree<V> = { valeur: V; expireA: number };

type CacheMemoire<V> = {
  get: (cle: string) => V | undefined;
  set: (cle: string, valeur: V) => void;
  delete: (cle: string) => void;
};

export function creerCacheMemoire<V>(options: {
  dureeMs: number;
  tailleMax: number;
  maintenant?: () => number;
}): CacheMemoire<V> {
  const { dureeMs, tailleMax, maintenant = Date.now } = options;
  const entrees = new Map<string, Entree<V>>();

  return {
    get(cle) {
      return lireEntree(entrees, cle, maintenant());
    },

    set(cle, valeur) {
      faireDeLaPlace(entrees, tailleMax, maintenant());

      entrees.set(cle, { valeur, expireA: maintenant() + dureeMs });
    },

    delete(cle) {
      entrees.delete(cle);
    },
  };
}

function lireEntree<V>(
  entrees: Map<string, Entree<V>>,
  cle: string,
  instant: number,
): V | undefined {
  const entree = entrees.get(cle);

  if (!entree) {
    return undefined;
  }

  if (entree.expireA <= instant) {
    entrees.delete(cle);

    return undefined;
  }

  return entree.valeur;
}

function faireDeLaPlace(
  entrees: Map<string, Entree<unknown>>,
  tailleMax: number,
  instant: number,
): void {
  if (entrees.size < tailleMax) {
    return;
  }

  for (const [cle, entree] of entrees) {
    if (entree.expireA <= instant) {
      entrees.delete(cle);
    }
  }

  if (entrees.size < tailleMax) {
    return;
  }

  const plusAncienne = entrees.keys().next().value;

  if (plusAncienne !== undefined) {
    entrees.delete(plusAncienne);
  }
}
