const MOIS_PAR_AN = 12;

export const DELAI_ABSENCE_REFERENT_MOIS = 6;

export function dateLimiteDAbsence(maintenant: Date): Date {
  const limite = new Date(
    Date.UTC(
      maintenant.getUTCFullYear(),
      maintenant.getUTCMonth() - DELAI_ABSENCE_REFERENT_MOIS,
      1,
      maintenant.getUTCHours(),
      maintenant.getUTCMinutes(),
      maintenant.getUTCSeconds(),
      maintenant.getUTCMilliseconds(),
    ),
  );

  limite.setUTCDate(Math.min(maintenant.getUTCDate(), joursDuMois(limite)));

  return limite;
}

export function moisEntiersEcoules(depuis: Date, maintenant: Date): number {
  const mois =
    (maintenant.getUTCFullYear() - depuis.getUTCFullYear()) * MOIS_PAR_AN +
    (maintenant.getUTCMonth() - depuis.getUTCMonth());

  return maintenant.getUTCDate() < depuis.getUTCDate() ? mois - 1 : mois;
}

function joursDuMois(date: Date): number {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
}
