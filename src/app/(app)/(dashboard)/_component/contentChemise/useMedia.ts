import { useCallback, useSyncExternalStore } from "react";

export function useMedia(requete: string) {
  const suivre = useCallback(
    (actualiser: () => void) => {
      const media = window.matchMedia(requete);

      media.addEventListener("change", actualiser);

      return () => media.removeEventListener("change", actualiser);
    },
    [requete],
  );

  return useSyncExternalStore(
    suivre,
    () => window.matchMedia(requete).matches,
    () => false,
  );
}
