const erreurs = [];

function urlAbsolue(nom, valeur, exemple) {
  if (!valeur) {
    erreurs.push(`${nom} n'est pas définie. Exemple : ${nom}=${exemple}`);

    return;
  }

  try {
    new URL(valeur);
  } catch {
    erreurs.push(
      `${nom} n'est pas une URL absolue valide : "${valeur}". Exemple : ${nom}=${exemple}`,
    );
  }
}

urlAbsolue(
  "APP_URL",
  process.env.APP_URL?.trim(),
  "https://progres.flambeaux.org",
);
urlAbsolue(
  "WORDPRESS_URL",
  process.env.WORDPRESS_URL?.trim(),
  "https://plateforme.flambeaux.org",
);

const urlRapportsCsp = process.env.CSP_REPORT_URI?.trim();

if (urlRapportsCsp) {
  urlAbsolue(
    "CSP_REPORT_URI",
    urlRapportsCsp,
    "https://glitchtip.exemple.org/api/1/security/?glitchtip_key=…",
  );
}

if (!process.env.BUG_REPORT_EMAIL?.trim()) {
  console.warn(
    "\nBUG_REPORT_EMAIL n'est pas définie : la page « Remonter un bug » n'affichera aucune adresse. Exemple : BUG_REPORT_EMAIL=aide@flambeaux.org\n",
  );
}

if (erreurs.length > 0) {
  console.error("\nDémarrage interrompu, configuration incomplète :\n");

  for (const erreur of erreurs) {
    console.error(`  - ${erreur}`);
  }

  console.error(
    "\nAPP_URL doit être l'URL publique vue par le navigateur, jamais l'adresse d'écoute interne du conteneur.\n",
  );
  process.exit(1);
}
