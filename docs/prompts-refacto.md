# Prompts du refacto qualité

Méthode : on outille, on fait l'inventaire, on découpe en zones, puis on traite **une zone par session** Claude Code (`/clear` entre chaque). Le plan écrit dans `docs/refacto-qualite.md` sert de mémoire entre les sessions.

Rien n'est mis en ligne avant la fin : on peut changer une API interne sans couche de compatibilité. En revanche, `npm run check` repasse au vert à la fin de chaque zone : c'est le seul moyen pour l'agent (et pour toi) de vérifier que rien n'est cassé.

Copie chaque prompt tel quel ; remplace les passages entre `<...>`.

---

## Phase 0 : outillage et inventaire

À lancer en **mode plan** (Shift+Tab) pour relire ce qu'il prévoit avant qu'il le fasse.

```
On démarre un refacto qualité complet de l'app. Cette session ne refactore PAS le code de l'app : elle prépare le terrain.

1. Lis CLAUDE.md et GUIDE-CODE-PROPRE.md en entier.
2. Crée la branche `refacto/qualite` depuis la branche principale.
3. Vérifie que les fichiers de référence du §1 du guide existent toujours. Signale ceux qui ont bougé.
4. Mets en place l'outillage décrit au §6 du guide, en l'adaptant à la config existante (eslint.config.mjs, tsconfig, package.json) sans rien supprimer de ce qui existe :
   - vérifie chaque nom de plugin, de preset et d'option dans la doc ou le README de la version installée, pas de mémoire ;
   - `import "server-only"` dans les fichiers listés au §5, et neutralise `server-only` dans la config Vitest (alias vers un module vide ou mock dans un setup file) pour que les tests des services passent ;
   - Knip avec un `knip.json` minimal (vérifie qu'il détecte bien Next.js et Vitest) ;
   - le script `check` du §6, sans modifier le script `lint` existant.
   Ne corrige pas les erreurs qui apparaissent dans le code de l'app.
5. React Compiler : regarde s'il est activé dans next.config. S'il ne l'est pas, lis la doc dans node_modules/next/dist/docs/ et dis-moi ce que l'activer implique. N'active rien sans mon accord.
6. Lance `npm run check` et crée docs/audit-qualite.md avec la situation de départ :
   - nombre d'erreurs et de warnings par outil et par règle ;
   - nombre de lignes de code dans src/ ;
   - les 15 plus gros fichiers et les 15 plus longues fonctions ;
   - les écarts au guide repérés en parcourant le code (logique métier hors services, règles copiées, useEffect inutiles, pages qui ne se ressemblent pas, commentaires explicatifs, composants dupliqués) ;
   - les points de sécurité : actions ou pages sans contrôle de rôle, validation absente côté serveur, select Prisma trop larges vers un composant client.
7. Crée docs/fonctionnalites.md : toutes les pages/routes, groupées par rôle (CHEF, REFERENT, ADMIN, encadrement), et pour chacune la liste des fonctionnalités visibles par l'utilisateur, en cases à cocher. Sois concret (« un référent valide un jalon depuis la fiche d'un chef ») : ce fichier servira de liste de tests manuels avant la mise en ligne.
8. Ajoute ces deux docs à l'index « Documentation » du README.
9. Commite : `chore(refacto): outillage qualité, audit et inventaire`.

Termine par un résumé de 10 lignes maximum : l'état général, les 5 problèmes les plus importants, et tes questions.
```

---

## Phase 1 : plan des zones

```
Lis CLAUDE.md, GUIDE-CODE-PROPRE.md, docs/audit-qualite.md et docs/fonctionnalites.md.

Objectif : découper le refacto en zones traitables chacune en une session.

1. Cartographie les dépendances dans src/ : quelles pages, composants, actions et services dépendent de quoi. Repère le code partagé de fait et les règles métier dupliquées.
2. Découpe en zones, dans cet ordre :
   - Zone 0 « socle » : lib/ (fonctions pures, auth, rôles), types/, services/ partagés, components/ui et components/admin, enveloppe de page commune, providers. On y fusionne les doublons et on y crée les composants manquants pour que toutes les pages puissent se ressembler.
   - Puis une zone par domaine métier (étapes et jalons, profil et progression, justifications, formations, admin…), en commençant par celui qui dépend le moins des autres. Pour chaque domaine : son service, ses actions, ses pages et leurs composants.
   - Dernière zone « finitions » : warnings restants, code mort signalé par Knip, dépendances inutilisées, mise à jour du §1 du guide.
   Une zone trop grosse pour une session est découpée en sous-zones.
3. Crée docs/refacto-qualite.md au format habituel des docs de refacto : un tableau récapitulatif (zone, contenu, dépendances, taille), puis une phase par zone avec :
   - les fichiers concernés et, s'il y a lieu, leur emplacement cible ;
   - les écarts au guide à corriger, chacun avec le § du guide ;
   - les composants, services et fonctions de lib/ à réutiliser ou à créer ;
   - les fonctionnalités de docs/fonctionnalites.md concernées ;
   - les bugs repérés (on ne corrige que ceux listés ici) ;
   - une case `[ ]` pour la phase et un emplacement pour la note « ✅ Fait — quoi / où (fichiers) / comment ».
4. Ajoute ce doc à l'index « Documentation » du README.

Ne modifie aucun code. Arrête-toi quand le plan est écrit et attends ma validation.
```

Avant de valider : vérifie que la zone 0 contient bien tout ce qui est partagé. C'est elle qui garantit que toutes les pages se ressembleront à la fin.

---

## Phase 2 : une zone (à répéter)

Nouvelle session pour chaque zone. Remplace `<N>`.

```
On traite la zone <N> de docs/refacto-qualite.md.

1. Lis CLAUDE.md, GUIDE-CODE-PROPRE.md, la zone <N> et les notes « ✅ Fait » des zones déjà terminées (elles contiennent des décisions qui s'appliquent à la suite).
2. Lis les fichiers de référence du §1 qui concernent cette zone, et une page déjà refactorée s'il y en a une : c'est le modèle de cohérence.
3. Propose un plan court (fichiers créés, déplacés, fusionnés, supprimés), puis exécute-le sans attendre, sauf si un choix d'architecture est vraiment discutable.
4. Pendant l'exécution :
   - le comportement visible ne change pas, sauf les bugs listés dans la zone ;
   - pas de couche de compatibilité : si l'API d'un composant, d'un service ou d'une fonction partagée change, mets à jour directement tous ses appels, même dans les zones pas encore traitées, de la façon la plus simple possible ; leur vrai refacto viendra dans leur zone ;
   - toute fonction pure ou méthode de service ajoutée ou modifiée a son test ;
   - toute migration Prisma suit les précautions de CLAUDE.md (jamais le seed sur une base qui contient des données).
5. Boucle sur `npm run check` jusqu'à ce qu'il passe. Si une erreur restante relève d'une zone pas encore traitée et demande un vrai refacto, note-la dans la section de cette zone au lieu de la masquer (pas de `any`, de `as` ni de directive sans raison).
6. Lance le sous-agent `relecteur-qualite` sur la zone <N>. Corrige tous les points GRAVE et MOYEN ; pour les MINEUR, corrige ou explique pourquoi tu ne le fais pas.
7. Rejoue toi-même les cases de la sous-zone dans le navigateur, avec les instances de Playwright MCP par rôle (`playwright-admin`, `playwright-chef`, `playwright-encadrant`, voir `docs/tests-navigateur.md`) :
   - avant de commencer, vérifie que `DATABASE_URL` désigne `localhost` ou `127.0.0.1`, que l'app tourne en dev et que les trois instances répondent. Si une instance manque ou si une connexion a expiré, arrête-toi et dis-moi laquelle : c'est moi qui recapture les connexions, et tu ne lis ni n'affiches jamais le contenu de `.auth/` ;
   - rejoue chaque case que le navigateur permet de constater (menus, textes, redirections, droits par rôle, états, largeurs avec `browser_resize`), avec le compte du rôle concerné. Pour le compte encadrant : change son rôle depuis `playwright-admin`, recharge entièrement la page dans `playwright-encadrant`, et remets son rôle d'origine à la fin, même si un test a échoué, en vérifiant que ses assignations sont intactes (ne passe jamais par `CHEF`) ;
   - ne coche aucune case de docs/fonctionnalites.md : le jugement visuel final est le mien ;
   - donne un compte rendu en trois parties : les cases **conformes** ; les **écarts** (la case, le résultat attendu, le résultat constaté, et une capture enregistrée avec un nom explicite dans `.playwright-mcp/<instance>/`) ; les cases **non rejouables** par toi, avec la raison (état impossible à produire à la main, animation, rendu visuel, courriel…).
   Si les instances ne sont pas disponibles, saute cette étape, dis-le, et laisse toutes les cases à ma passe manuelle.
8. Mets à jour docs/refacto-qualite.md : `[x]` et note « ✅ Fait — quoi / où (fichiers) / comment ». Ajoute les décisions qui s'appliquent aux zones suivantes. Si le refacto a fait apparaître une règle ou un meilleur fichier de référence, propose la mise à jour de GUIDE-CODE-PROPRE.md.
9. Commite : `refacto(qualite): zone <N> — <résumé>`.

Termine par :
- les lignes avant/après de la zone (`git diff --stat` du commit) ;
- le compte rendu du rejeu de l'étape 7, puis les cases de docs/fonctionnalites.md que je dois juger moi-même : les écarts, ce que tu n'as pas pu rejouer, et le rendu visuel ;
- les 5 choix les plus importants que tu as faits, expliqués comme à un développeur junior : le problème, ce que tu as fait, pourquoi c'est mieux, et le § du guide concerné.
```

Après chaque zone : lis les 5 explications, ouvre au moins un fichier modifié et vérifie que tu le comprends. Sinon, pose la question avant de passer à la zone suivante.

---

## Phase 3 : revue finale

```
Toutes les zones de docs/refacto-qualite.md sont terminées. Revue finale avant la mise en ligne.

1. Lis CLAUDE.md, GUIDE-CODE-PROPRE.md, docs/audit-qualite.md, docs/refacto-qualite.md et docs/fonctionnalites.md.
2. Lance `npm run check` : il doit passer sans warning restant non justifié. Liste les directives `eslint-disable` / `@ts-expect-error` restantes avec leur raison.
3. Compare toutes les pages entre elles : même enveloppe, mêmes composants pour les titres, les actions, les états vides et les erreurs, même manière d'appeler les actions. Corrige les écarts.
4. Lance le sous-agent `relecteur-qualite` sur tout src/.
5. Complète docs/audit-qualite.md avec une section « Après » : mêmes indicateurs qu'au départ.
6. Mets à jour GUIDE-CODE-PROPRE.md : fichiers de référence du §1, écarts connus, règles ajoutées pendant le refacto, tableau du §6.
7. Commite. Ne merge pas : je teste d'abord à la main avec docs/fonctionnalites.md.

Termine par un tableau avant/après et les tests manuels prioritaires (en commençant par les droits d'accès par rôle).
```

Ensuite : teste l'app à la main en cochant docs/fonctionnalites.md (avec un compte de chaque rôle), puis merge et mets en ligne.
