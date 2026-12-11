# Évaluation : un outil de test d'écran ?

**Décision du mainteneur, 02/12/2026 (zone 7, décision 2) : aucun outil pour l'instant.** Ni Testing Library, ni Playwright dans les dépendances du projet. Ce document garde le raisonnement : ce que chaque outil coûterait, ce qui deviendrait automatique, pourquoi on n'installe rien, et ce qui ferait changer d'avis.

## Le problème

`vitest.config.ts` tourne en `environment: "node"`. Un composant sans état se teste (`renderToStaticMarkup`, modèle `components/ui/page-entete.test.ts`), mais **rien de ce qui dépend d'un effet, d'un clic ou du CSS** : la `key` d'une fenêtre, l'ouverture A puis B, le rafraîchissement, une couleur, une largeur, une hauteur de fenêtre. `npm run check` ne prouve donc aucune de ces choses ; la règle 9 de `docs/refacto-qualite.md` y répond par une passe manuelle à chaque zone (`docs/fonctionnalites.md`, plusieurs centaines de cases).

## Option (a) : Vitest + Testing Library

- **Ce qu'il faudrait ajouter** : `jsdom` ou `happy-dom` pour les seuls fichiers `*.test.tsx`, `@testing-library/react`, `@testing-library/user-event`, une configuration Vitest à deux environnements, des doublures pour `next/navigation`, `next/image` et ce que HeroUI demande au navigateur (`matchMedia`, `ResizeObserver`). **Non vérifié** : que les fenêtres, les menus et les info-bulles de HeroUI (animées par framer-motion) se rendent correctement dans jsdom ; à essayer sur un composant avant de s'engager.
- **Ce qui deviendrait automatique** : une fenêtre qui s'ouvre sur A puis sur B ne garde rien de A (`key`, `useOuvertureModal`) ; un état vide qui s'affiche ; un `<h1>` unique ; un bouton désactivé tant qu'il manque un champ ; un message d'erreur d'action qui s'affiche à côté de l'action.
- **Ce qui resterait manuel** : tout ce que jsdom ne calcule pas, c'est-à-dire **le CSS**. jsdom n'applique pas Tailwind : ni couleur, ni taille, ni anneau de focus, ni requête `min-height`, ni animation. Les passes de la 7c et de la 7d portaient surtout là-dessus, et les cases de la 7e aussi (carrousel à 700, 800 et 900 px de haut, couleur d'un fond, anneau de focus d'un bouton). Resteraient aussi les Server Components asynchrones, la session WordPress et le rafraîchissement venu du serveur.

## Option (b) : Playwright

- **Ce qu'il faudrait ajouter** : `@playwright/test`, un navigateur à installer (en CI aussi), un serveur de l'app lancé pour les tests, **une session WordPress simulable** (le cookie `wordpress_logged_in*` et l'API de la plateforme que `getSessionWp` appelle : un faux serveur WordPress), **une base de test amorcée** avec les comptes de chaque rôle, et un job de CI (voir `docs/proposition-ci.md`).
- **Ce qui deviendrait automatique** : presque tout ce que la passe manuelle constate, y compris le CSS calculé, les hauteurs de fenêtre, les droits par rôle (un compte par rôle), les redirections, la page d'erreur, les largeurs mobiles.
- **Ce que ça coûterait** : un chantier à part, avec ses propres pannes (faux WordPress, données amorcées, tests instables sur les animations de HeroUI, durée de la CI). Et il faudrait le maintenir à chaque écran modifié.

## Ce qui existe déjà et couvre une partie du besoin

`docs/tests-navigateur.md` : trois instances de Playwright MCP, une par rôle, que Claude pilote pour **rejouer les cases à la demande** et signaler les écarts avec une capture. Elles coûtent zéro ligne de test dans le dépôt et ont déjà trouvé des défauts (la 7c : des entrées de menu sans nom accessible). Limites : ce n'est pas lancé par `npm run check` ni par la CI, un relevé dépend des comptes de test capturés, et le jugement visuel reste celui du mainteneur.

Le refacto a aussi sorti des composants leurs calculs en fonctions pures testées (`filtrerEnAttente`, `trierParColonne`, `extrairePage`, `etatSaisieJustification`, `lignesSelonHauteur`…) : la part de logique qu'un test d'écran aurait vérifiée est, pour l'essentiel, dans `lib/` et déjà couverte.

## Pourquoi on n'installe rien

1. **Ce qui reste hors de portée de `npm run check` est surtout visuel** (CSS, hauteurs, animations) : l'option (a) n'y répond pas, l'option (b) y répond au prix d'un chantier.
2. **L'option (b) demande d'abord de simuler la plateforme** (cookie et API WordPress) et d'amorcer une base : c'est un projet, pas un ajout.
3. **Les rejeux par Playwright MCP font déjà le travail à la demande**, sans code à maintenir.
4. **Le risque était concentré dans les zones 0 à 7 du refacto**, qui s'achèvent : après la mise en ligne, un changement d'écran se vérifie en rejouant les cases concernées.

## Ce qui ferait changer d'avis

- Une régression d'écran qui passe la passe manuelle et le rejeu, **et** qu'un test de composant aurait attrapée : l'option (a) pour ce cas.
- Un second mainteneur, ou une cadence de modifications où la passe manuelle devient le goulot : l'option (b), précédée de la CI de `docs/proposition-ci.md`.
- Dans les deux cas, si un outil est retenu : la règle 9 de `docs/refacto-qualite.md`, le §5 « Tests » et le §6 du guide sont mis à jour dans la même modification, et `npm run check` l'enchaîne.
