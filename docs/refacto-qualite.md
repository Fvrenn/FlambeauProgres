# Refacto qualité — plan des zones

Phase 1 du refacto qualité (`docs/prompts-refacto.md`). Ce document est **la source de vérité de
l'avancement** : une zone par session Claude Code, `/clear` entre chaque, et à la fin de chaque zone
terminée **et validée** on coche la phase et on écrit sa note « ✅ Fait ».

- Branche : `refacto/qualite`. Rien n'est mis en ligne avant la fin : on peut changer une API
  interne sans couche de compatibilité.
- `npm run check` repasse au vert à la fin de **chaque** zone (`typecheck` → `eslint .` → `knip` →
  `vitest run` → `next build`).
- Sources de ce plan : `docs/audit-qualite.md` (conformité au guide), le rapport d'architecture du
  29/11/2026 résumé au §1 ci-dessous (interfaces et *seams*), `docs/adr/0001-droits-sur-un-dossier.md`,
  `docs/adr/0002-vocabulaire-etape2-etape3-ecusson.md`, `GLOSSARY.md`, `docs/fonctionnalites.md`.
  La séance de questions métier du 29/11/2026 (zone 1 et plan) a ajouté
  `docs/adr/0003-proprietaire-du-role.md` et `docs/adr/0004-etape-sans-destinataire.md` ; la relecture de la
  zone 1 (30/11/2026) a ajouté `docs/adr/0005-qui-change-les-roles-et-les-assignations.md` ; la séance de la zone 3 (01/12/2026) a
  ajouté `docs/adr/0006-prevenir-sans-faire-echouer-le-travail.md`.

## Règles qui s'appliquent à toutes les zones

1. **Le comportement visible ne change pas**, sauf les bugs listés dans la zone.
2. **Chaque bug listé est d'abord prouvé par un test qui échoue**, puis corrigé, et le test reste.
   Un bug qu'on n'arrive pas à faire échouer n'est pas corrigé dans cette zone : on note pourquoi.
3. **Pas de couche de compatibilité** : si l'API d'un service, d'une lib ou d'un composant change,
   tous ses appels sont mis à jour dans la même modification, même dans les zones pas encore
   traitées, de la façon la plus simple possible.
4. **Toute fonction pure ou méthode de service ajoutée ou modifiée a son `.test.ts`.**
5. **Le vocabulaire est celui de `GLOSSARY.md`**, final dès la zone 0 : on n'écrit plus « badge »
   comme type d'étape ni comme objet remis après la zone 0.
6. Toute migration Prisma suit les précautions de `CLAUDE.md` : **jamais le seed** sur une base qui
   contient des données, migration SQL écrite à la main, `npx prisma migrate deploy` puis
   `npx prisma generate`, et vérification `npx prisma migrate diff` (« empty migration »).
7. En fin de zone : sous-agent `relecteur-qualite` sur le diff, puis commit
   `refacto(qualite): zone <N> — <résumé>`.
8. **Les zones 1, 3, 4, 5 et 6 commencent par une séance de questions métier** (`/grill-with-docs`) :
   elles portent des décisions que le code ne peut pas trancher seul. **La phase 2 d'une de ces zones
   ne démarre pas tant que sa case « Séance de questions métier faite » n'est pas cochée.** Les
   réponses se consignent là où elles vivront : un ADR dans `docs/adr/` quand elles engagent une
   règle, une entrée de `GLOSSARY.md` quand elles fixent un mot — comme l'ADR-0001 et l'ADR-0002
   l'ont fait pour les zones 0 et 1. Les zones 0, 2 et 7 n'en ont pas besoin : leurs décisions sont
   déjà écrites (ADR) ou purement techniques. **La séance de la zone 1 a eu lieu le 29/11/2026** :
   ses réponses sont l'ADR-0003 et l'ADR-0004. **Celle de la zone 3 a eu lieu le 01/12/2026** : sa réponse est
   l'ADR-0006, qui règle aussi la zone 3 bis (elle n'a donc pas de séance à elle).
9. **Une zone n'est close que quand la passe manuelle est faite.** Il n'y a ni jsdom, ni
   testing-library, ni Playwright (`vitest.config.ts` tourne en `environment: "node"` ; leur évaluation
   est inscrite en zone 7) : aucun composant ni page ne peut être rendu dans un test, donc
   l'enveloppe de page, les états vides, la
   `key` des modales et le rafraîchissement n'ont **aucun filet automatique**. On n'ajoute pas cet
   outillage pendant le refacto — ce serait un chantier de plus, avec ses propres pannes, qui
   changerait `npm run check`. À la place, une zone n'est « ✅ Fait » que quand **`npm run check` est
   vert ET que les cases de `docs/fonctionnalites.md` listées dans la zone ont été cochées à la
   main**. C'est le bon moment : le diff est frais et `git revert` du commit de zone est trivial.
10. **Chaque zone vérifie les `select` Prisma des services qu'elle touche** (§5 « `select` ciblé »).
   Ce n'est pas une finition : la question « cette donnée part-elle vers un composant client ? » est
   un point de sécurité, et on la traite mal en dernier. La zone 7 ne garde que les lectures
   qu'aucune zone n'a ouvertes, plus la passe finale de vérification.

---

## 1. Le rapport d'architecture du 29/11/2026, en huit cartes

Le rapport (généré en page HTML hors du dépôt, donc résumé ici pour ne pas le perdre) ne répète pas
`docs/audit-qualite.md` : il regarde les **interfaces** et les **_seams_** (le point où on peut
substituer une implémentation pour tester). Chaque carte dit le problème, la solution et son poids.

| Carte | Sujet | Verdict du rapport | Zone |
| --- | --- | --- | --- |
| **A** | Donner un *seam* à l'envoi d'email | Strong (ports & adapters) | 3 |
| **B** | Découper `NotificationService` : une interface, trois sujets | Strong | 3 |
| **C** | Faire dire au parcours **pourquoi** il refuse | Strong | 4 |
| **D** | « Dossier complet » : une règle, deux compositions | Worth exploring | 4 |
| **E** | Séparer la lecture de session de la réconciliation de compte | Worth exploring | 6 |
| **F** | « A-t-il le droit sur cette étape ? » — 5 recompositions | Worth exploring | 1 |
| **G** | Nommer les routes affectées par une écriture | Worth exploring | 5 |
| **H** | Le suivi : fonctions pures testées, composition non testée | Speculative | 4 |

### Carte A — donner un *seam* à l'envoi d'email

`services/email.service.ts`, `services/notification.service.ts`, `lib/email-templates.ts`.
L'interface d'`EmailService` ne permet pas de dire **où** envoyer : le seul *seam* est
`process.env.SMTP_HOST`, et l'implémentation est inatteignable derrière `after()` de `next/server`.
Solution : un *seam* à une seule fonction `envoyer(destinataire, contenu)` passée en paramètre, dont
l'adapter SMTP (nodemailer + `after()`) et un adapter de test en mémoire sont les deux
implémentations. Mesuré, pas supposé : avec `SMTP_HOST=smtp.invalid EMAIL_FROM=a@b.c npx vitest run
src/services/discussion.service.test.ts`, **4 tests sur 31 échouent** avec « `after` was called
outside a request scope ». La suite n'est verte que parce que `SMTP_HOST` est vide dans `.env` :
`send` sort au garde et le corps d'`after` n'est jamais exécuté. **Aucun test ne couvre le contenu
réellement envoyé.** Gains : un seul point d'envoi, 573 lignes qui sortent du non-testé, interface de
4 méthodes → 1, les tests cessent de dépendre de l'environnement. Le module garde sa place (il
concentre mise en forme, *threading* `In-Reply-To` et tolérance de panne pour 5 appelants) : c'est son
*seam* qu'il faut déplacer d'une variable d'environnement vers un paramètre.

### Carte B — découper `NotificationService`

365 lignes, **aucun `.test.ts`**, 18 appels depuis 9 fichiers, **14 méthodes** dans une seule
interface qui mélange quatre sujets : lecture pour l'écran, persistance, destinataires métier,
rédaction + envoi. 2 des 5 méthodes d'envoi attrapent l'erreur, 3 la laissent remonter — même
interface, deux modes d'erreur. Son implémentation **fuit dans la surface de test de deux autres
modules** : `discussion.service.test.ts` et `justification.service.test.ts` ne le mockent pas et
doivent piloter ses requêtes. Solution : trois modules — `Notification` (lecture & marquage),
« évaluateurs d'une étape » (`evaluateurs(etapeId)`, assignations + `COMMISSION_FORMATION` si Étape 3),
`Avis` (rédaction, `prevenir(evenement)`) posé sur le *seam* de la carte A.

### Carte C — un motif de refus au lieu d'un booléen

`lib/parcours.ts:112-140` expose `etapeEstAccessible(etape, contexte) → true | false`.
`EtapeService.autoValiderJalon` (`etape.service.ts:231-269`) a besoin d'un **motif** pour expliquer
son refus : il réécrit donc la règle (l. 247 `niveauMaxDebloque`, l. 249 `etapeEstDebloquee`,
l. 256 `niveau >= NIVEAU_PROFILS`, l. 258 `!auMoinsUneSpecialiteValidee`). La même règle est testée
deux fois par deux portes (`parcours.test.ts:142` et `etape.service.test.ts:143/171/184`). Solution :
élargir le **retour**, pas l'interface — `accessibilite(etape, contexte) → { accessible: true } |
{ accessible: false, motif }` avec `motif: "niveau-bloque" | "specialite-manquante" |
"profils-incomplets"`, et dans le service il ne reste qu'un `MESSAGES[motif]`. `lib/parcours.ts` est
le module le plus *deep* du dépôt : **à ne toucher que sur ce point**.

### Carte D — « dossier complet » : une règle, deux compositions

`EtapeService.estDossierComplet` (`etape.service.ts:193-229`, 3 requêtes) et
`ReferentService.chefsAReviserPourEtape` (`referent.service.ts:141-191`, 3 requêtes +
`chefEtapeStatut`) partagent les primitives de `lib/justification.ts` mais **pas la règle** : seule
celle du référent exclut les dossiers déjà `VALIDE`. Rien ne garantit qu'elles restent d'accord.
Solution : un module `Dossier` qui porte la règle entière, avec deux entrées (un chef, ou tous les
chefs d'une étape) sur une seule implémentation. Détail de *seam* à traiter :
`filtreJustificationsValidantes` renvoie un fragment `where` Prisma depuis `lib/`, un module aussi
importé par 6 composants client — le même module sert les libellés d'écran **et** la forme des
requêtes, donc le *seam* coupe en travers de l'axe serveur / client.

### Carte E — séparer la lecture de session de la réconciliation de compte

`lib/wordpress-auth.ts:185-253` + `lib/auth-server.ts:9-32`. `await getUser()` est appelé dans 18
fichiers (26 de plus via `authorizeRole` / `exigerRole`) et fait **quatre** choses : lire le cookie,
interroger WordPress (`fetch` en dur, cache 60 s), réconcilier le compte en base (repli par email →
`update` qui écrase `name`, `create`, `update` si un champ a bougé), puis déclencher
`WpProgressionService.synchroniserSiNecessaire` qui **crée, promeut et supprime** des
`ChefEtapeStatut`. Un `get…` qui écrit, alors que le guide réserve `get…` à « sans effet de bord »
(§3.2). Preuve d'absence de test : `wordpress-auth.test.ts` mocke `@/lib/prisma` par `{ prisma: {} }`
(l. 11) et `WpProgressionService` par `{}` (l. 13-15) — ces mocks vides ne tiennent que parce
qu'**aucun test n'entre dans `getCurrentUser`**. Solution : `Session` (`sessionWp() → ProfilWp | null`,
cookie + cache, *seam* HTTP) et `Compte` (`reconcilier(profilWp) → User`, 3 branches, testable sans
cookie ni `fetch`) ; `getUser()` reste la composition des deux. **Décision à ne pas défaire** : la
synchronisation à chaque requête (au plus toutes les 5 min) est voulue
(`docs/sync-progression-plateforme.md`) ; la friction est qu'elle est cachée derrière un `get…`.

### Carte F — « a-t-il le droit sur cette étape ? », cinq recompositions

`lib/auth-guards.ts:85`, `discussion.service.ts:421`, `etape.service.ts:156`,
`referent.service.ts:58` et `:104` font chacun leur `etapeReferent.findFirst` puis appellent un
prédicat pur de `lib/roles.ts`. `lib/roles.ts` tient les prédicats mais ne sait rien de
l'assignation : chaque appelant doit se souvenir d'aller la chercher. Solution : un
`droitsSurEtape(user, etapeId) → { peutEvaluer, peutValider, suit }` que les 5 appelants interrogent
— c'est exactement le prédicat composable de l'ADR-0001. Le même concept existe en outre **sous
quatre formes** pour « as-tu le droit d'ouvrir ce dossier ? » : `referent/revision/page.tsx:27`
appelle `suitEtape` avant de charger ; `DossierEtape3.tsx:30-34` charge **d'abord** puis vérifie et
redirige ; `commission/dossier` et `coordination/dossier` ne font qu'`exigerRole` ; et
`canAccessJustification` (`auth-guards.ts:41-73`) est la quatrième. Pas de fuite vers le navigateur
(le `redirect()` lève avant le rendu), mais c'est la forme du constat S1b corrigé en phase 1 de
`docs/refacto-code-propre.md`, réapparue dans les espaces Commission et Coordination. **Aucun test ne
dit « un membre de la Commission ne peut pas ouvrir le dossier d'une étape de niveau 2 ».**

### Carte G — nommer les routes affectées par une écriture

Trois mécanismes de fraîcheur, zéro source de vérité. `RafraichirSiDejaAffiche` est collé à la main
dans **17 écrans** ; `RafraichissementSurNotification` sonde toutes les 30 s ; `useDiscussionThread`
recharge toutes les 7 s. Et les `revalidatePath` se contredisent : `competence.actions:40`,
`justification.actions:34` et `realisation.actions:59` ne revalident que `"/"`, alors qu'une
justification soumise s'affiche sur **5 écrans de suivi** ; `notification.actions:95-98` en nomme
quatre ; `remise.actions:97-99` passe par un `revaliderSuivi()` privé. Le mécanisme de
rafraîchissement masque le défaut — d'où le fait qu'il n'ait jamais gêné. Solution : un module qui
traduit un **évènement métier** en routes à revalider (`revaliderApres("justification-soumise")`),
testable (un évènement → une liste attendue). Détail : `RafraichirSiDejaAffiche.tsx:6` garde un
`Set<string>` au niveau module, alimenté par un `crypto.randomUUID()` par rendu serveur
(`RafraichissementArrierePlan.tsx:39`) : il grossit d'une entrée par navigation, **sans borne**.
**Constat du 01/12/2026** (séance de la zone 5, [ADR-0007](./adr/0007-fraicheur-des-ecrans.md)) : les
« 5 écrans de suivi » sont ceux d'autres personnes, que `revalidatePath` n'atteint pas ; le module
nomme les écrans de **celui qui agit**, par **écriture** (seize, au lieu d'« évènement métier », mot
réservé aux six qui notifient), et il y a 16 sites de montage, pas 17.

### Carte H — le suivi : fonctions pures testées, composition non testée

`lib/suivi.ts` : 5 fonctions pures, 9 cas testés, 191 lignes. `SuiviValidations.tsx:30-40` : la
composition, **0 test**, 4 appels + 2 fonctions enchaînés. La masse testée n'est pas la masse
risquée : `lignesEnAttente` (`suivi.ts:171-189`) laisse tomber **en silence** une ligne « dossier
complet » dont l'étape est absente de `enAttente.etapes` — le `flatMap` renvoie `[]`. Le bug est dans
l'assemblage, pas dans les fonctions. Solution : faire descendre la composition derrière l'interface
du suivi (`suivi(espace, perimetre)`), le composant serveur n'affichant plus que le résultat. Dérive
annexe à refermer : `ServiceResult` (union discriminée, `types/index.ts:52-54`) n'est importé que par
6 fichiers et **trois copies non discriminées** sont réapparues sur la chaîne WordPress
(`ResultatEcritureWp`, `Resultat`, et un type inline `{ success: boolean; error?: string }`) — avec
`success: boolean`, TypeScript ne garantit plus qu'`error` existe quand c'est faux.
**Constat du 01/12/2026** (préparation de la zone 4, par lecture) : le chemin du `flatMap` n'est pas
atteignable aujourd'hui, `aValider` étant calculé sur la liste d'étapes dans laquelle `lignesEnAttente` le
recherche ensuite ; la faille se ferme par le type (le dossier à valider porte son étape), voir la zone 4.

### Ce que le rapport déclare déjà bien fait

`lib/parcours.ts` + son test (le module le plus *deep*), `lib/roles.ts` (source unique des règles de
rôle), `lib/espaces-suivi.ts` (*seam* réel à trois adapters), `SuiviService.marquerRemis` (transaction
+ `RefusRemise` + vérification du `count`), et la forme des pages serveur (`exigerRole` →
`Promise.all` de services → composant client), dont `referent/dashboard/page.tsx` est le modèle.

### Ordre : pourquoi pas A et B en premier

Le rapport recommande A puis B « à faire en premier ». Ce plan les place en **zone 3**, après les
droits, pour deux raisons : l'ADR-0001 exige que la liste des **destinataires** se construise depuis
les assignations réelles et non depuis le rôle, or c'est précisément l'interface que la carte B doit
extraire (`getEvaluateursEtape`) — la refaire avant d'avoir le prédicat unique de la carte F
reviendrait à la refaire deux fois ; et le renommage de vocabulaire (zone 0) traverse les gabarits
d'email, donc le faire après aurait réécrit le travail de la carte A.

---

## 2. Tableau récapitulatif des zones

| Zone | Contenu | Dépend de | Taille |
| --- | --- | --- | --- |
| **0** | **Vocabulaire** : ADR-0002, renommage `BADGE` → `ETAPE2` / `ETAPE3` et « badge » → « écusson », migration SQL écrite à la main | — | Grande (342 occurrences, 74 fichiers), mais mécanique |
| **1** | **Droits et session** : ADR-0001 (prédicat unique + 20 tests) et ADR-0003, carte F, `chargerDossier`, garde de rôle des 4 layouts, type `SessionUser` | 0 | Moyenne |
| **2** | **Socle UI** : enveloppe de page, titres, états vides, `error.tsx` de segment, enveloppe des listes d'admin, `key` de `FormModal` | 0 | Moyenne |
| **3** | **Notifications et email** : cartes A et B, séparation droits / destinataires, alerte de l'ADR-0004, bug du message doublé, copies de `ServiceResult` | 0, 1 | Grande |
| **3 bis** | **« Traité par X » et destination des clics** : ADR-0006 (cas 19 à 25 et 25 bis), notifications d'étape validée et de dossier prêt à valider reliées à leur dossier (migration) | 0, 1, 3 | Moyenne |
| **4** | **Parcours, dossiers et suivi** : cartes C, D, H (la faille du `flatMap` se ferme par le type), double validation d'une étape, statut optimiste de `JustificationModal` | 0, 1, 3, **3 bis** | Grande |
| **5** | **Fraîcheur** : carte G (routes par écriture, `Set` non borné, 16 montages manuels) | 0, 3, 4 | Petite |
| **6** | **`getUser`** : carte E (session / réconciliation), tests de réconciliation **écrits avant** tout changement | 1 | Moyenne |
| **7** | **Finitions** : gros fichiers et longues fonctions restants, `select` Prisma ciblés, code mort Knip, `BUG_REPORT_EMAIL`, §1/§3.2/§6 du guide | toutes | Grande : **cinq sous-zones 7a à 7e** (voir la zone 7) |

Une zone trop grosse pour une session se découpe en sous-zones au moment de l'attaquer, et le
découpage est noté ici.

**Ordre décidé le 01/12/2026 : la zone 3 bis passe avant la zone 4**, à cause de
`(dashboard)/_component/DashboardClient.tsx` (voir « Ordre avec la zone 3 bis » dans la zone 4).

Les zones **1, 3, 4, 5 et 6** s'ouvrent par une **séance de questions métier** (`/grill-with-docs`),
dont la case est en tête de la zone : voir la règle 8 ci-dessus. Celles des **zones 1 et 3 sont faites**
(29/11/2026 et 01/12/2026) ; il reste celles des zones 4, 5 et 6.

---

## Zone 0 — Vocabulaire (ADR-0002)

**Objectif** : `TypeEtape` devient `JALON | ETAPE2 | ETAPE3`, l'objet remis devient l'**écusson**, et
le mot « badge » ne désigne plus que le composant d'interface HeroUI. Les zones suivantes s'écrivent
directement avec le vocabulaire final. Cette zone **ne corrige aucun autre écart** : un renommage
mélangé à un changement de comportement donne un diff illisible (ADR-0002, « Conséquences »).

### Migration Prisma (à écrire à la main, précautions de `CLAUDE.md`)

Schéma actuel : `enum TypeEtape { JALON, BADGE }` (`prisma/schema.prisma:23-26`),
`Etape.type TypeEtape @default(BADGE)` (l. 107), `model RemiseBadges` mappé sur la table
`remises_badges` (l. 160-171), relation `badges ChefEtapeStatut[]` (l. 168) et
`ChefEtapeStatut.remise` / `remiseId` (l. 145-156).

`prisma/migrations/<horodatage>_vocabulaire_etape2_etape3_ecusson/migration.sql`, dans cet ordre :

1. `ALTER TABLE etapes MODIFY type ENUM('JALON','BADGE','ETAPE2','ETAPE3') NOT NULL DEFAULT 'BADGE';`
   (on ajoute les valeurs avant de s'en servir)
2. `UPDATE etapes SET type = 'ETAPE3' WHERE type = 'BADGE' AND niveau >= 3;`
3. `UPDATE etapes SET type = 'ETAPE2' WHERE type = 'BADGE';`
4. `ALTER TABLE etapes MODIFY type ENUM('JALON','ETAPE2','ETAPE3') NOT NULL DEFAULT 'ETAPE2';`
5. `RENAME TABLE remises_badges TO remises_ecussons;` + `@@map("remises_ecussons")` côté schéma.

Les noms de tables ci-dessus sont ceux des `@@map`, pas ceux des modèles : `etapes` (l. 123) et
`remises_badges` (l. 171) — vérifiés. La colonne `remiseId` de `chef_etape_statuts` ne change pas (le
nom du modèle lié change, pas la colonne).

**La migration ne suppose rien des données** : le découpage des étapes 2 et 3 reproduit à
l'identique le prédicat que le code applique déjà (`etapeEstEtape2` vaut `type === "BADGE" &&
!estNiveauEtape3(niveau)`, et `estNiveauEtape3(niveau)` vaut `niveau >= 3`, `lib/roles.ts:67-112`),
donc le sens de chaque ligne est conservé. **Mais deux comparaisons du code passent de `niveau === 2`
(ou `3`) & `BADGE` à `type` seul** : `auMoinsUneSpecialiteValidee` (`lib/parcours.ts`) et les listes
des spécialités et des profils de `contentChemise.tsx`. Elles ne restent équivalentes que s'il n'existe
aucun `BADGE` de niveau 0 ou 1 : vrai sur la base locale (12 de niveau 2, 14 de niveau 3), **à
vérifier sur la production avant le déploiement** (voir la note de mise en ligne, point 0). Puis : `npx prisma migrate deploy`,
`npx prisma generate`, et `npx prisma migrate diff --from-url "$DATABASE_URL"
--to-schema-datamodel prisma/schema.prisma --script` doit répondre « empty migration ».
**`npm run dev` doit être arrêté** (EPERM sur le `.dll` du *query engine*).

### Fichiers concernés

- `prisma/schema.prisma`, la migration ci-dessus, et `prisma/seed.ts` (jeu de données : les `type:`
  des étapes et les `wpValue` — **les `wpValue` ne changent pas**, ADR-0002).
- Les conditions composées que l'ADR liste comme devenant des tests d'égalité : `lib/roles.ts`
  (`type === "BADGE" && !estNiveauEtape3(niveau)`), `FILTRE_ETAPES_PAR_ASSIGNATION`,
  `FILTRE_ETAPES_NIVEAU_3`, `lib/parcours.ts`, `contentChemise.tsx`.
- Renommages : `RemiseBadges` → `RemiseEcussons`, `marquerBadgesRemis` → `marquerEcussonsRemis`,
  `retirerBadgeDeRemise` → `retirerEcussonDeRemise`, `GrilleBadges.tsx` → `GrilleEcussons.tsx`,
  `validateBadge` → `validerEtape2` et `validerEtape3` (séparation en zone 1 ; la zone 0 se limite à
  `validerEtape`), et les textes d'écran (« Badge complet », « Badge concerné »,
  « Validez le badge pour notifier le chef » dans `RevisionClient.tsx`).
- Les gabarits d'email et les libellés de notification (`lib/email-templates.ts`,
  `services/notification.service.ts`) : ils partent avec le vocabulaire final **avant** la zone 3.
- `docs/suivi-remises-badges.md` → `docs/suivi-remises-ecussons.md`, avec son titre, son contenu et sa
  ligne dans l'index « Documentation » du `README.md`. Les autres docs qui disent « badge » au sens
  métier sont corrigées au passage (`docs/fonctionnalites.md` §2.4, §3.3, §4.3, §5.4 notamment).

**Quatre fichiers à laisser tels quels** (composant d'interface `Badge` de HeroUI, pas du vocabulaire
métier, ADR-0002) : `NotificationDrawer.tsx`, `admin/dashboard/page.tsx`, `admin/users/ClientPage.tsx`,
`JournalTable.tsx`. `GrilleBadges.tsx` ne figure pas dans cette liste : il n'importe que `Tooltip` de
HeroUI, tout le fichier est renommé en `GrilleEcussons.tsx`. `src/components/ui/badge.tsx` ne bouge pas non plus.

### ⛔ Ce que la zone 0 ne touche pas, dans la chemise 3D

- **Les noms de nœuds de la scène Blender** : les chaînes `"Etape 1"`, `"Etape 1.001"`, `"Etape 2"`
  et le préfixe `"badge_"` de `lib/chemise-parts.ts` nomment des objets du `public/chemise/chemise.glb`.
  Les renommer casse l'affichage de la chemise, et **aucun test ne le signalera**. Seul le
  `type === "BADGE"` de `chemise-parts.ts:40` change dans ce fichier.
- **Le mot « barette »**, qui est pourtant faux : le terme juste est **passant** (de progression, de
  fonction ou de branche, voir `GLOSSARY.md`). Le renommage du code part avec la branche
  `feature/chemise-3d`, qui modifie déjà ces cinq fichiers et en ajoute une vingtaine de symboles ;
  le faire ici reviendrait à le faire deux fois. L'écart est consigné au §1 de `GUIDE-CODE-PROPRE.md`
  avec son porteur.

### Note de mise en ligne — à transmettre à la personne qui déploie

La migration est une **porte à sens unique** : elle transforme les lignes (`'BADGE'` devient
`'ETAPE2'` ou `'ETAPE3'`), donc revenir à l'image précédente sans restaurer la base ne fonctionnerait
pas — garder `BADGE` dans l'enum n'y changerait rien et ne ferait que maintenir une valeur ambiguë
que l'ADR-0002 supprime. Onze points à donner au moment du pull (la CI construit et
pousse l'image, `prisma migrate deploy` s'exécute au démarrage du conteneur, `Dockerfile:42`) :

0. **Avant de tirer la nouvelle image, sur la base de production** : `SELECT type, niveau, COUNT(*)
   FROM etapes GROUP BY type, niveau;`. Attendu : `JALON` aux niveaux 0, 1 et 3, `BADGE` aux niveaux 2
   et 3 seulement. Un `BADGE` de niveau 0 ou 1 (ou supérieur à 3) fausserait deux comparaisons du code :
   dans ce cas, ne pas déployer et prévenir.
1. **Sauvegarder la base avant de lancer la nouvelle image** — c'est le seul plan de retour arrière.
2. **Arrêter l'ancien conteneur avant de démarrer le nouveau**, sans recouvrement : pendant la
   migration, l'ancien code lirait des valeurs d'enum qu'il ne connaît pas.
3. **Rien à lancer à la main** : la migration part avec le démarrage.
4. **Si le démarrage échoue pendant la migration, ne pas relancer** : MySQL ne défait pas les
   instructions DDL déjà exécutées, la base peut donc être à moitié migrée et Prisma refusera la
   migration suivante tant qu'elle est marquée échouée. Restaurer la sauvegarde du point 1.

5. **Avant de tirer la nouvelle image : les utilisateurs qui ne sont pas référents et ont encore des
   assignations** (ADR-0005 : désormais, retirer le rôle de référent retire aussi ses assignations, mais
   l'app ne nettoie pas l'existant). Ces personnes sont encore comptées comme destinataires des
   notifications d'une étape. À examiner et à supprimer à la main, après décision :
   `SELECT u.id, u.name, u.role, e.name AS etape FROM etape_referents er JOIN users u ON u.id =
   er.referentId JOIN etapes e ON e.id = er.etapeId WHERE u.role = 'CHEF';` (un rôle d'encadrement
   — `REFERENT`, `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL`, `ADMIN` — peut légitimement avoir des
   assignations).
6. **Les assignations qui portent sur une étape qui n'est pas une Étape 2** (le menu « Étapes suivies » et
   `/referent/suivi` les ignorent désormais ; sur une Étape 3, aucune assignation n'est plus lue depuis la
   zone 3 pour désigner les destinataires, ADR-0006 ligne 26 ; sur une autre étape qu'une Étape 2 ou 3, elles
   restent comptées) :
   `SELECT u.id, u.name, u.role, e.type, e.name AS etape FROM etape_referents er JOIN users u ON u.id =
   er.referentId JOIN etapes e ON e.id = er.etapeId WHERE e.type <> 'ETAPE2';`. Attendu : aucune ligne.

7. **Avant de tirer l'image, deux vérifications** pour la migration du point 8 : (a) `SHOW CREATE TABLE
   justifications;` doit montrer la clé `justifications_objectifId_fkey` en `ON DELETE CASCADE` **et** son
   index ; sinon, la migration échouerait en cours de route (clé supprimée, index absent) et laisserait la
   table sans clé étrangère ; (b) `SELECT COUNT(*) FROM justifications j LEFT JOIN objectifs o ON o.id =
   j.objectifId WHERE o.id IS NULL;` doit répondre `0` (aucune justification orpheline).
8. **Une migration de contrainte accompagne la zone 1** (`20261130140000_justification_objectif_restrict`) :
   elle recrée la clé étrangère `justifications.objectifId` en `ON DELETE RESTRICT` (au lieu de
   `CASCADE`). **Aucune donnée n'est modifiée**, et les lignes existantes respectent déjà la
   contrainte ; MySQL ne défait pas les instructions DDL, donc même précaution que le point 4 : si le
   démarrage échoue pendant cette migration, ne pas relancer, restaurer la sauvegarde.
   Effet visible : plus aucune suppression d'objectif ne peut effacer des justifications, même à la main
   en SQL. **Pour supprimer volontairement un objectif qui a des justifications**, il faut d'abord
   supprimer ces justifications (décision du référentiel, pas de l'application).
9. **Après le déploiement**, vérifier la contrainte :
   `SELECT DELETE_RULE FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA =
   DATABASE() AND TABLE_NAME = 'justifications' AND CONSTRAINT_NAME = 'justifications_objectifId_fkey';`
   doit répondre `RESTRICT`.
10. **Une migration additive accompagne la zone 3 bis** (`20261201120000_notification_dossier`, ADR-0006) :
    elle ajoute à `notifications` deux colonnes **optionnelles**, `etapeId` et `chefConcerneId`, avec leurs
    clés étrangères en `ON DELETE CASCADE`. **Aucune donnée n'est modifiée ni supprimée** ; même précaution
    que le point 4 (MySQL ne défait pas le DDL : si le démarrage échoue pendant cette migration, ne pas
    relancer, restaurer la sauvegarde du point 1).
    **Les notifications déjà en base n'auront jamais ces deux colonnes** (rien dans la ligne ne dit de quel
    chef ni de quelle étape il s'agit, donc aucune reprise de données n'est possible) : la notification
    « Étape validée » d'avant ne fait que rester sur le tableau de bord du chef, et « Dossier prêt à valider »
    d'avant mène aux « Validations » de la Coordination, au lieu du dossier lui-même ; ce n'est pas une
    anomalie, et ça disparaît dès que ces notifications quittent la liste (trois jours après avoir été lues). Les
    notifications créées **après** le déploiement portent leur lien. Vérification après le déploiement :
    `SELECT COLUMN_NAME, IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND
    TABLE_NAME = 'notifications' AND COLUMN_NAME IN ('etapeId', 'chefConcerneId');` doit répondre deux
    lignes, `YES`.

Cette note est **écrite ici** et **reprise en tête de la phase 3**, puisque tout part en une seule
mise en ligne.

### Écarts au guide corrigés

- §3.2 « Pas de valeur magique » et « un mot par concept, partout » : l'état « `ETAPE2` au
  niveau 3 » n'est plus créable par aucun écran (la base l'accepterait encore : un `CHECK` est noté en
  zone 7), et chaque condition composée `type + niveau` devient une
  égalité.
- §3.2 « Le vocabulaire métier est en français et ne se traduit jamais » : le mot du code = le mot du
  schéma = le mot de l'écran = le mot de `GLOSSARY.md`.

### À réutiliser / à créer

Rien à créer. `niveau` **reste nécessaire** : il porte l'ordre des Jalons (0, 1, 3) et le calcul de
déblocage. Les Jalons ne bougent pas, Servir reste un `JALON` de niveau 3 : `type` et `niveau`
restent orthogonaux.

### Fonctionnalités concernées (`docs/fonctionnalites.md`)

§1.2 (chemise, étapes), §1.6 (progression), §2.3 (validation d'étape), §2.4 / §3.3 / §4.3 (suivi et
remises), §5.3-5.5 (admin étapes et assignations). **Test manuel indispensable** : une étape de
niveau 2 et une de niveau 3 s'affichent toujours au bon endroit après la migration, et une remise
existante est toujours lisible dans l'historique.

### Bugs à corriger dans cette zone

Aucun. Zone de renommage pur : si un test échoue autrement que par un nom, c'est un bug trouvé, à
noter ici et à traiter dans sa zone.

- [x] Zone 0 terminée — code et migration faits le 30/11/2026 ; **passe manuelle faite, tout est
      conforme** (règle 9).

      ✅ Fait — **Quoi.** `TypeEtape` vaut `JALON | ETAPE2 | ETAPE3` ; l'objet remis est l'**écusson** ;
      « badge » ne désigne plus que le composant d'interface HeroUI. Aucun autre écart n'est corrigé.

      **Migration** (`prisma/migrations/20261130120000_vocabulaire_etape2_etape3_ecusson/`). Huit
      instructions et non cinq : un `RENAME TABLE` laisse à l'index et à la clé étrangère de la table
      leurs anciens noms (`remises_badges_creeParId_idx` / `_fkey`), alors que Prisma attend
      `remises_ecussons_*` ; sans `DROP FOREIGN KEY`, `RENAME INDEX` et `ADD CONSTRAINT`, la vérification
      « empty migration » échoue. Appliquée sur la base locale : avant 12 `BADGE` de niveau 2 et 14 de
      niveau 3 ; après 12 `ETAPE2`, 14 `ETAPE3`, 3 `JALON` inchangés ; `remises_ecussons` vide ;
      `migrate diff` répond « empty migration ». Le seul endroit où `BADGE` était stocké est
      `etapes.type` (recherche dans toutes les colonnes texte, enum et JSON, aucune vue, routine ni
      trigger). La note de mise en ligne (sauvegarde en premier) est complétée d'un point 4.

      **Migration de données** (`20261130130000_description_etape1_ecussons`). La description de
      l'Étape 1, affichée à l'écran, disait « …pour débloquer les badges de l'Étape 2 » : elle dit
      maintenant « écussons ». Un `UPDATE … REPLACE` limité à cette phrase (une description modifiée à
      la main ne serait pas écrasée), pour que la production soit corrigée au déploiement ; `seed.ts`
      porte le même texte. Plus aucune description en base ne contient « badge ».

      **Où.** `prisma/schema.prisma`, `prisma/seed.ts` (`type: "ETAPE3"` sur Formateur, Leader et les
      Experts : le nouveau défaut `ETAPE2` créerait sinon l'état « `ETAPE2` au niveau 3 ») ;
      `lib/roles.ts` (+ test), `lib/parcours.ts` (+ test), `lib/chemise-parts.ts`, `lib/analytics.ts`,
      `lib/suivi.ts` ; `services/` (`suivi`, `suivi-etape3`, `etape`, `etape-admin`, `etape-filtres` (nouveau, + test), `assignation`,
      `admin-dashboard`, `analytics`, `referent`) ; `actions/suivi/remise.actions.ts`,
      `actions/etape/etape.actions.ts`, `admin/_actions/etape.actions.ts` ; une vingtaine de
      composants (suivi, référent, chemise, admin étapes) ; docs vivantes (`README.md`,
      `fonctionnalites.md`, `suivi-remises-ecussons.md` renommé, `etape-3-profils.md`,
      `espaces-commission-coordination.md`, `sync-progression-plateforme.md`).

      **Décisions qui s'appliquent aux zones suivantes.**
      - `validateBadge` devient **`validerEtape`** en zone 0 : une seule méthode, qui sert aussi l'Étape 3
        (validation par le Coordinateur National, test à l'appui), donc `validerEtape2` aurait menti.
        **Elle se sépare en `validerEtape2` et `validerEtape3` en zone 1** (décision du 30/11/2026,
        ADR-0002 : deux processus distincts, une partie commune privée).
      - Les notifications déjà enregistrées gardent leur titre « Badge validé ! » : **décision du
        30/11/2026, on n'y touche pas**, c'est de l'historique.
      - Là où le code disait `type === "BADGE"` **seul**, il visait les **deux** types : il dispose
        maintenant d'un nom, « étape à obtenir » (`GLOSSARY.md`), par opposition au Jalon qu'on
        franchit. Ne pas le remplacer par `ETAPE2` seul. Le prédicat pur `estEtapeAObtenir` et la liste
        `TYPES_ETAPE_A_OBTENIR` vivent dans `lib/parcours.ts` (importé par des composants client) ; le
        fragment `where` Prisma `FILTRE_ETAPES_A_OBTENIR` vit côté serveur, dans
        `services/etape-filtres.service.ts` (la carte D reproche déjà à `lib/` de porter des
        fragments Prisma). `FILTRE_ETAPES_PAR_ASSIGNATION` est resté dans `lib/roles.ts` : même défaut,
        à déplacer en **zone 1**, dans le module des droits (carte F). Zone 4 : `lib/parcours.ts` n'est donc plus intact, il a
        gagné ces deux symboles ici, à la demande.
      - Les conditions `type + niveau` sont des égalités sur `type` : `FILTRE_ETAPES_PAR_ASSIGNATION`
        vaut `{ type: "ETAPE2" }`, `FILTRE_ETAPES_NIVEAU_3` devient `FILTRE_ETAPES_ETAPE_3`
        (`{ type: "ETAPE3", actif: true }`). Cela suppose qu'aucun `ETAPE2` n'existe au niveau 3 ni
        aucun au niveau 0 ou 1 : vrai en base (12 au niveau 2) et dans le seed ; aucun écran ne
        crée d'étape.
      - Journal d'analytique : évènement `BADGE` → `ETAPE`, KPI `badges` → `etapesValidees`, libellés
        « Badge complet » / « Badges » → « Étape complète » / « Étapes ».
      - Écrans du référent : « Badge complet » → « Dossier complet », « Réviser le badge » →
        « Réviser le dossier », « Valider le badge complet » → « Valider l'étape ». Écrans de remise :
        « écusson(s) ».
      - **`GrilleBadges.tsx` n'importait pas le `Badge` de HeroUI** (seulement `Tooltip`), contrairement
        à ce que disaient l'ADR-0002 et le plan (corrigés le 30/11/2026, la liste compte quatre
        fichiers) : tout le fichier est renommé `GrilleEcussons.tsx`. Les quatre autres l'importent bien.

      **Relecture (`relecteur-qualite`) : aucun GRAVE.** Corrigés : « Étape complète » → « Étape
      validée » dans le journal (« complet » est réservé au dossier), formatage du schéma
      (`prisma format`), nom du filtre `filtreEcussons` dans `getRemises`, « Sélectionnez une étape »
      dans `ObjectifPanel` (les objectifs sont ceux de l'étape), `satisfies Prisma.EtapeWhereInput`
      sur le filtre, et trois tests qui portent des décisions jusque-là muettes (une étape 3 validée
      allume aussi le passant de l'Étape 2 ; le compteur d'étapes de l'admin couvre les étapes 2 et 3).
      **Laissés, avec leur raison :**
      - L'action `validateEtape` garde son nom (le service s'appelle `validerEtape`) : elle se sépare
        avec le service en zone 1 (`validerEtape2` / `validerEtape3`).
      - `estEtapeAObtenir` accepte `{ type: string }` et non `TypeEtape` : `EtapeAvancement`
        (`chemise-parts.ts`), fichier de la branche `feature/chemise-3d`, type `type` en `string`.
      - `etape-filtres.service.ts` n'existe qu'à cause du mock complet de `etape.service` dans
        `suivi.service.test.ts` (voir la zone 7). `FILTRE_ETAPES_ETAPE_3` reste dans
        `suivi-etape3.service.ts` ; `FILTRE_ETAPES_PAR_ASSIGNATION` part en zone 1.
      - « Étape 3 » désigne dans `lib/roles.ts` (`estNiveauEtape3`, `consulteEtape3`) un **niveau**
        ≥ 3, Jalon Servir compris, alors que le type `ETAPE3` l'exclut : deux sens du même mot, à
        traiter avec l'ADR-0001 (zone 1).
      - `layout.tsx` (« l'acquisition d'écussons ») garde le mot, comme la description de l'Étape 1.
      - **ADR-0002 corrigé le 30/11/2026** : la phrase « l'état impossible `ETAPE2` au niveau 3 cesse d'être
        représentable » disait faux (la base l'accepte, seule l'absence de champ `niveau` dans l'admin
        empêche d'en créer), et la séparation `validerEtape2` / `validerEtape3` y est décidée.

      **Restes de « badge » laissés volontairement.** `components/ui/badge.tsx` et les quatre fichiers
      HeroUI de l'ADR ; `chemiseModel.tsx` (`selectedBadge`, `badgeActive`, préfixe `badge_` : noms de
      nœuds Blender, et fichier de la branche `feature/chemise-3d`) ; `BADGE_HALF_WIDTH` de
      `ProgressBar.tsx` (une pastille d'interface) ; `JalonBadge.tsx` (carte d'un Jalon, hors liste de
      l'ADR : un nom à choisir, zone 7) ; les anciennes migrations (checksum Prisma) ; les docs
      historiques (`audit-qualite.md`, `nettoyage-code.md`) et `chemise.md` (nœuds Blender).

      **`npm run check`, règle de la zone : aucune erreur nouvelle.** Départ et arrivée identiques :
      `tsc` OK, ESLint 19 erreurs et 96 avertissements (mêmes règles, mêmes comptes), Knip 7 exports
      inutiles, `next build` OK ; Vitest 378 → 384 tests verts (`lib/parcours.test.ts`, `lib/chemise-parts.test.ts`, `services/admin-dashboard.service.test.ts`,
      `services/etape-filtres.service.test.ts`). Les 19
      erreurs et les 7 exports relèvent des zones 2, 3, 4 et 7 et restent à leur place.

---

## Zone 1 — Droits et session (ADR-0001, carte F)

**Objectif** : un seul prédicat composable répond à « a-t-il le droit sur ce dossier ? », les 20 cas
de l'ADR-0001 sont testés, et le type `SessionUser` cesse d'obliger à écrire `"role" in user`.

### Questions métier — faites le 29/11/2026

- [x] **Séance de questions métier faite** (`/grill-with-docs`)

Deux questions remontées des zones 6 et 3, parce qu'elles touchent les droits et les destinataires,
c'est-à-dire ce que cette zone implémente. Les deux réponses sont consignées :

1. **Le rôle appartient à l'app** ; WordPress ne dit que l'appartenance →
   [ADR-0003](./adr/0003-proprietaire-du-role.md). Fait établi au passage : la réconciliation
   n'écrit **jamais** `role` aujourd'hui (seul `UserService.updateRole` le fait, depuis
   `/admin/users`), et le profil WordPress ne porte aucun rôle — il n'y avait donc pas de conflit,
   contrairement à ce que cette question supposait. La décision fige cet état en invariant testé
   (zone 6). Conséquence : `user.role` lu en base est digne de confiance pour toute cette zone.
2. **Aucun destinataire de repli** : une étape dont personne ne sera prévenu est une **anomalie**,
   rendue voyante par une alerte sur `/admin/dashboard` →
   [ADR-0004](./adr/0004-etape-sans-destinataire.md). L'implémentation est en zone 3, les cas de
   test aussi.

### Fichiers concernés

- `lib/roles.ts` (+ `.test.ts`) : `estEncadrant(role)` et les prédicats purs restent ici.
- `lib/auth-guards.ts` (+ `.test.ts`) : garde **pures** seulement (`authorizeRole`, `exigerRole`).
  Les deux fonctions qui interrogent Prisma (`suitEtape`, `canAccessJustification`) partent dans un
  service d'accès — emplacement cible : `src/services/acces.service.ts` (+ `.test.ts`), qui portera
  `droitsSurEtape(user, etapeId) → { peutOuvrir, peutEvaluer, peutValider, suit }` et
  `estReferentDe`. C'est le point 2 « à arbitrer » de `docs/audit-qualite.md` §7 : **tranché ici**,
  `auth-guards.ts` doit rester lisible d'un coup d'œil, c'est le fichier qu'on relit quand on doute
  d'un droit.
- Les 5 recompositions de la carte F : `lib/auth-guards.ts:85`, `services/discussion.service.ts:421`,
  `services/etape.service.ts:156`, `services/referent.service.ts:58` et `:104`.
- Les 4 layouts qui recopient la garde : `(referent)/layout.tsx:14`, `admin/layout.tsx:14`,
  `commission/layout.tsx:14`, `coordination/layout.tsx:14` → un seul `exigerRole`.
- Les 3 autres `"role" in user` : `(dashboard)/page.tsx:49`, `app/(app)/layout.tsx:24`,
  `api/files/[id]/route.ts:31`.
- `types/index.ts` : resserrer `SessionUser` pour que `"role" in user` n'ait plus de raison d'être.
- Les 4 formes de « peux-tu ouvrir ce dossier ? » : `referent/revision/page.tsx:27`,
  `components/application/referent/DossierEtape3.tsx:30-34` (qui charge **avant** de vérifier),
  `commission/dossier/page.tsx`, `coordination/dossier/page.tsx`.
- **`chargerDossier({ user, chefId, etapeId })`** dans `services/acces.service.ts` : **la garde entre
  dans le chemin de la donnée.** Elle renvoie le dossier ou un refus, et une page qui veut afficher un
  dossier doit passer par là pour obtenir ses données. Oublier le contrôle devient **impossible**, pas
  seulement improbable — y compris pour la cinquième page que personne n'a encore écrite. C'est la
  réponse au vrai mode de panne : les tests du prédicat prouvent que la règle est juste, pas qu'elle
  est appelée, et l'oubli est exactement ce qui a fait réapparaître le constat S1b de
  `docs/refacto-code-propre.md` dans les espaces Commission et Coordination. `DossierEtape3.tsx` perd
  du même coup son « charger puis vérifier » : il n'y a plus rien à charger avant.
- **`select` de cette zone** (règle 10) : `lib/auth-guards.ts:85`, aujourd'hui sans `select` ciblé.
- **Séparation de la validation d'étape** (ADR-0002, décision du 30/11/2026). `EtapeService.validerEtape`,
  méthode unique depuis la zone 0, devient **`validerEtape2` et `validerEtape3`** : deux fonctions
  publiques qui appellent une partie commune **privée** (dossier complet, personne ne valide son propre
  dossier, enregistrement, notification du chef), sans copie. Même séparation pour l'action
  `validateEtape` (`actions/etape/etape.actions.ts`), chacune avec le droit tiré de `droitsSurEtape`.
  **Les appelants savent déjà de quelle étape il s'agit** (vérifié le 30/11/2026) :
  `referent/revision/page.tsx` (Étape 2 ; `suitEtape` refuse déjà le niveau 3) et `DossierEtape3`
  (Étape 3 ; redirige hors du niveau 3) sont des écrans séparés. Seuls `RevisionClient` et
  `ValidationFinaleButton` sont partagés : chaque page peut leur passer l'action voulue, donc **aucune
  fonction d'aiguillage à écrire**. Si, à l'ouverture de la zone, un écran s'avère gérer les deux, le
  dire avant d'en ajouter une. À confirmer à ce moment : chaque fonction refuse une étape de l'autre
  type (test d'abord). Tests : les trois de `EtapeService.validerEtape` (étape de niveau 3) deviennent
  ceux de `validerEtape3`, avec leurs équivalents pour `validerEtape2`.
- **`FILTRE_ETAPES_PAR_ASSIGNATION`** : fragment `where` Prisma qui vit aujourd'hui dans `lib/roles.ts`,
  donc importable par des composants client (même défaut que `filtreJustificationsValidantes`, carte D).
  À sortir de `lib/` vers le module unique des droits (`services/acces.service.ts`, carte F), avec
  `etapeSeGereParAssignation` si le prédicat y trouve sa place. Appelants : `assignation.service.ts` et
  `admin-dashboard.service.ts`.

### Écarts au guide corrigés

- §2 « Une règle métier = un seul endroit » et §4.3 de l'audit : **priorité de sécurité n° 1**.
  Quatre copies d'une garde, ce sont quatre endroits où une faute de copie ouvre un espace entier.
- §3.4 « Une seule raison de changer » : `auth-guards.ts` mélange gardes pures et requêtes Prisma
  (audit §5.2 point 3).
- §3.5 « Typer au lieu de `any` » / §3.2 : `"role" in user` trahit un type trop flou.
- §4 « Toutes les pages se ressemblent » : une seule forme de contrôle d'accès à un dossier.
- §2 « même règle ≠ ressemblance par hasard » : valider une étape 2 et valider une étape 3 sont deux
  processus (acteurs différents, évolutions séparées), pas une fonction qui aiguille sur le niveau.

### Tests à écrire (ADR-0001, « Cas à tester »)

**Un test par ligne du tableau de l'ADR.** Lignes 1 à 17 = droits (dont : admin référent d'office
sans assignation ; `REFERENT` assigné à une Étape 3 n'a **aucun** droit ; un Jalon n'a pas de
dossier ; personne ne valide son propre dossier **sauf un admin**, qui doit pouvoir essayer une
fonctionnalité de bout en bout sans ouvrir un deuxième compte — lignes 15 et 16).
Lignes 18 à 20 = **destinataires**, qui
ne se déduisent **jamais** du rôle mais des assignations réelles (+ `COMMISSION_FORMATION` sur
l'Étape 3) : ces trois tests sont écrits ici et doivent **survivre au découpage de la zone 3**.
Plus les deux cas de robustesse aujourd'hui non testés : **étape inexistante** et **chef inexistant**
doivent être refusés, pas produire une erreur serveur. Plus le cas que le rapport signale comme non
couvert : « un membre de la Commission ne peut pas ouvrir le dossier d'une étape de niveau 2 ».

**Par où les tests entrent** : sur `droitsSurEtape` pour les prédicats, et sur `chargerDossier` pour
les lignes 1 à 17 — c'est l'entrée que les pages utilisent, donc celle dont il faut prouver le refus.
Les 4 cas de l'ADR-0003 (le rôle que la réconciliation ne doit jamais écrire) sont testés en
**zone 6**, avec le reste de `reconcilier`.

`Etape.actif` est **hors périmètre** (ADR-0001, « Hors périmètre ») : aucun écran ne permet de le
passer à `false`.

### Fonctionnalités concernées

§0 (accès et redirections), §2.1 (« Vous ne suivez pas cette étape »), §2.2 (référent non assigné,
référent sur Étape 3), §2.3 (validation de sa propre étape), §3 et §4 (accès croisé Commission /
Coordination), §5 (`/admin` interdit aux autres rôles ; **§5.2 et §5.5** : rôles et assignations, ADR-0005 ; accès de l’admin aux Étapes 2), **§6 « Droits par rôle » en entier**.

### Bugs à corriger dans cette zone

Aucun bug de comportement connu : l'ADR-0001 **change** volontairement une décision (l'admin peut
évaluer **et** valider une Étape 3, ce qui supprime le double regard — choix assumé, voir
« Conséquence assumée »). Cela remplace la ligne « Admins : accès aux deux espaces en lecture seule »
de `docs/espaces-commission-coordination.md`, à mettre à jour dans cette zone.

- [x] Zone 1 terminée — code et tests faits le 30/11/2026 ; **passe manuelle faite, tout est
      conforme** (règle 9).

      ✅ Fait — **Quoi.** Un seul prédicat répond à « a-t-il le droit sur cette étape ? »
      (ADR-0001) ; les cinq recompositions de la carte F et les quatre formes de « ouvrir un dossier »
      disparaissent ; la validation d'étape est séparée en Étape 2 et Étape 3 ; `SessionUser.role`
      devient obligatoire, donc plus aucun `"role" in user`.

      **Où.**
      - `lib/roles.ts` : `droitsSelonRole({ role, type, estAssigne })` (pur, le tableau de l'ADR),
        `peutTraiterDossierDe` et `peutTraiterSonPropreDossier` (personne ne valide son propre dossier,
        sauf `ADMIN`), `TypeEtapeAObtenir`,
        `peutEvaluerEtape3` / `peutValiderEtape3`, messages de refus par **type** ;
        `estReferent` / `ROLES_REFERENT` deviennent `estEncadrant` / `ROLES_ENCADRANT` (même
        ensemble de rôles, le mot du glossaire) ; `peutEvaluerEtape`, `peutValiderEtape` et
        `consulteEtape3` (par niveau) sont supprimés.
      - `services/acces.service.ts` (nouveau, + test) : `droitsSurEtape(acteur, etapeId)` →
        `{ type, peutOuvrir, peutEvaluer, peutValider }`, `droitsSurEtapeDeType` et
        `peutOuvrirJustification` (qui garde la
        branche « le chef propriétaire lit son fil et ses fichiers »).
      - `services/referent.service.ts` : `ReferentService.chargerDossier({ acteur, chefId, etapeId, type })`
        **seule** entrée vers les données d'un dossier (`getRevision` n'est plus exportée) ; le droit est
        vérifié **avant** tout chargement, et le type attendu (`ETAPE2` dans l'espace Référent,
        `ETAPE3` en Commission et Coordination) aussi. `getDashboard(etapeId)` ne calcule plus
        `peutEvaluer` : la page le lit dans `droitsSurEtape`.
      - `services/etape.service.ts` : `validerEtape2` / `validerEtape3` sur une partie commune
        (module-level, sans copie) ; chacune refuse une étape de l'autre type.
        `actions/etape/etape.actions.ts` : `validerEtape2` / `validerEtape3`, passées en prop à
        `RevisionClient` → `ValidationFinaleButton` (aucune fonction d'aiguillage).
      - `lib/auth-guards.ts` ne garde que `authorizeRole` et `exigerRole` (plus de Prisma) ; les 4
        layouts sont un seul `exigerRole` ; `discussion.actions.ts`, `etape.actions.ts`,
        `(app)/layout.tsx`, `(dashboard)/page.tsx` et `api/files/[id]/route.ts` n'écrivent plus
        `"role" in user`.
      - `FILTRE_ETAPES_PAR_ASSIGNATION` sort de `lib/` vers `services/etape-filtres.service.ts`.
      - Décisions du 30/11/2026 (voir plus bas) : `lib/roles.ts` gagne `refusChangementRole`,
        `peutGererAdministration`, `estReferentDOffice` (puis `lib/changement-role.ts`, voir plus bas) ; `services/user.service.ts` (`updateRole`) et
        `services/assignation.service.ts` (`assign`, `remove`) prennent l’acteur et refusent avec un motif ;
        `services/acces.service.ts` gagne `etapesSuivies`, appelée par `lib/auth-server.ts`.
      - Tests : `test/cas-droits-etape.ts` porte les lignes 1 à 14 et 17 de l'ADR **une seule fois** ;
        `lib/roles.test.ts`, `services/acces.service.test.ts` et `referent.service.test.ts`
        (`chargerDossier`) les rejouent à leur niveau ; étape inexistante et chef inexistant refusés ;
        la Commission ne peut pas ouvrir une Étape 2. Les lignes 18 à 20 (destinataires) sont dans le
        nouveau `services/notification.service.test.ts` : elles **doivent survivre au découpage de la
        zone 3**.

      **Écarts au plan, avec leur raison.**
      - `chargerDossier` est dans `referent.service.ts`, pas dans `acces.service.ts` : il charge via
        `EtapeService` (`estDossierComplet`, `estValideePourChef`), qui a besoin de `droitsSurEtape`
        pour `validerEtape2/3` ; dans `acces.service` il aurait fermé un cycle d'imports. Zone 4 (carte D) :
        il suivra le module « Dossier ».
      - `droitsSurEtape` ne renvoie pas `suit` mais `type` ; « suit l'étape » est
        `droitsSurEtapeDeType(acteur, etapeId, "ETAPE2").peutOuvrir`, appelé par la page du tableau de
        bord **et** par `chargerDossier` : les deux ne peuvent pas diverger.
      - `FILTRE_ETAPES_PAR_ASSIGNATION` est dans `etape-filtres.service.ts`, pas dans `acces.service.ts` :
        une constante placée dans le module qu'un test mocke en entier disparaît (raison de l'existence
        de ce fichier, zone 0). `etapeSeGereParAssignation` reste pure dans `lib/roles.ts`.

      **Relecture (`relecteur-qualite`) : un GRAVE, quatre MOYEN, tous corrigés.**
      - GRAVE : `ReferentValidationModal` recopiait côté client « pas son propre travail » sans
        l'exception admin, donc le bouton « Valider » restait caché à l'admin alors que le service
        l'accepte. Le droit vient maintenant du serveur : `peutTraiterSonPropreDossier(role)`
        (`lib/roles.ts`, que `peutTraiterDossierDe` appelle aussi) est calculé par les 4 pages et
        descend dans `DiscussionViewer.peutTraiterSonPropreDossier`, qui remplace `DiscussionViewer.role`.
      - MOYEN : `DiscussionThread` ne décide plus d'un droit par le rôle (`peutValider` obligatoire,
        repli sur `estEncadrant` supprimé) ; `discussion.service` n'envoie plus au navigateur la ligne
        `User` complète des auteurs ni la ligne `Fichier` complète (`MESSAGE_FIL_INCLUDE`, règle 10) ;
        le contrôle du tableau de bord référent passe par `droitsSurEtapeDeType` ; le test de
        `chargerDossier` vérifie aussi la colonne « valider » et les Jalons pour les deux types.
      - MINEUR corrigés : `TypeEtapeAObtenir` n'existe plus qu'une fois (`lib/roles.ts`), tests de
        refus qui vérifient le **motif**, étape inexistante et admin sur son propre dossier couverts pour
        `validerEtape2/3`, `lireDossier` et `verifierValidation` découpés.
      - MINEUR laissés : `tenterValidation` (34 lignes) dépasse le seuil comme `validerJalon` (même
        forme try/catch) ; le texte au chef « validée par votre référent / le Coordinateur National » reste
        celui d'avant même quand un admin valide (gabarits de notification : zone 3) ; `DiscussionService`
        reçoit encore `viewerId` / `viewerRole` plutôt qu'un `Acteur` (31 tests à réécrire, zone 3 qui
        recoupe ce service) ; `verifierValidation` relit l'étape en parallèle de `droitsSurEtape` (une
        lecture de plus sur une écriture rare) ; la fixture `notification.service.test.ts` ne porte que
        `niveau`, elle changera avec la zone 3.
      - **Règles à ajouter au guide (proposition, non appliquée)** : (1) un composant client ne décide
        jamais d'un droit, il reçoit un booléen calculé côté serveur ; (2) un test de refus vérifie le
        motif (le message), pas seulement `success === false`.

      **Changements visibles voulus par l'ADR-0001** (à vérifier à la main) : l'admin ouvre, évalue et
      valide une Étape 2 sans assignation ; il évalue en `/commission/evaluations` (fenêtre plus en
      lecture seule) et valide en `/coordination/dossier` ; ses compteurs « Évaluations » et
      « Validations » affichent le nombre réel ; il peut valider sa propre réalisation et sa propre
      étape. Un non-admin garde le refus de valider son propre travail.

      **Décisions qui s'appliquent aux zones suivantes.**
      - Les droits se lisent sur le **type** de l'étape ; `estNiveauEtape3` reste pour ce qui n'est pas
        un droit (liens, routage du suivi, formulation des notifications, `JustificationModal`,
        `competenceSoumiseAEvaluation`) : deux sens du mot « Étape 3 » subsistent hors des droits, à
        traiter en zones 3 et 4. Un Jalon de niveau 3 (Servir) n'a plus de dossier ouvrable.
      - `type Acteur = Pick<SessionUser, "id" | "role">` (`types/index.ts`) est la forme à passer aux
        services de droits : un `user` de `getUser()` convient tel quel.
      - Les textes de refus de l'Étape 3 nomment l'admin (« Seuls la commission Formation et un
        administrateur évaluent… »).
      - **Zone 3** : `NotificationService.getEvaluateursEtape` décide encore « Étape 3 » par le niveau
        (`estNiveauEtape3`). **Zone 7** : `AppClientLayout` reçoit encore l'objet Prisma `User`
        complet (hors périmètre de la zone) ; `SessionUser.etapesReferent` reste facultatif.

      **`npm run check`, règle de la zone : aucune erreur nouvelle.** `tsc` OK ; ESLint 19 erreurs
      (les mêmes, zones 2, 3, 4 et 7) et 90 avertissements (96 au départ) ; Knip 7 (inchangé) ; Vitest
      384 → 629 tests verts ; `next build` OK.

      **Décisions du 30/11/2026, prises après la relecture et appliquées dans la zone.**
      1. **Rôles et assignations** → [ADR-0005](./adr/0005-qui-change-les-roles-et-les-assignations.md).
         Seul `ADMIN` change un rôle sans restriction ; `COMMISSION_FORMATION` ne fait que `CHEF` ↔
         `REFERENT` (jamais `ADMIN`, `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL`, jamais son propre
         rôle) et assigne / retire des référents ; `COORDINATEUR_NATIONAL` ne change aucun rôle et
         n'assigne pas. Appliqué côté serveur : `refusChangementRole` (`lib/changement-role.ts`) et `peutGererAdministration`
         (`lib/roles.ts`), `UserService.updateRole({ acteur, userId, role })` (relit la cible en base),
         `AssignationService.assign / remove(acteur, …)`. Le garde d'accès à `/admin` reste
         `ROLES_ADMIN` : **les autres écrans de `/admin` encore ouverts à ces deux rôles attendent une
         décision page par page** (liste en annexe de l'ADR-0005).
      2. **Étapes suivies** → ADR-0001, lignes 21 à 23. `etapesSuivies(acteur)`
         (`services/acces.service.ts`, appelée par `getUser()`) donne à l'admin **toutes les Étapes 2**
         (liste du menu et périmètre de `/referent/suivi`) ; il ne reçoit toujours aucune notification
         (ligne 18, test existant). Jamais d'Étape 3 ni de Jalon dans cette liste : l'espace Référent ne
         les ouvre pas.
      3. **Personne n'évalue ni ne valide son propre dossier, sauf l'admin** → ADR-0001, ligne 15
         corrigée. Le prédicat `peutValiderDossierDe` devient `peutTraiterDossierDe` (il couvre aussi
         l'évaluation) et s'applique maintenant aussi à `annulerValidation` : un non-admin ne peut plus
         annuler la validation de son propre travail (nouveau refus, `MESSAGE_AUTO_EVALUATION_ANNULER`).
      4. **Guide** : deux règles ajoutées (§3.4, §5 et checklist §3.8) — un composant client ne décide
         jamais d'un droit ; un test de refus vérifie le motif. Écart connu consigné au §1 : le
         `ContextSwitcher` et `lib/vue.ts` lisent encore le rôle pour proposer les espaces (zone 7).

      **Seconde relecture (30/11/2026, après ces décisions) : aucun GRAVE ; MOYEN corrigés.**
      - `etapesSuivies` ne filtrait le type que pour l'admin : une ligne `EtapeReferent` sur l'Étape 3
        (l'ADR-0001 ligne 10 la prévoit) apparaissait dans le menu et dans `/referent/suivi`. La requête
        filtre maintenant `FILTRE_ETAPES_PAR_ASSIGNATION` et ordonne par étape ; un test verrouille le
        `where`. **À vérifier en base de production avant le déploiement** :
        `SELECT er.referentId, e.type, e.name FROM etape_referents er JOIN etapes e ON e.id = er.etapeId
        WHERE e.type <> 'ETAPE2';` (ces lignes n'ont plus d'effet dans les menus ; elles comptent encore
        comme destinataires, voir plus bas).
      - Tests : titres préfixés « ligne N : » pour les lignes 15, 16, 21 à 23 de l'ADR-0001 et toutes
        celles de l'ADR-0005, motifs comparés à des constantes (`MESSAGE_UTILISATEUR_INTROUVABLE`,
        `MESSAGE_ETAPE_SANS_ASSIGNATION`, `MESSAGE_ETAPE_VALIDEE`, `MESSAGE_AUTO_VALIDATION`…), cas ajoutés :
        un service-niveau pour les lignes 11, 13, 14 (tout acteur) et 18 (retirer), l'annulation de sa
        propre validation par la commission sur l'Étape 3, l'ouverture de son propre dossier par un
        référent, et `lib/auth-server.test.ts` (`getUser` appelle `etapesSuivies`).
      - `refusDeValidation` redevient une fonction pure (le contrôle du dossier complet est revenu dans
        `verifierValidation`) ; l'action d'assignation nomme son aide `autoriserDemande` et renvoie
        `{ success, error }` comme le reste du projet ; le champ du viewer s'appelle comme le prédicat,
        `peutTraiterSonPropreDossier`, et n'est plus calculé pour le chef, qui ne le lit pas.
      - `test/cas-droits-etape.ts` expose des **paires `[libellé, cas]`** : avec `"$libelle"`, Vitest
        tronque le titre à 40 caractères et plusieurs lignes de l'ADR portaient le même titre ; avec
        `"%s"`, chaque test a le titre exact de sa ligne.
      - **Laissés** : `ReferentValidationModal` compare encore `justification.chefId` à `viewer.id` dans
        le navigateur (consigné au §1 du guide, zone 7 : le droit par ligne doit être calculé côté
        serveur) ; les messages disent tantôt « travail », tantôt « étape », là où le glossaire dit
        « dossier » ; `SessionUser.etapesReferent` garde son nom alors qu'il contient les « Étapes suivies »
        (renommage à faire en zone 7, vocabulaire).
      - **Règles à ajouter au guide (proposition, non appliquée)** : un invariant d'ADR (« jamais l'Étape
        3 ») se pose dans la requête et dans un test, pas dans le fait que les écritures le respectent ;
        un droit qui dépend de la ligne se calcule côté serveur, ligne par ligne ; une Server Action qui
        extrait `authorizeRole` + `safeParse` dans une aide la nomme pour ce qu'elle fait.

      **Décisions du 30/11/2026, seconde série (ADR-0005, mis à jour).**
      1. **Écrans de `/admin`** : tableau de bord en lecture pour la Commission et le Coordinateur ;
         utilisateurs, étapes et objectifs, assignations, formations pour la Commission (et l'admin)
         seulement. Appliqué dans les pages (`exigerRole(...ROLES_GESTION_ADMIN)`), les 12 actions
         (`authorizeRole(...ROLES_GESTION_ADMIN)`) et la barre latérale (`adminLectureSidebarItems` pour le
         Coordinateur). `ROLES_ADMIN` ne garde que l'accès au layout et au tableau de bord (et le compteur « Admins »). Tests : pages
         appelées avec une session simulée (`admin/droits.pages.test.ts`), actions
         (`admin/_actions/droits.actions.test.ts`), vérifiés par mutation (relâcher une garde fait échouer
         cinq tests).
      2. **Aucun admin ne change son propre rôle, et aucun changement ne laisse zéro `ADMIN`** :
         `refusChangementRole` reçoit `nombreAdmins`, compté dans la transaction de `updateRole`
         (isolation `Serializable`).
      3. **Retirer le rôle de référent retire ses assignations**, dans la même transaction. La note de mise
         en ligne (zone 0) gagne deux requêtes (points 5 et 6) : les non-référents qui ont encore des
         assignations, et les assignations sur une étape qui n'est pas une Étape 2.
      4. **Menu de rôle** de `/admin/users` : `rolesDonnables` est calculé côté serveur pour chaque
         utilisateur (`UserService.listForAdmin(acteur)`), l'écran n'affiche que ces rôles et masque le
         bouton « modifier » quand il n'y en a aucun.
      5. **Garde-fou** : `ObjectifService.remove` refuse de supprimer un objectif qui a des justifications
         (tous les rôles), dans une transaction `Serializable`. Il n'existe aucune suppression d'étape.
         La contrainte `onDelete: Restrict` en base a été ajoutée dans la série suivante (voir plus bas).
      6. **`docs/evolution-referentiel.md`** créé et ajouté au README : la fonctionnalité future, sans zone
         dans ce refacto.
      7. **ADR-0001** : sections « Qui peut lire le fil d'une justification » (lignes 24 à 31) et « Quels
         champs sont masqués, et pour qui » (lignes 32 à 35), **à valider** ; les autres tests sans ligne
         d'ADR sont assumés comme tests d'implémentation. Tests ajoutés : ligne 12 (valider) et ligne 17
         (`validerEtape2` / `validerEtape3` refusent un Jalon, pour chaque rôle).
      8. **Guide** : une règle ajoutée, « un invariant d'ADR se vérifie dans la requête et dans un test ».
      - `lib/roles.ts` dépassait 250 lignes : la règle de changement de rôle (messages,
        `refusChangementRole`, `rolesDonnables`) est dans `lib/changement-role.ts` (+ test).
        `peutGererAssignations` et `ROLES_GESTION_ASSIGNATIONS` deviennent `peutGererAdministration` et
        `ROLES_GESTION_ADMIN` : une seule règle pour tout `/admin` sauf le tableau de bord.

      **Relecture de cette série (`relecteur-qualite`) : aucun GRAVE ; quatre MOYEN corrigés.** Le texte de
      confirmation d'une suppression d'objectif annonçait encore l'ancien effacement en cascade (il dit
      maintenant que c'est impossible quand des chefs ont déposé) ; `docs/etape-3-profils.md` contredisait
      l'ADR-0005 (tableau et paragraphe réécrits) ; le test de l'ADR-0001 ligne 32 compare le `select` à un
      littéral complet ; le tableau de bord a un test de ses accès rapides (vérifié par mutation). Aussi :
      changer un rôle en **le même** est refusé pour tous (`MESSAGE_REFUS_ROLE_INCHANGE`, donc `rolesDonnables`
      n'a plus son propre filtre, et un test vérifie qu'il dit toujours la même chose que le serveur),
      `rolesDonnables` vient de `Object.values(UserRole)`, le menu de rôle valide dès le choix, les tests
      « même transaction » passent un `tx` distinct du client global, les tests d'actions utilisent des
      entrées valides et vérifient que le service est appelé, les boucles par rôle sont des `it.each`, et
      **chaque titre de test cite son ADR** (« ADR-0001 ligne N », « ADR-0005 ligne N ») puisque les deux
      ADR numérotent leurs lignes. `updateUserRole` revalide aussi `/admin/assignations` et le tableau
      de bord.
      - **Laissés** : `MESSAGE_REFUS_ASSIGNATION` reste dans `lib/roles.ts` (il parle d'assignation, pas de
        changement de rôle) ; les trois règles de guide supplémentaires proposées par le relecteur
        (test « même transaction » avec `tx` distinct, titre qui cite l'ADR, texte d'écran cherché par
        `grep` quand une règle change) ne sont pas ajoutées, par décision du 30/11/2026 ; un deadlock de
        la transaction `Serializable` tombe dans le message générique « Échec de la mise à jour du rôle »,
        sans nouvelle tentative.

      **Décisions du 30/11/2026, troisième série.** ADR-0001 lignes 24 à 35 **validées** (l'email du chef
      visible dans le dossier est voulu : le référent contacte le chef qu'il accompagne). Le refus d'un
      changement vers le même rôle est validé, ainsi que les titres de tests qui citent leur ADR. **`AssignationService.assign` refuse une
      personne qui n'est pas un encadrant** (`MESSAGE_ASSIGNE_NON_ENCADRANT`) ou inconnue : c'est un droit,
      traité en zone 1 et non en zone 3 (ADR-0005, lignes 39 à 41). **Contrainte `onDelete: Restrict`**
      entre justification et objectif, par une migration écrite à la main
      (`20261130140000_justification_objectif_restrict`) : appliquée sur la base locale, `migrate diff`
      répond « empty migration », la chaîne complète des 26 migrations s'applique sur une base vierge, et
      le seed fonctionne sur une base vierge **et** sur une base qui contient déjà une justification
      (il vide les justifications avant les objectifs). Le test d'intégration
      (`lib/contraintes-schema.integration.test.ts`, ADR-0005 ligne 42) crée une étape, un objectif, un chef et
      une justification dans une transaction, vérifie que la suppression de l'objectif, puis celle de l'étape,
      échoue avec `P2003`, puis annule ; **vérifié par mutation** (sous `CASCADE` il échoue, sous
      `RESTRICT` il passe). Il ne tourne que si `DATABASE_URL` désigne `localhost` ou `127.0.0.1`, et saute
      si la base est injoignable (vérifié : hôte distant, port fermé). `AssignationService.assign` lit le rôle
      et crée l'assignation dans une transaction `Serializable`, et son ordre de refus (droit, étape,
      personne) est testé. La note de mise en ligne gagne les points 7 à 9.

      **Décisions du 30/11/2026, quatrième série.** La Commission **peut être référente d'une Étape 2, y
      compris en s'assignant elle-même** (ADR-0005, lignes 43 et 44, avec leurs tests) ; elle ne peut
      toujours ni évaluer ni valider son propre dossier (ADR-0001, ligne 15). `CLAUDE.md`, section
      « Commandes », dit que `npm test` et `npm run check` écrivent dans la base locale (transaction
      annulée) et que les tests d'intégration ne tournent que si elle est démarrée. **Un saut du test
      d'intégration est toujours affiché avec sa raison** (`IGNORÉ : …`, sans identifiant de connexion) :
      `vitest.config.ts` fixe `reporters: ["default"]`, parce que le reporter automatique des environnements
      d'agent n'imprime pas les messages des tests ignorés (vérifié : sans cela le saut était silencieux).
      La CI est inscrite en zone 7.

      **Restent ouverts.** (a) Les assignations déjà en base d'un non-référent ou sur une autre étape qu'une
      Étape 2 sont à nettoyer à la main (requêtes de la note de mise en ligne). (b) Le compteur « Admins »
      du tableau de bord compte encore `ADMIN`, `COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL`
      (`ROLES_ADMIN`) : libellé trompeur, à revoir en zone 7. (c) Le test d'intégration ne tourne qu'au `npm run check` d'un poste de développement qui a une base
      locale : la CI (`.github/workflows/docker.yml`) ne lance aucun test, donc la contrainte n'y est pas
      vérifiée ; la CI est reportée en **zone 7**, à coordonner avec la personne qui gère le déploiement.

---

## Zone 2 — Socle UI

**Objectif** : toutes les pages se ressemblent, et le « réinitialiser le formulaire à l'ouverture »
est corrigé **une fois** au lieu de cinq.

### Décision à prendre en ouvrant la zone (point 3 « à arbitrer » de l'audit §7)

Proposition : **trois composants petits plutôt qu'un gros paramétré** —
`PageEnveloppe` (marges, largeur, `<main>`), `PageEntete` (le `<h1>` + sous-titre + emplacement
d'action) et `EtatVide` (icône, texte, action facultative) dans `components/ui/` (exportés par
`index.ts`). Raison : §3.3 « pas de booléen qui change le comportement » et §« Simple avant malin » —
une enveloppe unique prendrait un argument par variation d'écran. Plus `ListeAdmin` dans
`components/admin/` pour la structure répétée par les 4 pages de liste.

### Fichiers concernés

- À créer : `components/ui/page-enveloppe.tsx`, `components/ui/page-entete.tsx`,
  `components/ui/etat-vide.tsx` (+ export dans `components/ui/index.ts`),
  `components/admin/ListeAdmin.tsx`.
- Titres à unifier (audit §4.5) : `(dashboard)/page.tsx`, `progression/page.tsx`,
  `formation/page.tsx` (les trois en `<h4 className="text-3xl font-extrabold">` → **un `<h1>`**,
  c'est aussi un défaut d'accessibilité : ces trois pages du chef n'ont pas de `<h1>`),
  `(compte)/profil/ClientPage.tsx`, `(compte)/signaler-un-bug/ClientPage.tsx`, les 4
  `admin/*/ClientPage.tsx` et `admin/dashboard/page.tsx`.
- États vides écrits à la main dans **18 fichiers** (« Aucun… » / « Aucune… ») + les blocs
  `flex h-full items-center justify-center` de `referent/dashboard/page.tsx` (deux fois) et ailleurs.
  `components/analyse/EmptyChart.tsx` est le seul composant existant : il devient un cas particulier
  d'`EtatVide` ou l'utilise.
- Les 4 listes d'admin (`users`, `etapes`, `assignations`, `formations`) : `useState(isModalOpen)` +
  titre + bouton « Nouveau » + `AdminDataTable` + modale, répété quatre fois.
- `error.tsx` de segment (il n'existe qu'à la racine) pour `(dashboard)`, `(referent)`, `admin`,
  `commission`, `coordination` ; `loading.tsx` n'existe que dans `(dashboard)` et `(referent)`.
- `components/admin/FormModal.tsx` + `components/admin/useSoumissionModal.ts` : la correction
  `set-state-in-effect` par une **`key` sur le composant** (§5 « Effets ») — une seule correction qui
  couvre `AssignationModal:50`, `EtapeModal:106`, `FormationModal`, `UserModal` et
  `admin/etapes/_components/ObjectifModal`.
- Chemins d'import des Server Actions de l'admin : `../../_actions/...` → `@/app/(app)/admin/_actions/...`
  (audit §4.6, 6 fichiers).
- `next.config.ts:6` : `'standalone'` → `"standalone"` (seul écart Prettier du projet).

### Écarts au guide corrigés

§4 dernier point (« toutes les pages se ressemblent »), §5 « Accessibilité » (le `<h1>` manquant),
§5 « Effets » (la `key` au lieu du `setState` dans un effet), §3.5 (`error.tsx` de segment),
§3.6 (cohérence de forme et des imports), §« Un ensemble de classes répété trois fois devient un
composant ».

### Fonctionnalités concernées

§1.7 (état vide des formations), §3.3 (« sans données, les graphiques affichent un état vide
explicite »), §5.2 (erreur affichée dans la modale via `FormModal`), §6 « États vides », §6 « Mobile ».

### Bugs à corriger dans cette zone

1. **Réinitialisation des modales d'admin** (`react-hooks/set-state-in-effect`, 5 modales) : l'effet
   qui remet le formulaire à l'état du formulaire ouvert est un `setState` dérivé de props. Test
   d'abord : ouvrir la modale sur une ligne A, fermer, ouvrir sur une ligne B — les valeurs de A ne
   doivent pas rester affichées.

Les deux `ObjectifModal.tsx` homonymes (admin / dashboard) sont **renommés** ici pour lever la
confusion (audit §4.6) : ce ne sont pas des doublons, seulement des noms trompeurs.

- [x] Zone 2 terminée — code et tests faits le 30/11/2026 ; **passe manuelle faite, tout est
      conforme** (règle 9 : les cases « Modales d'admin », « Titres de page » et « Page en erreur » de
      `docs/fonctionnalites.md` §6, plus §1.7, §5.2 à 5.6 et « Mobile »).

      ✅ Fait — **Quoi.** Toutes les pages partagent le même socle : un titre, une enveloppe, un état
      vide, une page d'erreur ; les modales d'admin n'ont plus d'effet qui recopie des props dans le
      state ; l'`ObjectifModal` du chef n'a plus de homonyme.

      **Où.**
      - `components/ui/` (nouveau, exportés par `index.ts`) : `page-enveloppe.tsx` (`PageEnveloppe`, gabarits
        `standard` / `compte`), `page-entete.tsx` (`PageEntete`, un seul `<h1>` en `text-3xl
        font-extrabold` ; `CLASSES_TITRE_PAGE`, `CLASSES_MASQUE_SUR_MOBILE`) + `page-entete.test.ts`,
        `etat-vide.tsx` (`EtatVide`, variantes `centre` / `cadre`), `erreur-page.tsx` (`ErreurPage`).
      - `lib/ouverture-modal.ts` (+ test) : l'état d'une modale (`cible`, `estOuverte`, `cle`) en
        fonctions pures ; `components/admin/useOuvertureModal.ts` : le hook qui les branche.
      - Les 5 `ClientPage` d'admin (`users`, `etapes`, `etapes/[id]`, `assignations`, `formations`)
        utilisent le hook et posent `key={modale.cle}` ; les 4 modales à effet (`FormationModal`,
        `EtapeModal`, `ObjectifModal` admin, `AssignationModal`) reçoivent leurs valeurs par
        `useForm({ defaultValues })` ou un initialiseur de `useState` ; `UserModal` n'avait pas d'effet.
      - Titres : `(dashboard)/page.tsx`, `progression`, `formation`, `profil`, `signaler-un-bug`, les
        4 listes d'admin, la fiche d'étape, `admin/dashboard`, `SuiviValidations`,
        `ReferentDashboardClient` ; `RevisionClient` garde son en-tête de fiche (retour + puce + carte
        du chef) mais prend `CLASSES_TITRE_PAGE`.
      - États vides (`EtatVide`) : `formation/ClientPage` (chef), `admin/formations`, les deux messages
        de `referent/dashboard/page.tsx`, `JustificationsPanel`, `ChefsAReviserList`, `MessageList`,
        `NotificationPanel`, `ClassementChart` (`EmptyChart.tsx` supprimé : `messageVide` devient
        obligatoire), `Historique`, « Aucun objectif ajouté » d'`EtapeModal`.
      - `app/(app)/error.tsx` (nouveau) et `app/error.tsx`, tous deux sur `ErreurPage`.
      - `(dashboard)/…/panels/ObjectifModal.tsx` → `JustificationModal.tsx` ; imports des actions
        d'admin en `@/app/(app)/admin/_actions/…` (7 fichiers) ; `next.config.ts` (guillemets).

      **Écarts au plan, avec leur raison.**
      - **Pas de `ListeAdmin`.** Le plan disait que les 4 listes répètent « titre + Nouveau +
        `AdminDataTable` + modale » : faux, seule `etapes` a cette forme (`users` n'a pas de « Nouveau »,
        `assignations` et `formations` n'ont pas de tableau). Ce qui se répète vraiment, c'est l'état de la
        modale (cible, ouverte, remise à zéro du formulaire) : c'est `useOuvertureModal`, utilisé 5 fois
        (§2 « deux usages réels »).
      - **Un seul `app/(app)/error.tsx` au lieu de cinq.** Il couvre aussi `(compte)`, que la liste des
        cinq oubliait, avec un fichier de moins ; la barre latérale reste affichée.
      - **`PageEnveloppe` n'est pas un `<main>`** (le plan le disait) : `AppClientLayout` en a déjà un,
        on aurait imbriqué deux `<main>`. C'est un `div` (largeur et espacement).
      - **`EtatVide` n'a pas d'emplacement « action »** : aucun des états vides n'en porte.
      - **Seul l'`ObjectifModal` du chef est renommé** (`JustificationModal`) : celui de l'admin suit le
        nommage de ses quatre voisines (`EtapeModal`, `FormationModal`, `UserModal`, `AssignationModal`),
        et un seul renommage lève l'homonymie. Les docs historiques (`audit-qualite.md`,
        `retours-utilisateurs.md`, `refacto-code-propre.md`, `nettoyage-code.md`) gardent l'ancien nom.
      - Pas de `loading.tsx` ajouté aux segments `admin`, `commission` et `coordination` : cela change la
        navigation, et le plan ne demandait que `error.tsx`. Les deux `loading.tsx` existants restent
        identiques entre eux.
      - **`retry` au lieu de `reset`** dans les deux `error.tsx` : la doc de Next 16.3
        (`error.md`) recommande `retry()`, qui re-récupère les données du serveur, alors que `reset()`
        ne fait que re-rendre. Avec `reset`, « Réessayer » ne pouvait pas réparer une erreur de
        chargement côté serveur.

      **Le bug de la zone (règle 2), et pourquoi il n'a pas de test qui échoue.** Aucun composant ne
      peut être rendu dans un test (règle 9), donc « ouvrir A, fermer, ouvrir B » ne peut pas être
      rejoué. Ce qui a été fait à la place : (1) le signal qui échouait avant — les deux erreurs
      `react-hooks/set-state-in-effect` d'`AssignationModal` (l. 50) et d'`EtapeModal` (l. 106) —
      disparaît (ESLint 19 → 17 erreurs) ; (2) la règle qui garantit la correction est extraite en
      fonctions pures et testée (`lib/ouverture-modal.test.ts` : une clé neuve à chaque ouverture, y
      compris sur la même ligne ; A puis B change la clé ; fermer garde la cible et la clé, donc le titre
      ne passe pas de « Modifier » à « Créer » pendant l'animation de sortie) ; (3) la passe manuelle
      (cases « Modales d'admin », `fonctionnalites.md` §6). Les trois autres modales (`FormationModal`,
      `ObjectifModal`, `UserModal`) n'étaient pas signalées par ESLint (un `reset()` d'react-hook-form
      n'est pas vu comme un `setState`) mais avaient le même schéma : un effet remet le formulaire à l'état
      voulu **après** le rendu. Le formulaire est maintenant juste dès le premier rendu (non vérifié dans
      un navigateur : c'est ce que la passe manuelle regarde).

      **Décisions qui s'appliquent aux zones suivantes.**
      - Une nouvelle page s'écrit `PageEnveloppe` + `PageEntete` (+ `EtatVide` pour la liste vide). La
        taille des titres se change à un seul endroit : `CLASSES_TITRE_PAGE`.
      - Un titre masqué sur téléphone prend `CLASSES_MASQUE_SUR_MOBILE` (`sr-only md:not-sr-only`) : il
        reste lu par les lecteurs d'écran. **Ne jamais poser de marge sur cet élément** :
        `md:not-sr-only` fait `margin: 0` et écrase `mb-6` (trouvé par la relecture) ; la marge va sur un
        conteneur (`md:mb-6`).
      - Une modale de formulaire s'ouvre par `useOuvertureModal`, reçoit `key={modale.cle}`, tire ses
        valeurs de `useForm({ defaultValues })` ou d'un initialiseur de `useState` (jamais d'un `reset`
        dans un effet), et fermer ne vide pas la cible. **Zone 4** : `JustificationModal` (chef) a
        encore son `set-state-in-effect` (l. 65) : même remède.
      - Un composant d'affichage se teste en environnement `node` par `renderToStaticMarkup` +
        `createElement` dans un `.test.ts` (modèle : `page-entete.test.ts`).
      - `ErreurPage` garde un `useEffect` qui journalise l'erreur, sans cleanup : c'est la reprise de
        l'existant et le motif de la doc de Next, à ajouter aux exceptions du guide si on le garde.
      - Triage des « Aucun… » : seuls les états vides de page ou de section passent à `EtatVide`. Restent
        tels quels les `emptyContent` des tableaux HeroUI (`AdminDataTable`, `ARemettre`, `JournalTable`) et
        les replis de champ (« Aucun groupe renseigné », « Aucun contenu textuel. », « Aucune image »,
        « Aucun référent assigné »).

      **Relecture (`relecteur-qualite`) : aucun GRAVE ; trois MOYEN corrigés.** (1) `mb-6` écrasé sur les
      dashboards référent, commission et coordination (voir ci-dessus). (2) La case de test d'`error.tsx`
      disait d'arrêter la base : le layout lit la session, donc l'erreur tombe sur `app/error.tsx` en plein
      écran ; la case décrit maintenant un `throw` dans une page. (3) La fiche d'étape
      (`admin/etapes/[id]`) n'avait aucun `<h1>` : `PageEntete titre={nom de l'étape}` au-dessus des
      blocs, le fil d'Ariane reste. MINEUR corrigés : `useCallback` retiré de `users/ClientPage` (nouvel
      avertissement `exhaustive-deps`) ; la classe de masquage mobile est une constante nommée, testée.
      **Laissés, avec leur raison :** `valeursDe()` dans `EtapeModal` contre un ternaire en ligne dans
      `ObjectifModal` (deux formes pour la même chose, mais `EtapeModal` a deux jeux de valeurs et il est
      en zone 7) ; la variable `modale` (français) à côté de `ouvrirModal` / `FormModal` : le mot « Modal »
      est celui des noms de composants existants.

      **Changements visibles voulus, à vérifier à la main** (règle 1 : ce sont les conséquences de
      l'unification, pas des bugs) : tous les titres passent en `text-3xl font-extrabold` (les pages d'admin,
      de suivi et des dashboards encadrants grandissent, celles du chef ne bougent pas) ; `profil` passe de
      `max-w-2xl` à `max-w-3xl` ; les pages d'admin passent de `gap-4` à `gap-6` ; sur `/admin/formations`,
      « Nouvelle formation » passe de sous le titre à sa droite, comme « Nouvelle Étape » ; la fiche d'une
      étape gagne un titre (le nom de l'étape) ;
      l'état vide du graphique n'a plus de hauteur fixe (`h-40`) et se dessine en cadre pointillé ; le
      panneau plein d'`Historique` vide devient un cadre pointillé ; l'icône de « Aucune notification »
      passe de `text-6xl` à `text-3xl` ; les messages vides du référent passent de `text-lg` à `text-sm` ;
      les modales d'utilisateur et d'assignation s'animent maintenant à la fermeture (elles étaient
      démontées sur le coup) ; « Réessayer » recharge réellement la page ; une erreur de page garde la
      barre latérale.

      **`npm run check`, règle de la zone : aucune erreur nouvelle.** `tsc` OK ; ESLint **17 erreurs**
      (19 au départ : les deux `set-state-in-effect` de modales ont disparu ; les 17 restantes relèvent des
      zones 4, 5 et 7) et 89 avertissements (90 au départ) ; Knip 7 (inchangé) ; Vitest 732 tests verts
      (+ 10 : `ouverture-modal`, `page-entete`) ; `next build` OK.

      **`GUIDE-CODE-PROPRE.md` mis à jour dès la zone 2** (décision du 30/11/2026 : les zones 3 à 6
      doivent déjà savoir qu'il faut utiliser le socle). §1 : quatre lignes dans « Le code à imiter » (page,
      modale d'un formulaire d'admin, page d'erreur, test d'un composant d'affichage) et une ligne
      d'« Écarts connus » (restes du socle UI). §3.8 : une case de relecture. §4 : la règle « toutes les pages
      se ressemblent » nomme les composants. §5 : « Formulaires » (ouverture et `key` d'une modale), « Effets »
      (modèle de la `key`, exception de la journalisation d'`ErreurPage`), « Pages » (nouvelle puce : enveloppe,
      titre, état vide, titre masqué sur mobile sans marge, `ErreurPage` et `retry`), « Tests » (composant
      d'affichage par `renderToStaticMarkup`). §6 : rien à changer, aucune configuration d'outil n'a bougé ;
      l'exception de la journalisation est une règle de code (§5), pas une exception de configuration.

---

## Zone 3 — Notifications et email (cartes A et B)

**Objectif** : l'envoi d'email a un *seam*, `NotificationService` devient trois interfaces, et 738
lignes aujourd'hui non testées entrent dans les tests. C'est la zone la plus lourde : à découper en
**3a (carte A, le *seam* d'envoi)** et **3b (carte B, le découpage de Notification)** si une session
n'y suffit pas.

### Questions métier — faites le 01/12/2026

- [x] **Séance de questions métier faite** (`/grill-with-docs`)

Les cinq questions sont tranchées, et la séance a fait remonter quatre points. Tout est consigné dans
l'[ADR-0006](./adr/0006-prevenir-sans-faire-echouer-le-travail.md) :

1. **Un échec de notification ne fait jamais échouer l'action.** Il est attrapé dans l'interface de
   notification et journalisé ; l'action renvoie `{ success: true }`. Un seul comportement pour les six
   évènements, et aussi pour le marquage « traitée » et la suppression « retirée », qui s'exécutent eux
   aussi après le commit.
2. **Notification et email partent ensemble pour les évènements qui appellent quelqu'un à agir**
   (justification soumise, dossier à valider, message du chef).
3. **Le chef reçoit un email pour ses trois évènements** (message d'un évaluateur, objectif validé,
   étape validée). L'étape validée n'en avait pas : c'est un gabarit nouveau.
4. **Un email par évènement et par destinataire, sans résumé** (le fil de la boîte mail se construit
   par justification, et l'app n'a ni tâche planifiée ni file d'attente).
5. **« Traitée » marque lue chez les autres évaluateurs, « retirée » supprime** : deux comportements
   gardés distincts, avec leur nom et leur test.

Les quatre points :

- **Six évènements, pas cinq** : l'étape validée (`ETAPE_COMPLETE`) ne passe pas par `EmailService`.
- **Le texte de l'étape validée ne promet plus l'écusson** : la Remise a lieu une fois par an, au
  weekend partAGe. L'ancien « Vous pouvez coudre son écusson » (`etape.service.ts`) était faux.
- **« Traité par X » et un clic qui mène toujours quelque part** : le clic sur une notification
  d'évaluateur ne mène nulle part aujourd'hui. Décidé, **livré à part** (zone 3 bis).
- **Un seul Coordinateur National** : son absence n'est pas surveillée par l'alerte de l'ADR-0004,
  limite écrite dans l'ADR-0006.

« Une Étape 2 sans aucun référent assigné : qui est prévenu ? » est **déjà tranchée** par
l'[ADR-0004](./adr/0004-etape-sans-destinataire.md), écrit lors de la séance de la zone 1 : **aucun
destinataire de repli**, et le cas devient une alerte. Ce que cette zone doit livrer en plus :

- **Une alerte conditionnelle sur `/admin/dashboard`** qui liste les étapes dont la liste de
  destinataires est vide (Étape 2 sans référent, Étape 3 sans membre de la Commission), avec un lien
  vers `/admin/assignations`. Rien ne s'affiche quand il n'y a pas d'anomalie : une tuile à 0 en
  permanence apprend à ne plus la regarder. C'est **le seul ajout visible de cette zone**, assumé
  comme tel (règle 1).
- Elle appelle la **même fonction** que l'envoi (`evaluateurs(etapeId)`), donc l'écran et la
  notification ne peuvent pas divergir : c'est le **deuxième appelant** de l'interface extraite par la
  carte B, et la preuve que la coupure est au bon endroit. Les 5 cas de test sont dans l'ADR-0004.

### Changements visibles voulus (règle 1), à vérifier à la main

1. **L'alerte de `/admin/dashboard`** (ADR-0004).
2. **Un échec de notification ne fait plus échouer l'action**, pour les six évènements : plus de
   « Erreur serveur » quand le travail est enregistré, et le message du chef n'est plus posté deux fois
   (bug n°1 ci-dessous).
3. **Un email part au chef quand son étape est validée** (gabarit nouveau dans `lib/email-templates.ts`).
4. **Le texte de l'étape validée**, notification **et** email, sans « coudre son écusson » et sans
   nommer le valideur (texte exact dans l'ADR-0006).
5. **Sur une Étape 3, personne n'est assigné** : la Commission est prévenue d'office d'un dépôt à évaluer,
   le Coordinateur National d'un dossier prêt à valider, et une ligne d'assignation héritée n'est pas lue ;
   l'étape apparaît dans l'alerte si la Commission est vide (décisions du 01/12/2026).
6. **La tuile « Étapes sans référent » disparaît** du tableau de bord : l'alerte la remplace (décision du
   01/12/2026).

Les 26 cas de test de l'ADR-0006 : les lignes 1 à 18 et 26 sont de cette zone, les lignes 19 à 25 (et 25 bis, ajoutée ensuite) sont ceux
de la **zone 3 bis**.

**« Traité par X » et la destination des clics sont planifiés en zone 3 bis**, juste après celle-ci. Décidés
dans l'ADR-0006, volontairement non livrés ici : ils touchent l'écran du chef (`DashboardClient`,
`NotificationPanel`) et le chemin de lecture `getForUser`, que cette zone redécoupe.

### Fichiers concernés

- `services/email.service.ts` (174 lignes, pas de test), `lib/email-templates.ts` (199 lignes, pas de
  test), `services/notification.service.ts` (365 lignes, pas de test).
- Emplacements cibles : un *seam* `envoyer(destinataire, contenu)` avec deux adapters (SMTP
  nodemailer + `after()`, et un adapter en mémoire pour les tests) ; trois modules côté
  notifications — lecture & marquage, `evaluateurs(etapeId)`, rédaction `prevenir(evenement)`.
- Les 18 appels depuis 9 fichiers, dont `services/discussion.service.ts` et
  `services/justification.service.ts`, qui doivent **cesser de piloter les requêtes de Notification**
  dans leurs tests (`discussion.service.test.ts`, 781 lignes ; `justification.service.test.ts`, 485) :
  ils le mockent comme `etape.service.test.ts:16` le fait déjà.
- `actions/notification/notification.actions.ts`, `NotificationDrawer.tsx`, `NotificationPanel.tsx`
  pour la lecture d'écran.
- `services/notification.service.ts:30` : `DUREE_AFFICHAGE_NOTIFICATION_LUE_MS`, export mort signalé
  par Knip — supprimé ici.
- **`select` de cette zone** (règle 10) : `notification.service.ts:55` et `discussion.service.ts:421`.

### Écarts au guide corrigés

§2 et §3.4 (une interface = un sujet ; 14 méthodes pour quatre sujets), §3.5 (**un seul mode
d'erreur par interface** : aujourd'hui 2 méthodes d'envoi sur 5 attrapent, 3 laissent remonter),
§5 « Tests » (trois fichiers de taille sans `.test.ts`, les seuls du dépôt),
§4 « Configuration » (le *seam* n'est plus une variable d'environnement).

### ADR-0001 : droits et destinataires restent séparés

`getEvaluateursEtape` construit aujourd'hui **une seule liste** qui alimente à la fois
`notification.createMany` et l'envoi d'email. La séparation de l'ADR-0001 doit **survivre au
découpage** : les destinataires se construisent depuis les **assignations réelles** (+
`COMMISSION_FORMATION` sur l'Étape 3), jamais depuis le rôle. Un admin sans assignation ne reçoit **ni
notification ni email** même s'il peut tout ouvrir (lignes 18-20 de l'ADR, testées en zone 1 : ces tests
doivent rester verts à la fin de cette zone).

### Fonctionnalités concernées

§1.2 (notifications, compteur de non-lues, « tout marquer comme lu »), §1.4 (discussion), §2.1
(« ouvrir une justification marque comme lues les notifications qui la concernent »), §3.1 (compteur
d'évaluations), §4.1 (compteur de validations), §6 « Notifications », §6 « Emails ».

### Bugs à corriger dans cette zone

1. **Le message du chef peut être enregistré deux fois** (carte B). `discussion.service.ts:249`
   appelle `notifierMessageDuChef` **après** le commit du `$transaction` (l. 226-244) et **sans
   garde**, alors que cette méthode laisse remonter l'erreur. Une panne de notification renvoie
   « Erreur serveur » à l'utilisateur **alors que son message est enregistré** : il réécrit, il
   double. Test d'abord : un adapter de notification qui lève après un `postMessage` réussi doit
   quand même donner `{ success: true }`, et le message doit être présent une seule fois.
2. **Les 4 tests qui n'échouent que parce que `SMTP_HOST` est vide** (carte A). Test d'abord :
   `SMTP_HOST=smtp.invalid EMAIL_FROM=a@b.c npx vitest run src/services/discussion.service.test.ts`
   échoue aujourd'hui 4 fois sur 31 (« `after` was called outside a request scope »). Après la zone,
   la commande passe, et au moins un test vérifie le **contenu réellement envoyé** (sujet,
   `In-Reply-To`, destinataire) — ce qu'aucun test ne fait aujourd'hui.
3. **`ServiceResult` : les trois copies non discriminées** (carte H, dérive annexe) sont ramenées à
   l'union de `types/index.ts:52-54` : `ResultatEcritureWp`, `Resultat` et le type inline
   `{ success: boolean; error?: string }` sur la chaîne WordPress. Avec `success: boolean`, TypeScript
   ne garantit plus qu'`error` existe quand c'est faux. (Traité ici parce que ces copies vivent sur le
   chemin notification / WordPress ; si elles s'avèrent toutes du côté `wp-progression`, elles
   basculent en zone 6 — à noter alors ici.)

- [x] Zone 3 terminée — code et tests faits le 01/12/2026 ; **passe manuelle faite, tout est conforme** :
      soumission du chef sans erreur, alerte qui apparaît et disparaît correctement, chef qui soumet sans
      erreur sur une étape sans référent
      (règle 9 : les cases de `docs/fonctionnalites.md` §1.2, §2.3, §4.1, §5.1, §6 « Notifications » et
      « Emails », dont les deux nouvelles : « Alerte » et « Notification et email partent ensemble »).

      ✅ Fait — **Quoi.** L'envoi d'email a un *seam* ; `NotificationService` (14 méthodes,
      quatre sujets) devient quatre modules à un sujet chacun ; les six évènements partent par notification
      **et** par email ; un échec de notification ne fait plus jamais échouer l'action ; l'alerte de
      l'ADR-0004 existe sur `/admin/dashboard`.

      **Où.**
      - `services/email.service.ts` : n'est plus que l'adapter SMTP, **une** fonction
        `envoyerParSmtp(email)` (nodemailer + `after()`), au lieu de la classe à quatre méthodes. Le *seam*
        est le **paramètre** `envoyer` de `prevenir` (`EnvoyerEmail`, `types/index.ts`), SMTP par défaut ;
        l'adapter de test en mémoire est `test/boite-envoi-memoire.ts` (`creerBoiteEnvoi()`).
      - `lib/prevenir.ts` (nouveau, pur, + test) : `redigerAvis(evenement)` rédige, pour chacun des six
        évènements, la notification **et** l'email (texte, lien, `Message-ID` / `In-Reply-To` du fil) ;
        `identifiantDe(evenement)`. `lib/email-templates.ts` (+ test, le premier) gagne `etapeValideeEmail`
        et `texteEtapeValidee` ; `lib/links.ts` gagne `accueilChefUrl`, et `evaluateurThreadUrl` décide
        l'espace par le **type** de l'étape et non plus par le niveau ; `lib/roles.ts` gagne `estEtape3(type)`
        (+ test), appelé par les liens, la rédaction, les destinataires et les messages de refus.
      - `services/prevenir.service.ts` (nouveau, + test) : `prevenir(evenement, envoyer?)`,
        `prevenirSi(condition, evenement, envoyer?)`, `marquerTraiteePourEvaluateurs`,
        `supprimerPourEvaluateurs`. **Seul endroit qui attrape et journalise**
        (`Notification impossible (<évènement>, <identifiant>) :`), donc un seul comportement d'erreur ;
        chaque envoi d'email est protégé à part, un échec n'empêche pas les destinataires suivants.
      - `services/destinataires.service.ts` (nouveau, + test) : `getEvaluateursEtape(etape)` (assignations
        réelles sur une Étape 2 ; **sur une Étape 3, personne n'est assigné : la Commission, d'office, sans
        lire aucune assignation**) et `getCoordinateursNationaux()` (le dossier prêt à valider).
      - `services/notification.service.ts` (+ test, le premier) : ne garde que la lecture pour l'écran et le
        marquage par la personne elle-même ; `getForUser` a un `select` ciblé, **réduit à ce que le panneau lit**
        (`NOTIFICATION_AFFICHEE_SELECT` : `id`, `type`, `titre`, `message`, `lue`, `createdAt`,
        `justificationId`, type `NotificationAffichee`, utilisé par cinq composants du tableau de bord du
        chef). `DUREE_AFFICHAGE_NOTIFICATION_LUE_MS` n'est plus exportée (l'export mort de Knip disparaît ;
        la constante sert encore). L'action `getMyNotifications`, dont le seul appelant était la page serveur,
        est supprimée : la page appelle `NotificationService.getForUser`.
      - `types/index.ts` : `EmailContent`, `EmailAEnvoyer`, `EnvoyerEmail`, `Evenement`,
        `JustificationAnnoncee`, `NouveauMessage`, `AvisRedige`, `NotificationAffichee`.
      - Appelants : `discussion.service.ts` (`prevenirApresMessageDuChef`, `prevenirApresMessageDEvaluateur`,
        `prevenirSiDossierComplet`),
        `justification.service.ts`, `etape.service.ts` (`validerEtape` appelle
        `prevenir({ nom: "ETAPE_VALIDEE" })` ; `verifierValidation` lit aussi l'email du chef).
        `getJustificationANotifier` passe de `include` à `select` (règle 10).
      - Alerte : `AdminDashboardService.getEtapesSansDestinataire()` (+ tests) appelle `getEvaluateursEtape`
        pour chaque Étape 2 et 3 active ; `admin/dashboard/_components/AlerteEtapesSansDestinataire.tsx`
        (+ test) ne rend **rien** quand la liste est vide, et le lien vers `/admin/assignations` n'est
        proposé qu'à qui peut gérer l'administration (`peutGererAdministration`).

      **Comment les trois bugs sont prouvés (règle 2).**
      1. *Message du chef posté deux fois.* Test d'abord, sur le code d'avant : un message du chef enregistré,
         puis `notification.createMany` qui rejette, donnait une `postMessage` qui **rejette**
         (`NotificationService.notifierMessageDuChef` laissait remonter l'erreur après le commit). Après, à
         **deux niveaux** : (a) `prevenir.service.test.ts` — `prevenir` ne lève jamais, pour les six évènements
         (lignes 8 à 12 et 15 de l'ADR-0006), plus la recherche des destinataires qui échoue, un envoi qui lève
         (et le suivant part quand même), `prevenirSi`, « traitée » et « retirée » (lignes 13 et 14) ; (b) les
         tests des appelants (`discussion`, `justification`, `etape`) utilisent la **vraie** interface de
         notification (`vi.importActual`) avec `notification.createMany` qui rejette, et vérifient `{ success:
         true }`, le message créé une seule fois, la validation enregistrée. **Vérifié par mutation** : faire
         relever `sansEchouer` fait échouer 20 tests, aux deux niveaux. Les lignes 16 à 18 sont testées au niveau
         du `where` et chez l'appelant.
      2. *Tests qui ne dépendent que de `SMTP_HOST`.* Mesuré avant : `SMTP_HOST=smtp.invalid EMAIL_FROM=a@b.c
         npx vitest run src/services/discussion.service.test.ts` donnait **8 échecs sur 41** (le plan en annonçait
         4 sur 31 : la zone 1 a ajouté des tests, tous dépendants de la même variable). Après : la commande
         passe, et toute la suite passe avec ou sans SMTP configuré. Le contenu réellement envoyé est testé
         à deux niveaux : `prevenir.service.test.ts` (destinataire, sujet, `In-Reply-To`, `Message-ID` dans la
         boîte en mémoire) et `email.service.test.ts` (ce que reçoit nodemailer : `from`, `to`, `subject`,
         `html`, `text`, `replyTo`, `messageId`, `headers`).
      3. *Les trois copies de `ServiceResult`* (`ResultatEcritureWp` dans `lib/wordpress-progression-client.ts`,
         `Resultat` dans `accueil.service.ts`, le type inline de `wp-progression.service.ts:288`) **sont toutes
         sur la chaîne WordPress** : comme le plan le prévoit, elles **basculent en zone 6**, qui réécrit cette
         chaîne (voir la section de la zone 6). Aucun test d'exécution ne peut les faire échouer : seul `tsc`
         les voit (`error` possiblement `undefined`), il faudra une assertion de type.

      **Écarts au plan, avec leur raison.**
      - **`getEvaluateursEtape(etape)` prend `{ id, type }` et non `etapeId`** (le plan et l'ADR-0004 disent
        `evaluateurs(etapeId)`) : les trois appelants (soumission, message du chef, alerte) connaissent déjà
        le type ; passer l'`id` seul coûtait une lecture d'étape de plus par appel, et une par étape pour
        l'alerte. C'est bien **la même fonction** pour l'envoi et pour l'alerte.
      - **Le *seam* est un paramètre à valeur par défaut, pas une injection de bout en bout.** `discussion`,
        `justification` et `etape` appellent `prevenir(evenement)` sans adapter et mockent le module dans
        leurs tests (comme `etape.service.test.ts` le faisait déjà) : c'est ce qui les fait cesser de piloter
        les requêtes de Notification. Seul `prevenir.service.test.ts` passe l'adapter en mémoire.
      - **`marquerTraiteePourEvaluateurs` et `supprimerPourEvaluateurs` vivent dans `prevenir.service.ts`**, pas
        dans `notification.service.ts` : l'ADR-0006 leur applique la même règle d'erreur que les six évènements,
        et un seul module la tient.
      - **`validateRealisation` appelle `EtapeService.estDossierComplet` après le commit** : s'il levait, l'action
        échouait alors que la validation était enregistrée, un cas que l'ADR-0006 ne nomme pas. La condition
        passe maintenant par `prevenirSi(condition, evenement)` : le `catch` reste **unique**, dans
        `prevenir.service.ts`, et la condition est écrite dans `discussion.service.ts` (`etape.service` importe
        `prevenir.service` : déplacer le calcul du dossier complet dans `prevenir` fermerait un cycle, zone 1).
      - **Ordre** : la notification est écrite avant l'envoi des emails ; si l'écriture échoue, les emails ne
        partent pas non plus (comportement des évènements 1 et 2 d'avant, étendu aux six). L'ADR-0006
        l'accepte (« la personne à prévenir peut ne pas l'être »).

      **Décisions qui s'appliquent aux zones suivantes.**
      - Toute nouvelle notification ou nouvel email = un nouvel évènement dans `types/index.ts` (`Evenement`),
        un rédacteur dans `lib/prevenir.ts`, ses destinataires dans `getDestinataires`
        (`prevenir.service.ts`), et un appel `prevenir(...)` **après** le commit. Jamais d'écriture directe
        dans `prisma.notification` pour prévenir, jamais d'`envoyerParSmtp` hors de `prevenir.service.ts`.
      - **Zone 3 bis** : `getForUser` renvoie `NotificationAffichee` ; la destination et « Traité par X »
        s'ajoutent à `NOTIFICATION_AFFICHEE_SELECT` et à ce type. L'email de l'étape validée mène aujourd'hui
        à l'accueil du chef (`accueilChefUrl`) : la carte le fera mener à la fiche de cette étape.
      - **Zone 4** : `estNiveauEtape3` subsiste hors des droits (liens du suivi, `JustificationModal`,
        `competenceSoumiseAEvaluation`) ; les notifications et les liens des emails n'en dépendent plus.
      - **Zone 6** : les trois copies de `ServiceResult` (ci-dessus).
      - **Zone 7** : `discussion.service.ts` (465 lignes), `justification.service.ts` (274) et leurs
        fonctions longues ; `DiscussionService` reçoit encore `viewerId` / `viewerRole` plutôt qu'un
        `Acteur`.

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille, aucune régression de comportement
      visible ; quatre MOYEN, tous corrigés.** (1) Les tests des appelants mockaient `prevenir` en no-op :
      ils prouvaient l'ordre, pas la panne ; ils utilisent maintenant la vraie interface (voir bug 1).
      (2) Un deuxième `catch` dans `discussion.service.ts` (`dossierEstComplet`) dont le nom mentait :
      remplacé par `prevenirSi`. (3) `NOTIFICATION_AFFICHEE_SELECT` envoyait `lueAt` et la justification liée,
      que rien ne lit : réduit, et le titre du test qui le verrouille dit maintenant ce qu'il verrouille.
      (4) `prevenirApresMessage(fromChef: boolean, …)` : deux fonctions, `…DuChef` et `…DEvaluateur`.
      MINEUR corrigés : chaque envoi d'email protégé à part ; `estEtape3(type)` au lieu de quatre comparaisons
      `=== "ETAPE3"` ; `EtapeSansDestinataire` dans `types/index.ts` et plus d'entrée `JALON` morte dans
      l'alerte ; « Commission Formation » en majuscules ; `peutGerer` calculé une fois dans la page ;
      `revisionUrl` → `dossierUrl` ; `valideur: string` (une phrase) → `validePar` (champ ensuite supprimé par la
      décision 2 ci-dessous) ; `avertiALEnvoi` → `aAvertiALEnvoi` ; titres de tests (lignes 16 et 17
      séparées, plus de « ligne 2 » pour un cas de panne) ; action `getMyNotifications` supprimée ;
      `docs/etape-3-profils.md` ; « Évènement » ajouté à `GLOSSARY.md`.
      **Laissés, avec leur raison :** `referentName` dans `OBJECTIF_VALIDE` (nom existant de toute la chaîne
      de validation, y compris `validateRealisation`, qui reçoit aussi la Commission : à renommer avec elle en
      zone 7) ; les mots `Avis` / `redigerAvis` / `AvisRedige` / `JustificationAnnoncee`, absents du glossaire
      (vocabulaire technique de la carte B, pas du métier) ; `discussion.service.ts` (468 lignes) et
      `justification.service.ts` (274), zone 7 ; l'alerte lit les assignations Étape par Étape (voir « Restent ouverts »).
      **Décisions du mainteneur, 01/12/2026, après la relecture, appliquées dans la zone.**
      1. **Destinataires d'une Étape 3 : personne n'y est assigné** (ADR-0001 ligne 30 ; `AssignationService.assign`
         refuse une étape qui n'est pas une Étape 2). Selon l'évènement : un dépôt à évaluer (évènements 1 et 3)
         prévient la Commission, d'office ; un dossier prêt à valider (évènement 2) prévient le Coordinateur
         National. `getEvaluateursEtape` ne lit plus aucune assignation sur une Étape 3, ce qui remplace le filtre
         `peutOuvrirEtape3` d'une première version (supprimé) : une ligne héritée (un `REFERENT`, un Coordinateur)
         ne prévient personne. Le prédicat `peutEvaluerEtape3` admet aussi l'`ADMIN`, qui n'a pas de boîte de
         réception (ADR-0001 ligne 18) : le destinataire reste donc défini par le rôle `COMMISSION_FORMATION`.
         Tests : destinataires, `prevenir`, alerte. Cas 26 de l'ADR-0006 reformulé, cas 6 de l'ADR-0004.
      2. **Texte neutre de l'étape validée**, qui ne nomme pas le valideur : « Félicitations ! Votre étape "X" a
         été validée. Votre écusson vous sera remis lors de la prochaine remise au weekend partAGe. » Le
         champ `validePar` de l'évènement et `VALIDEUR_PAR_TYPE` disparaissent. ADR-0006 mis à jour.
      3. **Tuile « Étapes sans référent » supprimée** (page, `getStats`, tests) ; l'alerte la remplace.
      4. **Les quatre règles de guide sont appliquées** : §4 (ligne « Prévenir quelqu'un »), §3.5 (un effet
         après le commit ne fait jamais échouer l'action), §3.2 (`…Service` : classe de méthodes statiques pour
         un domaine existant, **fonctions** pour tout nouveau module), §3.8 et §5 « Tests » (un test d'échec
         simule la panne chez l'appelant avec la vraie interface). Le §1 du guide (fichiers de référence) reste
         à mettre à jour en zone 7.
      5. **Test d'intégration rejoué base démarrée** (MySQL lancé par le mainteneur, hors Docker) : les 2 tests
         de `lib/contraintes-schema.integration.test.ts` passent, ils ne sont plus ignorés.

      **Changements visibles voulus (règle 1), à vérifier à la main** : l'alerte de `/admin/dashboard` et la
      disparition de la tuile « Étapes sans référent » ; plus de « Erreur serveur » quand le travail est
      enregistré ; un email au chef quand son étape est validée ; le texte de l'étape validée (notification et
      email) ne promet plus l'écusson et ne nomme pas le valideur ; une ligne d'assignation héritée sur une
      Étape 3 ne prévient plus personne.

      **Restent ouverts.** L'alerte fait une lecture des assignations par étape à obtenir (une trentaine de
      petites requêtes en parallèle, sur une page d'admin) ; une lecture groupée existe mais n'aurait plus été
      « la même fonction » que l'envoi. Les assignations déjà en base d'un non-référent sur une Étape 2 restent
      destinataires (nettoyage de l'ADR-0005, note de mise en ligne, point 5).

      **`npm run check`, règle de la zone : aucune erreur nouvelle.** `tsc` OK ; ESLint **17 erreurs** (les
      mêmes, zones 4, 5 et 7) et 82 avertissements (89 au départ) ; Knip 6 (7 au départ : l'export mort
      `DUREE_AFFICHAGE_NOTIFICATION_LUE_MS` a disparu) ; Vitest 836 verts et 0 ignorés (732 au départ) avec
      ou sans `SMTP_HOST`, **test d'intégration compris** (base locale démarrée) ; `next build` OK.

---

## Zone 3 bis — « Traité par X » et destination des clics (ADR-0006)

**Objectif** : une notification ne mène jamais à rien, et elle dit qui l'a traitée. Carte décidée à la
séance de la zone 3 (01/12/2026) et volontairement séparée de la zone 3 : elle touche l'écran du chef et
`getForUser`, que la zone 3 redécoupe, donc elle passe juste après, quand la coupure est propre.

### Questions métier

Pas de séance : les décisions sont dans l'[ADR-0006](./adr/0006-prevenir-sans-faire-echouer-le-travail.md),
section « Qui a traité, et où mène un clic ». Un seul préalable, à la charge du mainteneur :

- [x] **Constat vérifié à la main dans le navigateur** : cliquer sur une notification d'évaluateur
      (référent, Commission, Coordinateur) ne mène nulle part aujourd'hui. Constat lu dans le code
      (`DashboardClient.tsx:152`). **Vérifié à la main le 01/12/2026, en tant que référent** : cliquer sur la
      notification « Nouvelle réalisation à valider » ne fait rien, aucune navigation. Les cas de la Commission
      et du Coordinateur National n'ont pas été essayés : ils restent lus dans le code.

### Fichiers concernés

- `app/(app)/(dashboard)/_component/DashboardClient.tsx` (`handleNotificationClick`) : il ne cherche la
  justification que parmi les étapes **du lecteur**. La destination se calcule dans une fonction pure de
  `lib/` (+ `.test.ts`, règle 4), jamais dans le composant : un clic n'est pas testable en rendu (règle 9).
- `NotificationPanel.tsx`, `NotificationDrawer.tsx` : afficher « Traité par X » ou « Validé par X ».
- Le module de lecture issu de la zone 3 (`getForUser`) : calculer côté serveur, pour chaque notification,
  sa **destination** (le composant ne lit ni rôle ni niveau, comme `rolesDonnables` de l'ADR-0005) et
  « qui l'a traitée » : auteur non chef du premier message depuis la notification,
  `Justification.valideeParId`, `ChefEtapeStatut.valideeParId`. `select` ciblé (règle 10).
- `lib/links.ts` (`evaluateurThreadUrl`, `dossierAValiderUrl`) : mêmes destinations que les emails.
- **Une migration** (règle 6) : `Notification` n'a que `justificationId`, et ni l'étape validée ni le dossier
  prêt à valider n'ont de justification. Pour que le clic ouvre **cette** étape (évènement 6) ou **ce**
  dossier (évènement 2), la notification doit y être reliée : deux colonnes optionnelles, `etapeId` et
  `chefConcerneId` (décision du 01/12/2026 : l'évènement 2 en a besoin aussi pour sa destination et son
  « Validé par X », seul le marquage croisé étant inutile avec un seul Coordinateur National, ADR-0006).

### Fonctionnalités concernées

§1.2 (« une notification qui porte sur une justification amène sur la justification concernée »),
§2.1 et §3.1 (notifications des évaluateurs), §4.1 (dossier à valider). Les nouvelles cases de
`docs/fonctionnalites.md` s'ajoutent à la livraison.

### Bugs à corriger dans cette zone

1. **Le clic sur une notification ne mène nulle part** pour les évènements 1, 2, 3 (côté évaluateur) et 6
   (côté chef). Test d'abord : la fonction pure de destination, lignes 22, 23 et 25 de l'ADR-0006.

Les cas de test sont les lignes 19 à 25 de l'ADR-0006 (et 25 bis). L'affichage « Traité par X » (lignes 19 à 21,
23, 24) vient de la même lecture.

- [x] Zone 3 bis terminée — code, tests et migration faits le 01/12/2026 ; **passe manuelle faite, en référent
      seulement** (règle 9) : le clic sur « Nouvelle réalisation à valider » ouvre bien la justification du chef ;
      « Traité par » s'affiche après la réponse du référent ; les notifications du chef ouvrent la bonne étape ;
      une ancienne notification ne plante pas. **Non testé : la Commission et le Coordinateur National**, donc
      le clic sur un message du chef d'une Étape 3 (espace commission), le clic sur « Dossier prêt à valider »
      (dossier de la Coordination) et « Validé par X » ne sont vérifiés que par les tests, pas à la main. Le compte
      rendu de la passe ne mentionne pas non plus les liens des emails (étape validée vers `/?etape=<id>`).

      ✅ Fait — **Quoi.** Une notification mène quelque part et dit qui l'a traitée. La destination (page de
      l'espace de l'évaluateur, dossier de la Coordination, ou étape du tableau de bord) et la mention
      (« Traité par X », « Validé par X ») sont calculées côté serveur ; le composant client n'en lit ni rôle ni
      type de notification. La notification d'étape validée et celle du dossier prêt à valider sont reliées à
      leur dossier (migration). L'email de l'étape validée mène à la fiche de cette étape.

      **Où.**
      - `prisma/schema.prisma` et `prisma/migrations/20261201120000_notification_dossier/` : `Notification.etapeId`
        et `Notification.chefConcerneId`, optionnels, `ON DELETE CASCADE` ; champ inverse
        `User.notificationsSurSonDossier`, `Etape.notifications`. Appliquée sans le seed (`migrate deploy`,
        `generate`), `migrate diff` répond « empty migration ». Note de mise en ligne : point 10.
      - `lib/destination-notification.ts` (nouveau, pur, + test) : `destinationDe(notification)`, une union
        `DestinationNotification` (`page` avec un chemin, ou `etape` avec un sous-onglet), types de
        `types/index.ts`. `lib/mention-traitement.ts` (nouveau, pur, + test) : `mentionTraitement(notification)`.
      - `lib/links.ts` : `cheminEvaluateurThread` et `cheminDossierAValider` (chemins relatifs que les URL
        d'email prolongent par l'origine : « la même page que l'email » tient par construction),
        `etapeChefUrl` à la place d'`accueilChefUrl`. `lib/espaces-suivi.ts` : `lienAccueil`.
      - `lib/prevenir.ts` : l'évènement 2 porte `etapeId` et `chefConcerneId`, le 6 porte `etapeId`.
      - `services/notification.service.ts` (+ test) : `getForUser` renvoie `NotificationAffichee[]` mappé
        **champ par champ** (`id`, `type`, `titre`, `message`, `lue`, `createdAt`, `destination`,
        `mentionTraitement`) ; le `select` brut (`NOTIFICATION_SOURCE_SELECT`, qui remplace
        `NOTIFICATION_AFFICHEE_SELECT`) ne quitte pas le serveur et pose l'invariant « Validé par » dans la
        requête (`statutsEtapes` limité à `VALIDE`).
      - `DashboardClient.tsx` (`handleNotificationClick` : `router.push` pour une page, sélection de l'étape
        pour une étape), `NotificationPanel.tsx` (affiche la mention).

      **Comment.** Le test de destination a été écrit d'abord (module absent, donc rouge) puis vert, 8 cas.
      « Traité par X » : la validation écrit déjà un message `SYSTEM` signé par le valideur
      (`validateRealisation`), donc « le premier message d'un non-chef depuis la notification » couvre une
      réponse et une validation (cas 19 et 20) ; `Justification.valideeParId` ne sert que de repli pour une
      validation sans message. Seuls comptent les messages **postérieurs** à la notification (cas 21).
      Une étape validée sans valideur connu (déclarée sur la plateforme) n'invente aucun nom.
      Cas 24 (pas de marquage croisé) : testé chez l'appelant (`validerEtape3`) **et** dans `prevenir`, avec la
      vraie interface, pour les deux évènements.

      **Écarts au plan, avec leur raison.**
      - **L'évènement 2 a une migration** (le plan et la première version de l'ADR disaient « rien »). Sans elle
        le clic ne peut pas ouvrir le dossier ni lire « Validé par X » : une notification `DOSSIER_A_VALIDER` n'a
        ni justification ni chef, son destinataire est le Coordinateur. ADR-0006 mis à jour (cas 25 bis ajouté).
      - **Les évènements 4 et 5 gardent leur comportement** (ouvrir l'étape de la justification dans la page) ;
        seul `NOUVEAU_COMMENTAIRE` change de destination (c'est un message du chef, côté évaluateur).
      - **Pas de constante partagée pour `?etape=` ni pour `"realisations"`** : le premier est lu par l'effet de
        `DashboardClient` que la zone 4 supprime, le second par `ObjectifPanel`, zone 4 aussi ; les extraire
        ici toucherait leurs fichiers pour rien. Le lien `/?etape=<id>` de l'email de l'étape validée en dépend :
        **à garder en zone 4** (couvert par `docs/fonctionnalites.md`, pas par un test).

      **Décisions qui s'appliquent aux zones suivantes.**
      - **Zone 4** : la destination des évènements 4, 5 et 6 passe par l'état React de `DashboardClient`
        (`selectedEtape`, `targetSubTab`), pas par `?etape=` ; l'email de l'évènement 6, lui, mène à `/?etape=<id>` :
        l'effet qui lit ce paramètre ne doit pas disparaître sans remplaçant. « Validé par X » lit
        `ChefEtapeStatut.valideeParId`, que le bug 1 de la zone 4 (étape revalidable) peut écraser.
      - **Toute nouvelle notification qui doit mener quelque part** : sa colonne de rattachement, un cas dans
        `destinationDe`, et son chemin dans `lib/links.ts` pour que l'email et le clic restent la même page.

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille ; un MOYEN (documentation contradictoire, corrigé) ;
      MINEUR corrigés** : `valideeDepuis` → `estValideeDepuis` ; `SousOnglet` dérivé de `DestinationNotification` ;
      `useRouter` et `useSearchParams` remontés avec les hooks de lib ; `User.notificationsDossier` →
      `notificationsSurSonDossier` ; test du cas 24 dans `prevenir.service.test.ts` ; documentation passée au
      passé et nuancée (« jamais à rien » : une ancienne notification d'étape validée reste sur le tableau de bord).
      **Laissés, avec leur raison :** clé `"etape"` et `"realisations"` en dur (zone 4, voir ci-dessus) ; le `select`
      lit les messages même pour les notifications du chef, qui n'en ont pas besoin (jamais envoyés au
      navigateur ; à reprendre en zone 7 si le volume le justifie) ; `DashboardClient` dépasse 150 lignes (zone 4).

      **Restent ouverts.** Les cas de la Commission et du Coordinateur National n'ont pas été essayés à la main
      (voir la case ci-dessus) : à vérifier avec un compte de chaque rôle avant la mise en ligne, en même temps
      que la passe finale de la phase 3.

      **`npm run check`, règle de la zone : aucune erreur nouvelle.** `tsc` OK ; ESLint **17 erreurs** (les mêmes,
      zones 4, 5 et 7) et 82 avertissements (les mêmes) ; Knip 6 (les mêmes) ; Vitest 870 verts, 0 ignoré, test
      d'intégration compris (base locale démarrée) ; `next build` OK.

---

## Zone 4 — Parcours, dossiers et suivi (cartes C, D, H)

**Objectif** : la règle de déblocage, la règle « dossier complet » et l'assemblage du suivi existent
chacune en **un seul endroit**, testé par une seule porte. À découper en **4a (cartes C et D, les
règles)** et **4b (carte H, le suivi)** si nécessaire.

### Questions métier — à faire avant d'ouvrir la zone

- [x] **Séance de questions métier faite** (`/grill-with-docs`, 01/12/2026) : sur les six questions,
      trois étaient déjà documentées, une tranchée, une reformulée ; Q1 et Q4 a le sont depuis la séance du 01/12/2026.
      ✅ Fait — décisions écrites dans l'ADR-0001 (« Lecture seule d'une Étape 2 par la Commission et la
      Coordination » et « Dire pourquoi on ne peut pas valider ») et dans l'ADR-0004 (précision du 01/12/2026 sur
      les lignes d'Étape 2 du suivi). Q1 n'a pas d'ADR : ce sont des phrases faciles à changer, figées par des
      constantes et des tests ; elle est dans le tableau ci-dessous.

Préparation du 01/12/2026, par lecture seule du dépôt (notes locales `.scratch/preparation-zone4.md`, non
versionnées). **Rien n'a été exécuté** : chaque « test qui échoue » ci-dessous est établi en lisant le code,
il sera prouvé en ouvrant la zone (règle 2).

| # | Question | État | Réponse, ou ce qui reste à trancher |
| --- | --- | --- | --- |
| Q1 | Quel texte pour chaque motif de refus de déblocage (carte C) ? | **tranchée le 01/12/2026** | Les trois motifs du plan ne suffisaient pas à écrire des messages justes (un Expert Cuisine dont le chef n'a validé que « Nature » a une spécialité ; « livret Servir non validé » n'est pas « spécialité manquante » ; le troisième motif n'est jamais produit par `autoValiderJalon`). **Quatre motifs, quatre textes** (tutoiement, comme les messages du chef) : `niveau-bloque` (un Jalon de niveau inférieur n'est plus validé) « Tu dois d'abord valider l'étape précédente », inchangé ; `specialite-manquante` (Servir ou profil générique, aucune spécialité validée) « Tu dois d'abord valider une spécialité », inchangé ; `specialite-de-l-expert-manquante` (profil Expert dont **sa** spécialité n'est pas validée) « Tu dois d'abord valider la spécialité de ce profil », nouveau, sans le nom de la spécialité pour garder une constante par motif ; `livret-servir-non-lu` (spécialité faite, livret Servir pas validé ; remplace `profils-incomplets`) « Tu dois d'abord lire le livret « Servir » », nouveau. **Priorité figée par un test** : niveau, puis spécialité, puis livret Servir. `preparerSoumission` affiche le texte du motif : « Cette étape n'est pas encore débloquée » (`ETAPE_VERROUILLEE`) disparaît, et `justification.service.test.ts:80`, qui l'écrit en dur, est mis à jour **dans le même commit** que le nouveau texte, jamais laissé rouge. Chaque texte est une constante nommée comparée par les tests. Un chef ne les lit que sur un écran périmé (une spécialité décochée sur WordPress, que la synchro supprime) ou par appel direct : les écrans cachent les étapes verrouillées. Pas d'ADR : les phrases se changent sans coût. |
| Q2 | Un dossier déjà validé peut-il redevenir « à réviser » ? | **tranchée le 01/12/2026 : non** | Une étape validée ne revient pas à valider et **ne peut pas être revalidée** : [ADR-0001](./adr/0001-droits-sur-un-dossier.md) lignes 36 et 37. Le travail de la zone est d'appliquer la règle aux deux endroits qui l'oublient (bugs 1 et 2 ci-dessous). |
| Q3 | Un objectif ajouté après la validation rend-il le dossier incomplet rétroactivement ? | **documentée, pas tranchée** | `docs/evolution-referentiel.md` (l. 52-55), statut « idée à valider, rien n'est décidé » ; ses pistes 1 et 3 (« une étape validée reste validée », « les nouveaux objectifs s'ajoutent pour les chefs qui n'ont pas terminé ») décrivent à peu près le code actuel. **Hors zone 4** : tests de caractérisation (une étape validée reste validée ; un chef au dossier complet sort de « à valider » quand un objectif est ajouté), décision renvoyée à `evolution-referentiel.md`. |
| Q4 | La ligne de suivi perdue doit-elle apparaître, et à qui ? | **reformulée, puis tranchée le 01/12/2026** | Telle que posée (« un dossier complet sur une étape absente du périmètre »), elle décrit un cas qui ne peut pas arriver : les dossiers à valider sont calculés **à partir** des étapes du périmètre (voir le bug 3). Deux questions voisines remplacent : **(a) tranchée : voulu**, pour les **trois sortes de lignes** d'Étape 2 (justification à évaluer, en attente du chef, dossier complet), pas seulement les « Dossier complet » : elles restent **visibles** dans le suivi de la Commission et de la Coordination, pour faire le point, **sans lien** tant que l'ouverture en lecture seule n'existe pas (ADR-0004, précision du 01/12/2026). Cette ouverture est décidée (la Commission et la Coordination ouvrent une Étape 2 en lecture seule, ADR-0001) mais **hors zone 4** : chantier à part (§3). En zone 4, `ouvrable` se décide par le **type** de l'étape (Étape 3), et un test couvre les trois sortes de lignes (celui de `suivi.test.ts` n'a que la justification à évaluer). **(b) sans objet** : une ligne sans lien, jamais un silence ; l'état « étape inconnue » devient irreprésentable par le type, la question ne se pose plus. |
| Q5 | Une spécialité validée sur WordPress compte-t-elle pour débloquer le niveau 3 ? | **documentée : oui, voulu** | `docs/sync-progression-plateforme.md` (l. 43-45 : l'étape compte pour l'affichage, le déblocage des niveaux et la chemise, seule l'origine change) et `docs/etape-3-profils.md` (l. 51-53, le chef qui coche « Leader » sans spécialité). **L'enjeu réel est l'auto-déclaration** : une ligne `PLATEFORME` n'est pas vérifiée par un encadrant, donc cocher « Cuisine » dans `/profil` débloque le Jalon Servir puis le profil Expert, sans qu'aucun référent n'intervienne. On garde, en connaissance de cause ; test de caractérisation (ligne `PLATEFORME` ⇒ `specialiteValidee`). |
| Q6 | L'auto-validation des compétences sous le niveau 3 est-elle toujours voulue ? | **documentée : état de fait** | `docs/fonctionnalites.md` (l. 77-78) et `docs/etape-3-profils.md` (l. 241-244), sans raison donnée. La zone 4 **ne fait que factoriser** la règle, aujourd'hui écrite trois fois (`statutValidant`, `submitCompetence`, le statut optimiste de `JustificationModal`) en une fonction pure de `lib/` appelée par le service et par la modale. Un « non » est un chantier à part (renvoyer les `AUTO_VALIDEE` en évaluation par migration, comme `20260928160000_etape3_evaluation_commission`, et notifier les évaluateurs), hors de ce refacto : à poser avec la réécriture des objectifs de la Commission. |

### Fichiers concernés

(Lignes relevées le 01/12/2026 ; elles bougent avec la zone 3 bis, les **noms** sont stables.)

- Carte C : `lib/parcours.ts` (`etapeEstAccessible`, l. 117-145, + `parcours.test.ts`),
  `services/etape.service.ts` (`autoValiderJalon`, l. 201-239, + `etape.service.test.ts`, l. 152-216).
  `etapeEstAccessible` → `accessibilite(…) → { accessible } | { accessible: false, motif }`. Il a **3 sites**
  dans `etape.service.ts` (`getProgressForChef`, `estAccessiblePourChef`, `getDashboardEtapesForChef`) et
  **1 indirect** (`estAccessiblePourChef` → `preparerSoumission` de `justification.service.ts`), et non 6 :
  `autoValiderJalon` ne l'appelle pas, il en **réécrit** les deux premières branches. Seuls deux consommateurs
  ont besoin d'un texte : `autoValiderJalon` et `preparerSoumission`. **Ne toucher `lib/parcours.ts` que sur
  ce point** (module le plus *deep* du dépôt). **`justification.service.test.ts:80`** (« Cette étape n'est pas
  encore débloquée », en dur) est mis à jour dans le même commit que le texte du motif, jamais laissé rouge (Q1).
- Carte D : `services/etape.service.ts` (`estDossierComplet`, l. 163-199),
  `services/referent.service.ts` (`chefsAReviserPourEtape`, l. 198-248), `lib/justification.ts`
  (`statutValidant`, `filtreJustificationsValidantes`, `chefsAyantToutValide`, `compterParType`).
  Emplacement cible : un module `Dossier` (`services/dossier.service.ts` + `.test.ts`) avec
  `estComplet(chefId, etapeId)` et `chefsAvecDossierComplet(etapeId)` sur **une seule**
  implémentation, interrogé par `EtapeService`, `ReferentService` et `SuiviService`. **Deux notions à
  nommer** : *complet* (toutes les compétences et réalisations validées) et *à valider* (complet **et** non
  validée) ; `estDossierComplet` dit la première, la liste du référent la seconde.
- Carte D, détail de *seam* : `filtreJustificationsValidantes` renvoie un fragment `where` Prisma
  depuis `lib/`, module aussi importé par **6 composants client**. Séparer les libellés d'écran de la
  forme des requêtes (le fragment `where` descend côté serveur).
- Carte H : `lib/suivi.ts` (`lignesEnAttente`), `components/suivi/SuiviValidations.tsx` (l. 31-41),
  `lib/wordpress-progression-client.ts:8`, `services/accueil.service.ts:27`,
  `services/wp-progression.service.ts:288` (ces trois copies de `ServiceResult` sont **reportées en zone 6**,
  décision du 01/12/2026). La composition descend derrière l'interface du suivi (`suivi(espace, perimetre)`,
  4 appels de `SuiviService`), `estJalonBloquant` sort des pages. **Contrat** : `ChefAReviser`
  (`types/index.ts`) passe de `{ chef, etapeId, etapeName }` à `{ chef, etape: { id, name, niveau, type } }`,
  comme les justifications en attente portent déjà leur étape (`JUSTIFICATION_SUIVI_SELECT`) ; `type` rejoint
  `ETAPE_SUIVI_SELECT`. Plus de `Map`, plus de `flatMap`. Consommateurs à mettre à jour dans la même
  modification (règle 3) : `RevisionPanel` / `ReferentDashboardClient`, `coordination/validations`,
  `syntheseParEtape`.
- Statut optimiste : `(dashboard)/_component/contentAction/panels/JustificationModal.tsx` (l. 106-123) recalcule
  côté client `AUTO_VALIDEE` vs `SOUMISE`, `valideeAt`, `soumiseAt` — la règle est écrite trois fois (audit §4.4,
  Q6). À extraire en fonction pure partagée dans `lib/` (le composant réutilise déjà
  `competenceSoumiseAEvaluation`, donc seule la construction du statut est à factoriser).
- Code mort Knip de cette zone : `EcussonARemettreLigne` (ex-`BadgeARemettreLigne`) (`components/suivi/ARemettre.tsx:29`),
  `LigneAttenteDatee` (`components/suivi/EnAttente.tsx:33`), `RemisePassee`
  (`components/suivi/Historique.tsx:17`).
- `set-state-in-effect` de cette zone : `JustificationModal.tsx:65`, `ObjectifPanel.tsx:44`,
  `contentChemise.tsx:133`, `EnAttente.tsx:110`, `DashboardClient.tsx:77/102/113`.
- `react-hooks/use-memo` : `chemiseModel.tsx:302` (premier argument de `useMemo` non inline).
- **`select` de cette zone** (règle 10) : `etape.service.ts:124` et `:154` (qui ramène la ligne `User`
  entière, email compris — à vérifier, pas à supposer), `referent.service.ts:49/76/87/99`,
  `justification.service.ts:59/218`.

### Points d'attention (préparation du 01/12/2026)

0. **L'email de l'étape validée (évènement 6) mène à `/?etape=<id>`** (zone 3 bis) : l'effet de
   `DashboardClient` qui lit ce paramètre, et que cette zone supprime, ne doit pas disparaître sans
   remplaçant. Aucun test ne le couvre, seule la case de `docs/fonctionnalites.md` (§1, « Arriver avec
   `/?etape=<id>` ouvre directement l'étape »).
1. **Cycles d'imports.** `referent.service` → `etape.service`, `suivi.service` et `suivi-etape3.service` →
   `referent.service`. Le futur `dossier.service` ne dépend ni d'`EtapeService` ni de `ReferentService`
   (Prisma et `lib/justification` seulement) ; `etape.service`, `referent.service`, `suivi.service`,
   `suivi-etape3.service` et `discussion.service` l'importent. Le message « déjà validée » vit dans `lib/`.
2. **Collision de nom.** `referent.service.ts` exporte déjà un type `Dossier` (la vue chargée : chef,
   objectifs, `estComplet`, `peutValider`…). Renommer l'un des deux avant d'écrire le module.
3. **Vocabulaire.** `GLOSSARY.md` dit « _Éviter_ : révision, revue » ; le code dit `chefsAReviserPourEtape`,
   `ChefAReviser`, `RevisionPanel`, l'onglet `a-reviser`. Renommer au passage (un dossier à valider), **sans
   toucher à la route `/referent/revision`**, qui est une URL.
4. **Trois définitions de « validée »** : `STATUTS_VALIDES` (progression, lecture seule du fil),
   `filtreJustificationsValidantes(niveau)` (« dossier complet », strict selon le niveau), `statutValidant`.
   Elles s'accordent tant que le statut d'une compétence correspond au niveau de son étape ; un changement de
   type d'objectif (`ObjectifService.update` l'autorise) ou de niveau les fait diverger. Un test de
   caractérisation suffit ; pas de décision à prendre ici.
5. **`ouvrable` décide par le niveau, `lib/links.ts` par le type.** Sans effet aujourd'hui (niveau et type sont
   cohérents) ; à aligner sur le type en zone 4, ce qui demande `type` dans `ETAPE_SUIVI_SELECT`, sinon la
   fonction de destination de la zone 3 bis et la ligne du suivi pourraient diverger.
6. **Performance.** `compterValidations()` s'exécute à chaque rendu du layout pour un Coordinateur ou un admin
   (3 requêtes par Étape 3) et `getEnAttente("tout")` en fait 3 par étape à obtenir (une trentaine). Garder
   ce coût ; une version groupée change la forme des requêtes (le niveau varie) : **pas dans cette zone**,
   sauf mesure.
7. **Tests existants.** À garder verts : `referent.service.test.ts` (chef déjà validé exclu), `suivi.service.test.ts`,
   `suivi.test.ts`, les lignes ADR-0001 et ADR-0006 de `etape.service.test.ts`. À réécrire (mocks de
   `EtapeService`) : `discussion.service.test.ts`, `referent.service.test.ts`, `suivi.service.test.ts`.

### Ordre avec la zone 3 bis (décidé le 01/12/2026)

**La zone 3 bis passe avant la zone 4, migration comprise.** Le point dur est
`(dashboard)/_component/DashboardClient.tsx` : la 3 bis y réécrit `handleNotificationClick` (la destination
passe par une fonction pure de `lib/`), la 4 en supprime trois `set-state-in-effect` (les effets des liens
profonds `?etape=` et `?justification=` et de la synchronisation de l'étape sélectionnée). Les deux modifient
`selectedEtape` / `targetSubTab`, et le clic d'une notification d'étape validée doit ouvrir « la fiche de
l'étape », ce que fait déjà `?etape=`. Écrire la destination d'un côté et supprimer l'effet de l'autre sans
se coordonner casse l'un ou l'autre.

| Fichier | Zone 3 bis | Zone 4 |
| --- | --- | --- |
| `DashboardClient.tsx`, `contentAction/panels/ObjectifPanel.tsx` | `handleNotificationClick` ; `targetSubTab` alimenté par le clic | les `set-state-in-effect` ci-dessus |
| `contentAction/panels/JustificationModal.tsx`, `ReferentValidationModal.tsx` | le marquage « lue » à l'ouverture fait partie du parcours « Traité par » | effet à supprimer (réinitialisation par `key`), statut optimiste ; **garder** l'appel serveur `markNotificationsAsReadForJustification` dans un gestionnaire |
| `services/etape.service.ts`, `discussion.service.ts` | l'évènement 6 relié à l'étape (migration) ; `valideeParId` lu pour « Traité par X » | garde « déjà validée », appel à `Dossier` : la correction du bug 1 est un **prérequis de fiabilité** de l'affichage 3 bis (sans elle, « Validé par X » peut être écrasé par une 2ᵉ validation) |
| `lib/links.ts`, `lib/espaces-suivi.ts`, `types/index.ts`, `lib/prevenir.ts` | mêmes destinations que les emails ; `NotificationAffichee` ; colonne pour l'évènement 6 | `lignesEnAttente` ; `ChefAReviser` ; la condition de `DOSSIER_A_VALIDER` |

- **4a (cartes C et D)** : essentiellement `lib/` et `services/`, peu de recouvrement avec la 3 bis (surtout
  `validerEtape`) ; à démarrer quand la 3 bis aura commité `etape.service.ts`, `types/index.ts` et `roles.ts`.
- **4b (carte H et effets de `DashboardClient`, `ObjectifPanel`, `JustificationModal`)** : après la 3 bis, en
  reprenant sa fonction de destination au lieu d'en recréer une.
- Si Q3 ou Q5 poussaient vers un statut ou un archivage, ce serait une migration de plus : **à refuser**, c'est
  le chantier de `evolution-referentiel.md`.

### Écarts au guide corrigés

§2 (« une règle métier = un seul endroit », trois fois), §3.3 « Faire OU renvoyer » et « calculs en
fonctions pures », §3.4 (logique métier dans un composant client), §5 « Effets », §3.4 « Signaux
d'alerte » (`etape.service.ts` 314 lignes, `discussion.service.ts` 430).

### Fonctionnalités concernées

§1.3 (auto-validation sous le niveau 3 / soumission en Étape 3, mise à jour sans rechargement),
§1.5 (validation d'un jalon et déblocage), §1.6 (progression, jalon bloquant), §2.1 (onglets et
compteurs), §2.3 (dossier complet / incomplet), §2.4 / §3.3 / §4.3 (les trois onglets de suivi),
§4.1 (« un dossier non entièrement évalué n'apparaît pas »).

### Bugs à corriger dans cette zone

1. **Une étape déjà validée peut être revalidée** (carte D, **bug réel**). `EtapeService.validerEtape2` et
   `validerEtape3` (`verifierValidation`) ne refusent pas une étape déjà validée pour ce chef : le `upsert`
   **réécrit** `valideeParId`, `valideeAt` et `origine`, et le chef reçoit un **deuxième « Félicitations »**
   (notification et email). L'ADR-0001 le dit dans sa prose (« non déjà validé »), l'écran
   (`chargerDossier`) l'applique, le service non. **Atteignable** par l'écran : deux encadrants, ou deux
   onglets, sur la même page de validation ; par appel direct de l'action ; le double clic seul est
   improbable (le bouton passe en `isLoading` et la modale se ferme). Conséquence pour la zone 3 bis : le
   « Validé par X », lu dans `ChefEtapeStatut.valideeParId`, pourrait changer après coup.
   **Test d'abord** (ADR-0001 ligne 36), dans le `describe("EtapeService.validerEtape2")` de
   `etape.service.test.ts` : avec `chefEtapeStatut.findUnique` qui renvoie `VALIDE`, `validerEtape2(validation)`
   doit répondre par le refus (message comparé à une constante nommée), sans `upsert` ni `prevenir`.
   Il échoue aujourd'hui (succès, `upsert` et `prevenir` appelés). **Trois points à connaître avant de
   l'écrire** : le mock `chefEtapeStatut` de ce test n'a ni `findUnique`, donc tous les tests de
   `validerEtape2/3` casseront jusqu'à ce qu'on l'ajoute ; `MESSAGE_ETAPE_VALIDEE` est exporté par
   `referent.service.ts`, qui importe `etape.service` : l'importer ici fermerait un **cycle**, il descend dans
   `lib/justification.ts` ; deux constantes presque identiques existent (`MESSAGE_ETAPE_VALIDEE` : « Cette étape
   est déjà validée pour ce chef », `MESSAGE_ETAPE_DEJA_VALIDEE` : « …on ne peut plus revenir en arrière »),
   qui ne disent pas la même chose : **en garder deux ou en unifier une est une décision**, pas un détail.
   La même garde vaut pour `autoValiderJalon` (un Jalon déjà validé est réécrit alors que
   `docs/fonctionnalites.md` dit « n'est plus validable » ; effet visible nul, les Jalons n'ont pas
   d'écusson) : **un seul contrôle « déjà validée »**, partagé.
2. **« Dossier prêt à valider » envoyé pour une étape déjà validée** (carte D, **bug réel**).
   `validateRealisation` appelle `prevenirSiDossierComplet` : le Coordinateur National reçoit la notification
   et l'email dès que `estDossierComplet` est vrai, **sans regarder si l'étape est déjà validée**. Or ce dossier
   n'apparaîtra jamais dans ses « Validations » (la liste exclut les chefs `VALIDE`). **Atteignable sans qu'un
   admin ajoute d'objectif** : une Étape 3 auto-déclarée dans `/profil` est enregistrée `VALIDE` /
   `PLATEFORME`, elle reste accessible, le chef y dépose ses réalisations, la Commission évalue la dernière
   pièce. Variante : un admin ajoute un objectif à un profil réellement obtenu. *À confirmer à la main (non
   fait) : que l'écran propose bien les objectifs d'une Étape 3 auto-déclarée.*
   **Test d'abord** (ADR-0001 ligne 37), dans `discussion.service.test.ts` sur le modèle de « prévient le
   Coordinateur National sous la condition que le dossier soit complet » : dossier complet **et** étape déjà
   validée pour ce chef ⇒ `DOSSIER_A_VALIDER` n'est pas envoyé. Il échoue aujourd'hui. Les lignes 2 et 6 de
   l'ADR-0006 restent vertes (étape non validée). Ce fichier mocke `EtapeService.estDossierComplet` et
   `estValideePourChef` : ces mocks changent avec le module `Dossier` (règle 3).
   **Invariant à écrire pour l'unification des deux « dossier complet »**, avec **une seule fixture** passée
   aux deux entrées du module : `validerEtape` accepte ⟺ le chef figure dans la liste « à valider » de son
   étape (il échoue aujourd'hui sur le chef déjà validé : le service accepte, la liste l'exclut) ; un second
   test sépare les notions (chef validé : *complet* vrai, *à valider* faux). **À figer au passage** :
   `estDossierComplet` est faux pour une étape sans objectif ; la comparaison est une égalité stricte ;
   `estDossierComplet` lit le niveau lui-même alors que `chefsAReviserPourEtape` le reçoit de l'appelant :
   un seul des deux modes survit.
3. **Une ligne de suivi pourrait disparaître en silence** (carte H) : **pas un bug atteignable, donc pas de
   test rouge.** `SuiviService.getEnAttente` lit la liste d'étapes, calcule `aValider` **sur cette liste**, puis
   renvoie **cette même liste** : chaque `aValider.etapeId` est dans `enAttente.etapes` par construction, et la
   branche `[]` du `flatMap` de `lignesEnAttente` n'est atteignable que par des données fabriquées (un test) ou
   une évolution future de `getEnAttente`. Note de règle 2 : « Non atteignable : `aValider` est calculé sur la
   liste d'étapes qu'il est ensuite cherché dans. Refermé par le contrat (le dossier porte son étape), pas par
   un test rouge. » Le contrat est décrit dans « Fichiers concernés » (carte H) : une erreur de type remplace
   l'état inatteignable, et le test pur qui le décrirait ne peut plus s'écrire. Un test de composition (les
   `etapeId` de `aValider` sont inclus dans les `id` des étapes) protège le contrat sans prouver plus que le
   code. Symptôme si la branche était atteinte : le compteur d'onglet dirait 3 pendant que la liste montre 2.
4. **La règle de déblocage est testée deux fois par deux portes** (carte C) : après le changement,
   `etape.service.test.ts` ne reteste plus la règle, seulement la **traduction du motif en message**.
   Ce n'est pas un bug mais un risque de divergence : le test qui le prouve est un cas de refus où le
   message du service doit correspondre au motif rendu par `lib/parcours.ts`, comparé à des constantes
   nommées (les messages actuels ne sont protégés par aucun test, voir Q1).

- [x] Zone 4 terminée — code et tests faits le 01/12/2026 ; **passe manuelle faite, tout est conforme, avec une
      anomalie connue non reproduite** (règle 9 : les cases de `docs/fonctionnalites.md` §1.2, §1.3, §1.5, §1.6, §2.1,
      §2.3, §2.4, §3.3, §4.1 et §4.3, dont les nouvelles marquées « zone 4 »). **Anomalie connue :** la fenêtre d'une
      justification se rouvre après « Précédent » (observée une fois en mode téléphone, sans effet sur les données) ;
      elle n'a pas pu être reproduite et est reportée à la passe finale de la phase 3 (§4 de ce plan).

      **Passe manuelle (mainteneur, 01/12/2026).** Conformes : chemise mobile (le panneau revient replié après
      déployer, désélectionner, resélectionner) ; objectifs ; textes de refus ; suivi (compteurs, retour en page 1) ;
      **deux onglets** sur la même validation (le second se rafraîchit seul, affiche « validé » et son bouton n'est plus
      cliquable). Un **double clic** sur « Valider » est impossible par l'interface (fenêtre puis confirmation) : l'écriture
      conditionnelle est donc une défense en profondeur contre un appel direct ou deux onglets rapprochés, prouvée par
      les tests et non par un geste. Écart sur « Précédent » dans l'espace référent : accepté comme comportement voulu, voir « Restent ouverts ».
      **Anomalie sur le tableau de bord du chef, non reproduite** : le mainteneur a observé une fois, en mode
      téléphone, la fenêtre d'une justification se rouvrir après « Précédent » (parcours : notification, ouverture,
      fermeture, `/progression`, « Précédent »). Reproduction tentée le 01/12/2026 sur l'environnement de test, avec
      l'extension Chrome : en affichage bureau (fermeture par la croix, par Échap, fenêtre laissée ouverte, lien
      profond `/?justification=<id>`) et en largeur téléphone de 400 px (tiroir de notifications, clics déclenchés par
      le DOM parce que les clics souris de l'extension expiraient dans cette fenêtre étroite). **Dans les cinq cas la
      fenêtre est restée fermée** : le navigateur a soit restitué la page telle qu'on l'avait quittée (cache de page
      précédente, fenêtre fermée), soit rechargé la page à neuf (aucun paramètre, aucune étape sélectionnée). Aucun
      code modifié : sans cause observée, un test qui échoue serait inventé.

      ✅ Fait — **Quoi.** La règle de déblocage, la règle « dossier complet » et l'assemblage du suivi existent
      chacune en **un seul endroit** ; les deux bugs d'étape revalidée sont corrigés ; le tableau de bord du chef
      n'a plus d'effet qui recopie des props dans le state. Un seul commit : les parties se recouvrent
      (`lib/justification.ts`, `lib/suivi.ts`), le découpage en 4a et 4b ci-dessous sert à la lecture.

      **Où — 4a, cartes C et D (les règles).**
      - `lib/parcours.ts` : `etapeEstAccessible` (booléen) devient `accessibilite(etape, contexte)` →
        `{ accessible: true } | { accessible: false, motif }`, quatre motifs dans l'ordre de priorité figé par un test
        (niveau, spécialité, livret Servir) ; `MESSAGES_REFUS_ACCES` (un texte par motif, `Record<MotifRefus, string>` :
        un motif sans texte ne compile pas). Rien d'autre n'a été touché dans ce fichier.
      - `services/etape.service.ts` : `autoValiderJalon` ne réécrit plus la règle (traduit le motif) ;
        `estAccessiblePourChef` devient `verifierAcces` → `ServiceResult` avec le texte du motif, que
        `preparerSoumission` (`justification.service.ts`) renvoie à la place de « Cette étape n'est pas encore
        débloquée ». `estDossierComplet` et `estValideePourChef` quittent `EtapeService`.
      - `services/dossier.service.ts` (nouveau, **module de fonctions**, + test) : `getEtatDossier(chefId, etape)` →
        `{ estComplet, estValidee }`, `estValideePourChef`, `getChefsAValider(etape)`, `getDossiersAValider(etape)`.
        **Une seule implémentation** de « complet » (`chefsAvecDossierComplet`), deux entrées (un chef, ou tous les
        chefs de l'étape). Il n'importe ni `EtapeService` ni `ReferentService` : plus de cycle.
      - `lib/justification.ts` : `estJustificationValidante(justification, niveau)` remplace
        `filtreJustificationsValidantes` (le fragment `where` Prisma quitte `lib/`, que six composants client
        importent : la requête lit les justifications aux deux statuts validants et le filtre « strict selon le
        niveau » se fait en JavaScript, testé) ; `estAValider(etat)` (complet **et** pas déjà validée) et
        **`refusDeValidation({ type, aLeDroit, peutTraiterCeChef, etat })`** : le texte de refus de la validation
        d'une étape, **une seule fonction** appelée par `verifierValidation` (serveur) et par `chargerDossier`
        (écran), donc même texte et même priorité des deux côtés ; elle renvoie `null` exactement quand le dossier
        est à valider. `MESSAGE_ETAPE_VALIDEE` descend de `referent.service.ts` (cycle) et s'appelle
        `MESSAGE_REVALIDATION_REFUSEE` ; `MESSAGE_ETAPE_DEJA_VALIDEE` s'appelle `MESSAGE_RETOUR_EN_ARRIERE_REFUSE`
        (les deux noms disent le contexte, voir plus bas).
      - `referent.service.ts` : `chefsAReviserPourEtape` disparaît (`getDashboard` appelle `getDossiersAValider`) ;
        `lireContenuDossier` lit l'étape d'abord (son niveau), puis le reste en parallèle. `discussion.service.ts` :
        `prevenirSiDossierAValider` (ex-`prevenirSiDossierComplet`) n'envoie plus « Dossier prêt à valider » pour une
        étape déjà validée. `suivi.service.ts` et `suivi-etape3.service.ts` appellent `getDossiersAValider`.
      - Contrat (carte H, fait ici parce que `getDossiersAValider` le produit) : `ChefAReviser { chef, etapeId,
        etapeName }` devient `DossierAValider { chef, etape: { id, name, niveau, type } }` ; `type` rejoint
        `ETAPE_SUIVI_SELECT`. `lignesEnAttente` n'a plus de `Map` ni de `flatMap`, et `ouvrable` se décide par le
        **type** de l'étape (`estEtape3`). Renommages (glossaire : « un dossier à valider », pas « révision ») :
        `DossiersAValiderList`, prop `dossiersAValider` ; `RevisionPanel`, simple passe-plat, est supprimé.

      **Où — 4b, carte H et effets.**
      - `services/suivi-espace.service.ts` (nouveau, + test) : `getSuivi({ espace, perimetre, peutGerer })` porte
        les quatre lectures et les calculs (`lignesEnAttente`, `syntheseParEtape`, compteurs) ; `SuiviValidations`
        n'affiche plus que le résultat. `LigneAttente` porte son ancienneté (`jours`), donc `LigneAttenteDatee`
        disparaît. Knip : `EcussonARemettreLigne`, `LigneAttenteDatee`, `RemisePassee` n'ont plus d'export.
      - Statut à la soumission (Q6) : `justificationALaSoumission(type, niveau, maintenant)` (`lib/justification.ts`)
        est appelée par `submitCompetence` **et** par `JustificationModal` (statut optimiste) : le choix
        « validée d'office ou soumise » n'est plus écrit qu'à cet endroit (`soumettreAEvaluation` écrit toujours
        `SOUMISE` en dur : c'est son rôle). `creerIdTemporaire` / `estIdTemporaire` remplacent trois `"temp-"` en dur.
      - Effets supprimés (ESLint 17 → 8 erreurs) : `DashboardClient` (3 effets et une directive sans raison),
        `JustificationModal`, `ObjectifPanel`, `contentChemise`, `EnAttente` (+ le `useMemo` de `chemiseModel`).
        Comment : la sélection d'étape est un **identifiant** (l'étape se déduit de `etapes`) ; les liens profonds
        `?etape=` et `?justification=` sont lus par la **page serveur** (`cibleDuLien`, `lib/lien-profond.ts`, +
        test) et passés en props ; `JustificationModal` est rendue avec `key={modale.cle}` (`useOuvertureModal`,
        déplacé de `components/admin/` à `components/ui/` puisqu'il sert hors admin, avec une cible initiale
        paresseuse et `etatInitialModal` testé) ; le marquage « lu » est dans le gestionnaire d'ouverture de
        `ObjectifPanel` ou, pour le lien profond, dans un effet **sans `setState`** ; `ObjectifPanel` et
        `contentChemise` suivent leur prop (sous-onglet visé, étape sélectionnée) par **ajustement de l'état pendant
        le rendu** (modèle : `lastInitialEtapes` de `DashboardClient`), parce qu'une `key` remonterait le panneau ;
        `EnAttente` range ses filtres **et** la page dans un seul état (changer un filtre revient à la page 1 par
        construction).

      **Comment les bugs sont prouvés (règle 2).**
      1. *Étape revalidable (ADR-0001 ligne 36).* Test d'abord, **sur le code d'avant** : avec
         `chefEtapeStatut.findUnique` qui renvoie `VALIDE`, `validerEtape2` et `validerEtape3` répondaient
         `{ success: true }`, `upsert` et `prevenir` étaient appelés (2 échecs) ; `autoValiderJalon` réécrivait un
         Jalon déjà validé (1 échec). Après : refus `MESSAGE_REVALIDATION_REFUSEE` (étapes) ou `MESSAGE_JALON_DEJA_VALIDE`
         (Jalon), ni `upsert` ni `prevenir`. Le contrôle est le même pour les deux : `getEtatDossier` pour les étapes
         à obtenir, l'ensemble des étapes déjà lues par `getParcoursDuChef` pour le Jalon (aucune requête de plus).
      2. *« Dossier prêt à valider » pour une étape déjà validée (ADR-0001 ligne 37).* Test d'abord : la condition
         passée à `prevenirSi` valait `true` pour un dossier complet d'étape déjà validée (1 échec). Après : `false`.
      3. *Ligne de suivi perdue (carte H).* **Non atteignable** : `aValider` est calculé sur la liste d'étapes dans
         laquelle `lignesEnAttente` le recherchait ensuite. Refermé par le contrat (le dossier porte son étape), pas
         par un test rouge ; `suivi.service.test.ts` verrouille le contrat (l'étape de chaque dossier à valider figure
         dans `etapes`) et `suivi-espace.service.test.ts` que chaque compteur d'onglet égale le nombre de lignes de
         sa sorte.
      4. *Règle de déblocage testée deux fois.* `parcours.test.ts` porte la règle et la priorité des motifs ;
         `etape.service.test.ts` ne teste plus que la **traduction** du motif en message, comparée à
         `MESSAGES_REFUS_ACCES`. L'invariant de la carte D (« le service accepte ⟺ le chef figure dans la liste ») est
         dans `dossier.service.test.ts`, avec **une seule fixture** et cinq chefs (complet, déjà validé, incomplet,
         objectif ajouté après la validation, statut qui ne compte pas).

      **Caractérisations ajoutées (décisions déjà prises, figées).** Étape sans objectif jamais complète ; égalité
      stricte (plus de validations que d'objectifs ≠ complet) ; un objectif ajouté après la validation rend le
      dossier incomplet sans défaire la validation (Q3, hors zone) ; une spécialité déclarée sur la plateforme débloque
      le Jalon Servir (Q5) ; les trois sortes de lignes d'une Étape 2 sont visibles sans lien à la Commission et à la
      Coordination (Q4 a, ADR-0004).

      **Écarts au plan, avec leur raison.**
      - **Le module prend `{ id, niveau }` et non `etapeId`** : tous les appelants ont déjà lu l'étape, passer l'`id`
        seul coûtait une requête de plus par étape (3 → 4) dans `getEnAttente("tout")` et dans le compteur du layout
        du Coordinateur, que la zone voulait garder à son coût. `verifierValidation`, `lireContenuDossier` et
        `getJustificationANotifier` ajoutent `niveau` à leur `select`, que le navigateur ne reçoit jamais
        (`chargerDossier` ne renvoie toujours que `{ id, name }`, ADR-0001 ligne 33).
      - **`getEtatDossier` renvoie deux booléens et non un état unique** : « validée mais incomplète » existe (Q3).
      - **Deux constantes « déjà validée » gardées, renommées par leur contexte** (décision de la zone, la
        relecture a demandé qu'elle soit écrite) : `MESSAGE_REVALIDATION_REFUSEE` (« Cette étape est déjà validée pour
        ce chef » : on ne revalide pas) et `MESSAGE_RETOUR_EN_ARRIERE_REFUSE` (« …on ne peut plus revenir en arrière » :
        on n'annule rien après la validation). Une troisième, `MESSAGE_JALON_DEJA_VALIDE` (« Tu as déjà validé cette
        étape »), vit dans `etape.service.ts` avec les textes de Jalon : le Jalon se lit côté chef, au tutoiement
        comme `MESSAGES_REFUS_ACCES`, et n'a pas de dossier.
      - **Deux lectures de « déjà validée », pas une** : pour les étapes à obtenir, `getEtatDossier` (le dossier) ;
        pour un Jalon, l'ensemble des étapes validées que `getParcoursDuChef` a déjà lu (aucune requête de plus, un
        Jalon n'a pas de dossier). Les deux lisent la même ligne `ChefEtapeStatut` `VALIDE`.
      - **Priorité du texte de refus, décidée ici** : pas le droit, puis son propre dossier, puis étape déjà validée,
        puis dossier incomplet (celle du serveur, qui ne dit rien de l'état à qui n'a pas le droit). L'écran
        l'adopte : un acteur sans droit sur une étape déjà validée lit désormais le refus de droit, plus
        « déjà validée » (changement visible n° 6 ci-dessous). ADR-0001 mis à jour.
      - **Un cinquième texte hors motif** : `verifierAcces` répond `MESSAGE_ETAPE_INTROUVABLE` pour une étape qui n'existe
        pas (avant : le texte « pas encore débloquée »). `accessibilite` ne produit que les quatre motifs.
      - **`chargerDossier` reste dans `referent.service.ts`** (la zone 1 prévoyait « il suivra le module Dossier » : il
        l'appelle maintenant, `acces.service` ne devait pas importer `dossier.service`).
      - **Le type `Dossier` de `referent.service.ts` n'est pas renommé** : le module nouveau n'exporte que des
        fonctions, il n'y a pas de collision.
      - **`estJalonBloquant` reste dans `progression/page.tsx`** : ce sont deux filtres d'une ligne sur une liste déjà
        chargée, la règle est dans `lib/parcours.ts`, et la sortir ne supprimait aucune copie.
      - **Clé d'onglet `a-reviser` et texte « Dossiers complets à réviser » gardés** : la clé est dans une URL
        (`lib/espaces-suivi.ts`), comme la route `/referent/revision` ; le texte est visible (règle 1).
      - **`getDashboardEtapesForChef` n'est pas resserré** (règle 10, vérifié) : il envoie les lignes complètes `Etape`,
        `Objectif` et `Justification` **du chef lui-même**, rien d'un autre utilisateur ; les resserrer demande de
        réécrire `EtapeAvecObjectifs` (`Etape & …`), utilisé par une dizaine de composants : zone 7.
      - **Selects resserrés** : `JUSTIFICATION_SUIVIE_INCLUDE.objectif` (`id`, `code`, `description`, `type` ; le
        typage montre que rien d'autre n'était lu), les deux `findFirst` de `justification.service.ts`.

      **Changements visibles voulus (règle 1), à vérifier à la main.**
      1. Une étape déjà validée refuse une seconde validation (écran périmé, deux onglets, appel direct) ; un Jalon
         déjà validé aussi.
      2. Un refus de déblocage dit **pourquoi** (quatre textes, dont deux nouveaux) au lieu de « pas encore débloquée »
         pour la soumission.
      3. Le Coordinateur ne reçoit plus « Dossier prêt à valider » pour une étape déjà validée.
      4. **Sur le tableau de bord, un rafraîchissement des données ne ramène plus à l'onglet « Objectif »** : l'ancien
         effet le forçait à chaque changement de `etapes`, y compris quand une nouvelle notification déclenchait le
         rafraîchissement pendant qu'on lisait l'onglet « Notification ». Choisir une étape (ou recliquer la même)
         ramène à « Objectif ». Un lien profond (`?etape=`, `?justification=`) n'est appliqué qu'à l'arrivée sur la
         page, plus quand elle est déjà affichée (aucun lien de l'app ne pointe vers `/?…` depuis `/`). L'adresse est
         nettoyée dès qu'elle porte une requête (l'ancien code ne nettoyait que `?etape=` et `?justification=`), et la
         fenêtre ouverte par `?justification=` garde sa cible à la fermeture, donc son animation de sortie se joue.
      5. Dans le suivi, changer un filtre ramène à la page 1 (c'était déjà le cas ; ce n'est plus un effet).
      6. Sur la page d'un dossier, un acteur qui n'a **pas le droit** de valider lit le refus de droit (« Seul le
         référent assigné… », « Seul le Coordinateur National… ») même quand l'étape est déjà validée, au lieu de
         « Cette étape est déjà validée pour ce chef » : l'écran suit la priorité du serveur.

      **Décisions qui s'appliquent aux zones suivantes.**
      - Toute question « ce dossier est-il complet / à valider / validé ? » passe par `services/dossier.service.ts` et
        `estAValider` : ne jamais recompter dans un service ou un composant. Un test qui mocke `EtapeService` pour ces
        trois questions n'a plus rien à mocker : il mocke `@/services/dossier.service`.
      - Un nouveau motif de refus de déblocage = une valeur de `MotifRefus`, un texte dans `MESSAGES_REFUS_ACCES`
        (compile-time), un cas dans `parcours.test.ts`.
      - Un lien profond du tableau de bord passe par `cibleDuLien` (page serveur), jamais par un effet de
        `DashboardClient`. **Zone 5** : le 3e mécanisme de fraîcheur (`RafraichirSiDejaAffiche`) n'a pas bougé ; le
        `revalidatePath` des actions de justification (« / » seulement) est inchangé.
      - `useOuvertureModal` est dans `components/ui/` (guide §1 et §5 mis à jour).

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille ; quatre MOYEN, tous traités.** (1) Le texte
      « pourquoi on ne peut pas valider » était écrit deux fois avec deux priorités (écran et serveur) : une seule
      fonction, `refusDeValidation`, testée sur les quatre états du dossier et sur la priorité, et un test sur le
      service **et** un sur l'écran figent « le droit d'abord, même sur une étape déjà validée ». (2) « Un seul
      contrôle déjà validée » n'était pas tenu ni la différence des constantes écrite : décision consignée
      ci-dessus, constantes renommées par contexte. (3) Le test d'invariant disait « le service de validation » mais
      n'appelait que `getEtatDossier` : il appelle maintenant aussi `refusDeValidation`, sur les cinq chefs de la
      fixture unique. (4) Une garde « déjà validée » qui repose sur une lecture avant l'écriture laisse une fenêtre :
      **voir « Restent ouverts »**. MINEUR corrigés : deux avertissements `jsx-sort-props` ; la forme d'étape
      `{ id, name, niveau, type }` n'est plus écrite qu'une fois (`EtapeSuivie`, dérivée de `Etape`) ; `EtapeDuDossier`
      n'est plus exportée ; `refusAcces` → `buildResultatAcces` ; `reviseHref` → `hrefDuDossier` ; titre « ADR-0004
      cas 7 » ; docs vivantes (`etape-3-profils.md`, ADR-0001, ADR-0004, glossaire : « dossier à valider »).
      **Laissés, avec leur raison :** `getChefsAValider` reste exporté (l'invariant du test l'appelle, c'est une entrée
      du module) ; le test de la ligne 37 vérifie la **condition** passée à `prevenirSi`, pas l'absence d'envoi de
      bout en bout (le `try/catch` de `prevenirSi` est prouvé avec la vraie interface par les tests ADR-0006) ;
      `verifierValidation` (40 lignes) et `preparerSoumission` (34) étaient déjà au-dessus du seuil avant la zone,
      aucune fonction ne l'a franchi à cause d'elle (`lignesEnAttente` passe de 49 à 43) ; `lireContenuDossier` lit
      l'étape avant le reste (un aller-retour en série de plus, son niveau est nécessaire à `getEtatDossier`) ; docs
      historiques (`etape-3-profils.md` §« Fait », `espaces-commission-coordination.md`) qui nomment encore
      `etapeEstAccessible` et `chefsAReviserPourEtape` : ce sont des journaux de phases terminées.

      **Relecture de la partie 4b (`relecteur-qualite`, sur le commit) : aucun GRAVE ; trois MOYEN, un corrigé, deux
      portés ci-dessous.** Corrigé : `contentChemise` déduisait « déployé » en comparant l'identifiant, ce qui oubliait
      le retour sur la même étape (sélectionner A, déployer, désélectionner, resélectionner A : le panneau revenait
      déployé) ; il se remet maintenant à zéro par ajustement pendant le rendu. Porté : (a) les deux effets de
      `DashboardClient` (nettoyer l'adresse, marquer « lu » pour le lien profond) ne figuraient pas dans les
      exceptions du guide : **exception ajoutée au guide** (§5 « Effets ») ; (b) le bouton
      « Précédent » après un lien profond (voir « Restent ouverts »). MINEUR corrigés : `key={targetSubTab ?? ""}`
      remontait le panneau pour un sous-onglet `null` (régression sur mobile) : remplacé par l'ajustement pendant le
      rendu, qui ignore `null` comme l'ancien effet ; `LigneAttente.depuis`, devenu mort, supprimé ; `marquerNotificationsLues`
      n'est plus exportée par un fichier de composant ; mises à jour fonctionnelles dans `EnAttente` (type renommé
      `EtatListe`) ; cible initiale paresseuse et `etatInitialModal` testé ; remises à zéro redondantes de
      `JustificationModal` supprimées ; test du suivi sur les trois espaces et synthèse non vide ; `valideeAt` asserté
      dans les tests de `submitCompetence` ; ligne 171 du guide. **Laissés :** `useOuvertureModal.ts` reste en camelCase et hors
      du barrel de `components/ui` (c'est un hook, comme `useSoumissionModal.ts` et `useDiscussionThread.ts`) ;
      `cibleDuLien` parcourt les étapes même sans `?justification=` (sans coût) ; un `selectedEtapeId` d'étape
      disparue n'est pas effacé et se resélectionne si l'étape revient (cas sans exemple réel).

      **Course entre deux validations (double clic) : corrigée après la relecture, sur décision du mainteneur.**
      « Déjà validée » ne reposait que sur une lecture avant l'écriture, et `enregistrerValidation` était un `upsert`
      inconditionnel : deux requêtes simultanées passaient toutes les deux et le chef recevait deux « Félicitations ».
      `enregistrerSiPasDejaValidee` (`etape.service.ts`) écrit maintenant **de façon conditionnelle** :
      `updateMany` sur les lignes dont le statut n'est pas `VALIDE`, puis `create` si rien n'a été mis à jour ; la
      contrainte `@@unique([chefId, etapeId])` fait échouer la seconde requête avec `P2002`, lue comme « déjà validée »
      (toute autre erreur remonte). `validerEtape` et `autoValiderJalon` refusent alors (`MESSAGE_REVALIDATION_REFUSEE`,
      `MESSAGE_JALON_DEJA_VALIDE`) et `prevenir` n'est appelé que pour l'écriture qui a eu lieu. **Pas de transaction
      `Serializable`** : un `updateMany` conditionnel et un `create` sous contrainte d'unicité sont déjà atomiques côté
      base, alors qu'une transaction sérialisable aurait fait perdre la seconde requête par un *deadlock* (message
      d'erreur générique, comme pour les rôles en zone 1) au lieu d'un refus lisible. Prouvé à deux niveaux : trois
      tests d'abord rouges sur le code d'avant (deux validations simultanées d'une étape et d'un Jalon réussissaient
      toutes les deux, le chef était prévenu deux fois ; une autre panne de base était avalée), puis verts, avec une
      base simulée qui n'accepte qu'une écriture ; et `lib/contraintes-schema.integration.test.ts` vérifie sur la
      **vraie** base (transaction annulée) que la mise à jour conditionnelle ne touche pas une ligne `VALIDE` (0 ligne)
      et que le doublon est refusé par `P2002`. Le test d'intégration ne tourne qu'avec la base locale démarrée. Le
      statut d'une étape déjà `EN_COURS` est mis à jour sans `create`, comme l'ancien `upsert` (cas couvert par le
      test de la mise à jour).

      **Restent ouverts.**
      - **Bouton « Précédent » après un lien profond : comportement attendu, décision du mainteneur (01/12/2026),
        rien à corriger.** Observé dans l'**espace référent** : après `/referent/dashboard?etapeId=…&justification=…`
        puis une autre page tapée dans la barre d'adresse, « Précédent » recharge la page avec les mêmes paramètres et la
        fenêtre de la justification se rouvre. Cet espace ne nettoie jamais son adresse et son code n'a pas changé en
        zone 4 (seul le renommage de `dossiersAValider`) : `ReferentValidationModal` rappelle
        `markNotificationsAsReadForJustification` à chaque ouverture. Effet de bord : **une requête** (l'action serveur,
        suivie du rafraîchissement des quatre `revalidatePath`), et **aucune donnée modifiée**
        (`markAsReadForJustification` filtre `lue: false` et ne réécrit pas `lueAt`). Même composant, donc même
        comportement attendu en Commission (`/commission/evaluations`) et en Coordination (`/coordination/validations`).
        Ce n'était pas le mécanisme que la relecture avait nommé (cache de navigation interne de Next) : un chargement
        complet ne passe pas par `staleTimes`.
      - **Anomalie connue non reproduite : fenêtre de justification rouverte après « Précédent » (tableau de bord du
        chef).** Observée **une fois** par le mainteneur en mode téléphone, **sans effet sur les données** (le
        marquage « lu » ne touche que les notifications non lues et ne réécrit pas `lueAt`). Non reproduite sur
        l'environnement de test (voir « Passe manuelle » ci-dessus), ni en bureau ni en largeur téléphone. Ce que le
        code garantit : une page chargée sur `/` sans paramètre ne peut pas ouvrir de fenêtre (`cibleDuLien`, testé),
        et une page restituée par le navigateur garde l'état de sa sortie ; rien dans l'application ne conserve une
        fenêtre ouverte d'un chargement à l'autre (aucun stockage de session, aucun gestionnaire d'historique). **Non
        vérifié :** un vrai téléphone, la version en ligne, le geste exact (bouton Précédent, geste du système) et le
        navigateur du mainteneur, dont le comportement de restitution de page peut différer. **À vérifier sur un vrai
        téléphone, sur la version en ligne, à la passe finale de la phase 3** (§4). Si elle se reproduit : trouver la
        cause, l'écrire en test qui échoue, corriger.
      - **Règles de guide proposées par la relecture 4b : la première est appliquée** (décision du mainteneur,
        01/12/2026) — §5 « Effets » déclare l'exception « effet joué parce que le composant s'affiche, sans
        `setState` » (nettoyer l'adresse, marquer « lu » pour un lien profond : les deux effets de `DashboardClient`)
        et précise « un nettoyage quand il y a quelque chose à nettoyer ». **Non appliquées :** §5 « State » — un état lié à
        l'identifiant d'une sélection se remet à zéro par ajustement pendant le rendu, pas par une comparaison
        d'identifiant qui oublie le retour à la même valeur ; §3.5 — ce que fait un composant d'une Server Action lancée
        sans clic dont il ignore le résultat ; §1 / §4 — où vit un hook partagé (`components/ui/`).
      - Règles de guide proposées par la relecture, **non appliquées** : un texte de refus affiché et renvoyé par une
        seule fonction pure ; un test qui annonce « A ⟺ B » appelle les deux entrées réelles ; une garde « déjà fait »
        se pose dans l'écriture conditionnelle.
      - Le texte visible « Dossiers complets à réviser » et la clé d'URL `a-reviser` (vocabulaire du glossaire)
        restent à décider.

      **`npm run check`, règle de la zone : aucune erreur nouvelle, et neuf de moins.** `tsc` OK ; ESLint **8 erreurs**
      (17 au départ : les neuf de la zone sont parties, directive sans raison de `DashboardClient` comprise ; les 8
      restantes sont celles de la zone 7, `ReferentDashboardClient.tsx:74` comprise) et 78 avertissements (82) ;
      Knip **3** (6 : les trois exports morts de la zone) ; Vitest **933 verts** dont 3 d'intégration (870 au départ) ; `next build` OK.
      `npm run check` s'arrête donc encore à ESLint, comme au départ, pour les erreurs de la zone 7.

---

## Zone 5 — Fraîcheur (carte G)

**Objectif** : « quels écrans montrent cette donnée » est écrit **une fois**, et les trois mécanismes
de rafraîchissement deviennent optionnels au lieu d'être le filet qui masque des `revalidatePath`
incomplets.

### Questions métier — faites le 01/12/2026

- [x] **Séance de questions métier faite** (`/grill-with-docs`)

Les cinq questions sont tranchées. Tout est consigné dans
l'[ADR-0007](./adr/0007-fraicheur-des-ecrans.md) :

1. **Les écrans de celui qui agit sont justes dès qu'il les ouvre**, sans passer par une version
   périmée. La liste des écrans est écrite une fois par **écriture** (le mot ; « évènement » reste
   réservé aux six qui notifient) : seize écritures, dérivées des écrans réels, dans le tableau de
   l'ADR. Elle ne dépend pas du rôle. Deux points restent à vérifier en écrivant le test : `/profil`
   pour l'accueil terminé, la barre latérale pour une étape créée par l'admin.
2. **Pour les écrans des autres, le délai va jusqu'à leur prochaine navigation** : la sonde de 30 s est
   un pansement à retirer. Deux promesses de `docs/fonctionnalites.md` (§1.2 ligne 100, §3.1 ligne 291)
   disparaissent avec elle.
3. **La discussion est une messagerie** : le message de l'autre et la clôture du fil arrivent seuls en
   quelques secondes (7 s, valeur gardée). Le rechargement de `useDiscussionThread` est une exigence, à
   réparer et non à retirer.
4. **Le compteur de la barre latérale et la liste de l'écran viennent du même instant à chaque
   navigation.** Lu dans la doc de Next (un layout partagé n'est pas rechargé à chaque navigation), pas
   observé à l'écran : **à vérifier à l'écran avant d'implémenter**.
5. **Un écran qui montre la copie en cache se corrige seul en environ une seconde, sans bandeau, et
   aucun écran ne choisit ce rafraîchissement** : le cache de 5 minutes est gardé (choix du commit
   `e5c8b1b`), le mécanisme aussi, mais son montage passe dans le socle et un test échoue si un écran
   en sort.

Deux écarts de l'énoncé, corrigés par la séance : le « bug 1 » confondait les écrans de celui qui agit
et ceux des autres (voir plus bas), et il y a **16 sites de montage**, pas 17.

### Fichiers concernés

- `actions/dashboard/competence.actions.ts:40`, `justification.actions.ts:34`,
  `realisation.actions.ts:59` (ne revalident que `"/"`),
  `actions/notification/notification.actions.ts:95-98`, `actions/suivi/remise.actions.ts:97-99`
  (`revaliderSuivi()` privé, **premier exemplaire** du module à créer).
- À créer : un module qui traduit une **écriture** en routes
  (`revaliderApres("justification-soumise")`), avec son `.test.ts` (une écriture → une liste
  attendue ; les seize écritures sont dans l'ADR-0007). Emplacement cible : `src/lib/revalidation.ts` (pur : il **renvoie** la liste) + l'appel
  `revalidatePath` dans les actions, pour respecter §3.3 « faire OU renvoyer ».
- `components/application/rafraichissement/RafraichirSiDejaAffiche.tsx` (le `Set<string>` au niveau
  module, l. 6), `RafraichissementArrierePlan.tsx:39` (le `crypto.randomUUID()` par rendu),
  `RafraichissementSurNotification.tsx` (sonde 30 s), `components/discussion/useDiscussionThread.ts`
  (recharge 7 s, + ses erreurs `react-hooks/refs:55` et `set-state-in-effect:84`).
- Les **16 sites** où `RafraichirSiDejaAffiche` est monté à la main (via `RafraichissementArrierePlan`).
  `SuiviValidations` et `DossierEtape3` couvrent chacun plusieurs routes ; `/signaler-un-bug` n'en a aucun.

### Écarts au guide corrigés

§2 (la liste des écrans concernés recopiée dans chaque action), §4 « Écrire des données : Server
Action puis `revalidatePath` des pages concernées », §5 « Effets » (les sondages), §3.4 « Pas de code
mort » (un montage manuel oublié ne signale rien).

### Fonctionnalités concernées

§1.2 (« quand une nouvelle notification arrive, la page se rafraîchit d'elle-même »), §1.3 (« après
envoi, le statut se met à jour sans rechargement »), §1.4 (fil de discussion), §3.1 (« la page se
rafraîchit à l'arrivée d'une notification »), §2.1 / §3.3 / §4.3 (compteurs et onglets de suivi).

**À changer quand la sonde de 30 s est retirée** (ADR-0007, décision 2) : §1.2 (ligne 100 de
`docs/fonctionnalites.md`) et §3.1 (ligne 291) ne promettent plus que la page se rafraîchit seule à
l'arrivée d'une notification. Le fichier est modifié **avec** la suppression de
`RafraichissementSurNotification`, pas avant : le comportement n'a pas encore changé. §1.3 (« après
envoi, le statut se met à jour sans rechargement ») reste tenu par la décision 1.

### Bugs à corriger dans cette zone

1. **Les écritures ne revalident pas les écrans qui affichent leur résultat.** Test d'abord, un par
   ligne du tableau de l'[ADR-0007](./adr/0007-fraicheur-des-ecrans.md) : `revaliderApres(ecriture)`
   renvoie **exactement** la liste de la ligne. Les écarts réels :
   - `postMessage`, `validateRealisation` et `annulerValidationRealisation` (lignes 3 à 5) ne
     revalident rien ; `ReferentDashboardClient` compense par un `router.refresh()` à la fermeture de la
     modale ;
   - la justification soumise ou annulée (lignes 1 et 2) ne revalide que `"/"`, et `/admin/dashboard`
     n'est jamais revalidé par les écritures des lignes 13 à 16 ;
   - l'étape validée et l'accueil terminé vident tout le cache (`revalidatePath("/", "layout")`) ;
   - la notification lue revalide trois écrans d'espace qui n'affichent aucune notification (ligne 11).

   Ce n'est **pas** « cinq routes de suivi pour une justification soumise » : ces écrans sont ceux
   d'autres personnes, que `revalidatePath` n'atteint pas (décisions 2 et 4 de l'ADR).
2. **Le `Set` de `RafraichirSiDejaAffiche` grossit sans borne** (une entrée par navigation). Le
   mécanisme est **conservé** (décision 5) : son identifiant ne doit plus être régénéré à chaque rendu
   serveur, et son montage passe dans le socle. Test d'abord : l'ensemble des rendus gardés ne grossit
   pas d'une entrée par navigation, et un test échoue si un écran de `(app)` monte le mécanisme lui-même
   ou n'est pas couvert.
3. **Le compteur de la barre latérale peut contredire la liste de l'écran** (décision 4). Lu dans la
   doc de Next, **à vérifier à l'écran avant d'implémenter** : si le constat se confirme, le compteur et
   la liste doivent venir du même instant à chaque navigation.

- [x] Zone 5 terminée
      ✅ Fait — **Quoi.** Une écriture a **une** liste d'écrans, écrite une fois ; les actions la lisent au lieu de
      la recopier. Le mécanisme de rafraîchissement n'est plus monté écran par écran, la sonde de 30 s est partie, le
      fil de discussion se recharge sans les deux erreurs ESLint.

      **Où.**
      - `lib/revalidation.ts` (nouveau, + test) : `ecransApres(ecriture)` (pur, renvoie la liste de l'ADR-0007) et
        `revaliderApres(ecriture)`, **le seul appel de `revalidatePath` de l'app**. 15 identifiants pour les 16 lignes
        (les lignes 3 et 4 partagent `message-envoye`). La barre latérale est une cible nommée (`BARRE_LATERALE`), réalisée
        par `revalidatePath("/", "layout")` ; une route à paramètre (`/admin/etapes/[id]`) par `revalidatePath(chemin, "page")`.
      - Les actions d'écriture appellent `revaliderApres` : `actions/dashboard/{competence,justification,realisation}`,
        `actions/etape/etape` (`validerEtape`, `validerJalon`), `actions/profil/{accueil,progression}`,
        `actions/notification/notification`, `actions/suivi/remise` (son `revaliderSuivi()` privé disparaît),
        `actions/discussion/discussion` (qui ne revalidait **rien**), et les cinq `admin/_actions` (`user`, `assignation`,
        `etape`, `objectif`, `formation`). `modifierValidation` et `autoriserValidation` factorisent les deux actions de
        validation de `discussion.actions.ts` (modèle : `autoriserDemande` d'`assignation.actions.ts`).
      - `eslint.config.mjs` : `next/cache` / `revalidatePath` restreint dans **les deux** blocs `no-restricted-imports` (ils
        s'écrasent), avec les restrictions factorisées en constantes ; un troisième bloc garde aux tests d'`app/` et d'`actions/`
        les restrictions Prisma et email sans `next/cache`. Le tableau §6 du guide est mis à jour.
      - Socle : `components/application/rafraichissement/RafraichirALaNavigation.tsx` (ex-`RafraichirSiDejaAffiche`, sans props, `usePathname` et `useSearchParams`) monté **une fois**
        dans `(app)/AppClientLayout.tsx` ; `lib/rafraichissement.ts` (+ test) : `adresseDeLEcran(chemin, parametres)` et
        `doitRafraichir(adressePrecedente, adresse)`, sans ensemble gardé (voir « Correction après la passe manuelle »). Supprimés : `RafraichissementArrierePlan`, les 16 montages (pages, `SuiviValidations`,
        `DossierEtape3`), et douze fragments devenus inutiles.
      - Sonde de 30 s retirée : `RafraichissementSurNotification`, `getSignatureNotifications`, `NotificationService.getSignature`
        (+ ses 2 tests), la `signature` des 4 pages, 5 `vi.mock` ; `docs/fonctionnalites.md` §1.2 et §3.1 perdent leur promesse.
      - `components/discussion/useDiscussionThread.ts` : plus de `viewerRef` ni de `useCallback` sur les écritures (la
        fermeture lit `viewer` du rendu courant) ; le chargement initial passe par `getThread(...).then(...)` avec annulation
        au démontage, et `appliquer` range le résultat dans le state. `key={…id}` sur les deux `DiscussionThread`
        (`ReferentValidationModal`, `JustificationModal`). `ReferentDashboardClient` n'appelle plus `router.refresh()` à la
        fermeture de la modale.

      **Comment le bug 1 est prouvé (règle 2).** `actions/discussion/discussion.actions.test.ts` a été écrit **avant** le
      code : sur l'ancien code, 3 de ses 5 tests échouaient (`postMessage`, `validateRealisation` et
      `annulerValidationRealisation` n'appelaient aucun `revalidatePath`), les deux tests « un refus ne revalide rien »
      passaient. `lib/revalidation.test.ts` verrouille une ligne de l'ADR par test (lignes 1 à 16, 17, 18), vérifie qu'aucune
      liste n'a de doublon, la traduction écran → `revalidatePath`, et qu'**aucune écriture n'est restée sans appelant**
      (lecture des sources d'actions). Les autres écarts de la liste (`/admin/dashboard` jamais revalidé, tout le cache vidé
      par l'étape validée et l'accueil terminé, trois routes d'espace revalidées pour rien par la notification lue) sont
      tenus par ces listes, sans test qui échoue avant : ce sont des **valeurs de liste**, qu'aucun test sans navigateur ne
      peut observer sur l'ancien code.
      Bug 2 : `lib/rafraichissement.test.ts` (cas 22 : mille navigations rafraîchissent chacune sans rien garder,
      arrivée sur une adresse jamais ouverte, changement de paramètre seul) et `montage.test.ts` (cas 21 : seul `AppClientLayout` monte le mécanisme, plus aucune sonde).
      **Bug 3 : corrigé après la passe manuelle** (voir « Correction après la passe manuelle »), revérifié à l'écran le 01/12/2026 (cas 25).

      **Écarts au plan, avec leur raison.**
      - **Lignes 3 et 4 de l'ADR : un identifiant, pas deux.** `DiscussionService.postMessage` décide seul de qui est le chef
        (`fromChef`) ; l'action ne le sait pas, et les deux listes sont identiques. Les deux lignes ont chacune leur test.
      - **Ligne 10 : `/progression` en plus** (l'ADR disait `/` et `/profil`) : `AccueilService.terminer` appelle
        `declarerSurPlateforme`, comme la ligne 9. **Ligne 14 : la barre latérale en fait partie** (`etapesSuivies` d'un admin =
        toute étape). Les deux points « à vérifier » de l'ADR sont tranchés **en lisant le code**, consignés dans l'ADR.
      - **`passerAccueil` revalide maintenant** (« terminé ou passé », ligne 10) ; il ne revalidait rien.
      - **L'identifiant du mécanisme est l'adresse complète de la page (chemin et paramètres), pas un identifiant de rendu** : voir l'ADR-0007, « Précisions de
        la zone 5 ». Un identifiant tamponné par le serveur ne peut pas vivre dans le socle (`template.md`, `staleTimes.md`).
        **Étendu ensuite** (forme initiale : seulement le retour sur une adresse déjà vue) : voir « Correction après la passe manuelle ».
      - **La barre latérale vide le cache de l'acteur** (`revalidatePath("/", "layout")`, dans le module seulement) : seule
        prise sur les compteurs tant que la décision 4 est ouverte.
      - **Pas de `useEffectEvent`** dans le hook : la fermeture d'un gestionnaire lit `viewer` du rendu courant, sans effet.

      **Changements visibles voulus (règle 1), à vérifier à la main** (cases de `docs/fonctionnalites.md` §6, « Fraîcheur
      des écrans ») :
      1. Le message d'un évaluateur, la validation d'un objectif et son annulation mettent à jour les écrans de l'acteur sans
         passer par le `router.refresh()` de fermeture de la modale.
      2. L'étape validée ne vide plus « tout » par la liste de ses écrans : chef, traitement, suivi et barre latérale (qui
         reste, elle, le retour au « tout le cache »).
      3. Annuler ou soumettre une justification met aussi à jour les écrans de traitement et de suivi de l'acteur.
      4. Une notification lue ne revalide plus que `/`.
      5. Une page déjà vue se corrige seule au retour, **y compris « Remonter un bug »**, qui n'avait aucun montage.
      6. Plus de rafraîchissement automatique à l'arrivée d'une notification (décision 2) : `fonctionnalites.md` §1.2 et §3.1.
      7. Le fil de discussion garde son rechargement de 7 s (décision 3), qui s'arrête à la fermeture de la modale.

      **Relecture (`relecteur-qualite`) : un GRAVE et trois MOYEN, tous traités ; onze MINEUR traités ou expliqués.**
      - *GRAVE.* L'identité par **chemin seul** ratait les écrans qui ne diffèrent que par les paramètres : le menu
        « Étapes suivies » du référent (`?etapeId=`), les liens de dossier, les onglets du suivi. Revenir de `?etapeId=B` à
        `?etapeId=A` ne rafraîchissait pas, alors que l'ancien montage par page le faisait : une régression. L'identité est
        l'adresse complète (`adresseDeLEcran`), test `?etapeId=A`, `B`, `A`. **Lu dans le code, pas observé** (le cache du
        routeur est indexé par l'URL complète) : case de passe manuelle ajoutée (`fonctionnalites.md` §6). Effet de bord
        connu : une adresse qui perd ses paramètres après un lien profond (`window.history.replaceState`) est une adresse
        de plus, et un rafraîchissement redondant suit si elle avait déjà été vue. **Vérifié en lisant `DashboardClient`** :
        l'étape sélectionnée, la fenêtre du lien profond et le sous-onglet sont des états **initiaux** (jamais recalculés
        depuis `cible`), donc ce rafraîchissement ne les remet pas à zéro ; case de passe manuelle ajoutée.
      - *MOYEN, ESLint.* Une exemption partagée levait deux restrictions : `lib/revalidation.ts` aurait pu importer
        l'envoi d'email et `prevenir.service.ts` `revalidatePath`. Un bloc par fichier, sondé sur cinq combinaisons
        avec `eslint --stdin` ; les deux exemptions sont déclarées au §6 du guide.
      - *MOYEN, `postMessage`.* `revaliderApres` était dans le `try` dont le `catch` supprime la pièce jointe : une
        revalidation en échec aurait effacé un fichier déjà référencé en base. L'écriture et son nettoyage sont dans
        `enregistrerMessage`, la revalidation vient après ; deux tests (échec de revalidation : fichier gardé ; refus du
        service : fichier supprimé). La fonction passe de 63 à environ 35 lignes.
      - *MOYEN, refus.* `autoriserValidation` n'avait aucun test de refus : rôle CHEF (« Non autorisé ») et identifiant vide
        (« Données invalides ») pour les **deux** actions de validation, avec « ni service, ni revalidation ». Les messages
        sont comparés à des littéraux, comme `droits.actions.test.ts` (un fichier `"use server"` ne peut exporter que des
        fonctions asynchrones : pas de constante nommée).
      - *MINEUR traités.* `role-change` devient `role-modifie` ; le test « cas 20 » est renommé (le cas 20 est tenu par
        ESLint) ; le test des routes vérifie que chaque écran nommé est une page de `src/app` ; `montage.test.ts` vérifie que
        `(app)/layout.tsx` rend `AppClientLayout` et que le seul `setInterval` est celui du fil ; le `"use client"` du hook,
        perdu en le réécrivant, est rétabli ; `appliquer` devient `appliquerSiLu` ; le paramètre mort `etapeId` de
        `updateObjectif` et `deleteObjectif` est retiré avec ses appelants et ses tests ; `fonctionnalites.md` §1.2 ne parle plus
        d'un rafraîchissement par notification ; les attendus du test des actions viennent de `revaliderApres` (plus de
        troisième copie de la liste). Guide : exceptions §6, case §3.8 (« un test nommé d'après un cas d'ADR prouve ce cas »),
        exception d'effet du rechargement périodique et identité par adresse complète en §5.
      - *MINEUR laissés.* Un rejet réseau de `getThread` laisse `isLoading` à `true` : identique à avant la zone, aucune
        régression. Le hook fait environ 170 lignes : `max-lines-per-function` ne couvre que les `.tsx` de `components/`, à voir
        en zone 7. Le coût de la barre latérale revalidée à chaque message n'est pas mesuré : case de passe manuelle.

      **Passe manuelle (mainteneur, 01/12/2026) : conforme.** Fil de discussion en direct ; soumission vue tout de suite
      par le référent ; changement d'étape dans le menu du référent ; étape créée par l'admin visible dans le menu ; lien
      profond depuis `/`. **Choix validés** : la barre latérale revalidée par `revalidatePath("/", "layout")` (cible nommée,
      jusqu'à la décision 4) et les trois règles ajoutées au guide (case §3.8 sur les tests nommés d'après un cas d'ADR,
      exception d'effet du rechargement périodique, identité d'un écran par son adresse complète). **Non vérifié, reporté à la
      passe finale (§4)** : l'accueil avec des étapes déclarées.

      **Correction après la passe manuelle (mainteneur, 01/12/2026) : la décision 4 était réelle.** Compte Commission sur
      l'accueil, un chef soumet une réalisation d'Étape 3, puis la Commission ouvre « Évaluations » depuis la barre
      latérale : la liste affiche 11 (à jour), le compteur 10, jusqu'à un aller-retour par une autre page. Le mécanisme
      livré ne rafraîchissait que le retour sur une adresse déjà visitée ; le rendu serveur d'une navigation ne re-rend
      pas un layout partagé (`renderComponentsOnThisLevel`), donc une première visite montrait un compteur périmé.
      - **Prouvé d'abord** : le test « l'arrivée sur une adresse jamais ouverte rafraîchit » échouait sur le code
        d'avant (`[false, false]` au lieu de `[false, true]`).
      - **Corrigé** : `RafraichirALaNavigation` appelle `router.refresh()` à **chaque changement d'adresse**, sauf à la
        première charge. Plus aucun ensemble d'adresses gardé (`lib/rafraichissement.ts` : `adresseDeLEcran`,
        `doitRafraichir`), donc la borne du cas 22 tient par construction. Le composant est **renommé** (« si déjà affiché »
        était devenu faux, guide §3.2), ainsi que ses mentions dans le guide et l'ADR ; l'historique de la zone garde
        l'ancien nom là où il décrit l'état d'avant.
      - **Coût accepté par le mainteneur** : une requête de plus par navigation, et un rafraîchissement redondant quand
        la page vient d'être rendue (nettoyage de l'adresse après un lien profond).
      - **Revérifié à l'écran (mainteneur, 01/12/2026) : conforme.** Compte Commission, après une soumission par un chef,
        à la première visite de « Évaluations » depuis la barre latérale, le compteur égale le nombre de lignes de la
        liste. **Non revérifiés après ce correctif**, reportés à la passe finale (§4) : « Validations » avec le compte
        Coordination, le changement d'étape dans le menu du référent, le lien profond depuis `/`.

      **Restent ouverts.**
      - **Décision 4 (bug 3) : close.** Corrigée et revérifiée à l'écran (cas 25). Un slot parallèle `@compteurs/[[...chemin]]`,
        envisagé plus tôt, n'est pas nécessaire.
      - **`router.refresh()` encore appelés après une action qui revalide** : `JustificationModal` (2), `Historique`,
        `ARemettre`, `AccueilModal`. Ils sont redondants avec la liste de l'écriture et le guide les déconseille (§4), mais
        les retirer sans passe manuelle risque une régression silencieuse : à retirer **après** la passe : **repris en zone 7**.
      - **Ligne 14 et suivi** : `/referent/suivi` lit `etapesReferent` (donc toute étape, pour un admin) mais n'est pas dans la
        ligne 14 de l'ADR ; non ajouté (« ni plus ni moins ») : **repris en zone 7**.
      - **Serveur de dev** : le processus node du port 3000 est celui du mainteneur ; il n'a pas été touché.
      - `MessageList.tsx:75` et `ReferentDashboardClient.tsx:70` gardent leurs erreurs ESLint (zone 7).

      **`npm run check`, règle de la zone : aucune erreur nouvelle, et deux de moins.** `tsc` OK ; ESLint **6 erreurs**
      (8 au départ : les deux de `useDiscussionThread` sont parties ; les 6 restantes sont celles de la zone 7) et 77
      avertissements (78) ; Knip **3** (3, inchangé) ; Vitest **1042 verts** ; `next build` OK. `npm run check` s'arrête
      donc encore à ESLint, comme au départ, pour les erreurs de la zone 7 : les étapes suivantes ont été lancées une à
      une.

---

## Zone 6 — `getUser` (carte E)

**Objectif** : séparer « lire la session » de « réconcilier le compte », et **faire entrer les trois
branches d'écriture dans des tests**. `getUser()` reste la composition des deux : ses 44 appels ne
changent pas.

### À confirmer avant la phase 2

- [x] **Question à l'administrateur de la plateforme WordPress** (posée par le mainteneur) : « Deux comptes de la
      plateforme peuvent-ils avoir le même email (inscription, import, plugin) ? » La décision 4 de l'ADR-0008
      (l'email identifie la personne) en dépend. Si la réponse était oui, elle tombait : le rattachement par email
      était à revoir **avant** d'écrire `reconcilier`.
      ✅ Réponse du 02/12/2026 : **les adresses email sont uniques sur la plateforme** ; la décision 4 est confirmée.
      L'administrateur ajoute qu'**un compte peut changer lui-même son adresse email** : la collision du bug 1 est
      un cas réel, pas théorique.

### Questions métier — faites le 01/12/2026

- [x] **Séance de questions métier faite** (`/grill-with-docs`)
      ✅ Fait — les quatre questions du bloc, une à la fois. Décisions écrites dans
      `docs/adr/0008-identite-et-rattachement-des-comptes.md` (nouveau, 5 décisions, 18 cas à tester), terme
      « Membre » ajouté à `GLOSSARY.md`, ce bloc mis à jour, `docs/rgpd-comptes.md` (travail futur) et
      `docs/conflit-email-compte.md` (procédure de l'admin) créés. Aucun code touché. Le point à confirmer hors dépôt
      l'a été le 02/12/2026 : voir « À confirmer avant la phase 2 » ci-dessus.

Les quatre questions sont tranchées. Tout est consigné dans
l'[ADR-0008](./adr/0008-identite-et-rattachement-des-comptes.md) :

1. **WordPress est propriétaire du nom, de l'email, de l'avatar et du groupe**, l'app du rôle (ADR-0003). L'énoncé
   visait le mauvais endroit : l'écrasement de `name` n'est pas propre au repli par email, le bloc de mise à jour le
   fait à chaque requête où le nom diffère. Le repli ne garde que le rattachement du `wpUserId`.
2. **Décocher sur la plateforme retire ce que la plateforme avait déclaré** (lignes `PLATEFORME`), **jamais une
   validation de l'app** (`APP`) : un écusson, remis ou à remettre, ne se perd pas. C'est la règle de
   `docs/sync-progression-plateforme.md`, figée par des tests.
3. **Un compte qui n'est plus membre, ou supprimé sur WordPress, garde tout** (progression, justifications,
   messages, nom de sa dernière connexion), **pour le moment** : l'effacement et l'anonymisation (RGPD) sont
   **reportés, pas refusés**. Un référent parti garde son rôle et ses assignations jusqu'à ce qu'un admin le
   repasse `CHEF`.
4. **Deux comptes WordPress avec le même email sont impossibles** (confirmé par l'administrateur de la plateforme
   le 02/12/2026) : l'email identifie la personne, et le compte qui se connecte reprend la ligne qui porte son
   email, même liée à un ancien `wpUserId`.
5. **Un email refusé ne fait jamais échouer la connexion** (ajoutée après la séance, à la demande du mainteneur) :
   l'app garde l'ancien email, met quand même à jour le nom, l'avatar et le groupe, journalise, et l'admin le voit ; la
   résolution est la procédure `docs/conflit-email-compte.md`. Voir le bug 1 et les alertes plus bas.

« Qui est propriétaire du rôle, WordPress ou l'app ? » est **déjà tranchée** par
l'[ADR-0003](./adr/0003-proprietaire-du-role.md) : l'app est seule propriétaire, et
`reconcilier(profilWp)` ne doit **jamais** écrire `role`. Les 4 cas de test de cet ADR et les 18 de l'ADR-0008
sont à écrire dans cette zone, avec le reste de `reconcilier`.

> ⚠️ **Les tests de réconciliation s'écrivent AVANT tout changement.** Aujourd'hui
> `wordpress-auth.test.ts` mocke `@/lib/prisma` par `{ prisma: {} }` (l. 11) et `WpProgressionService`
> par `{}` (l. 13-15) : ces mocks vides ne tiennent que parce qu'aucun test n'entre dans
> `getCurrentUser`. Il faut donc d'abord décrire le comportement actuel (3 branches : rattachement par
> email, création, mise à jour), le voir passer **sur le code existant**, et seulement ensuite
> déplacer le code. Sans cela, le refacto n'a aucun filet.

### Fichiers concernés

- `lib/wordpress-auth.ts:185-253` (+ `.test.ts`), `lib/auth-server.ts:9-32`.
- Emplacements cibles : `sessionWp() → ProfilWp | null` (cookie + cache 60 s, `fetch` derrière un
  adapter, cf. `lib/cache-memoire.ts` déjà en place) et `reconcilier(profilWp) → User` (3 branches,
  testable sans cookie ni `fetch`). `getUser()` les compose.
- **Les trois copies non discriminées de `ServiceResult`**, venues de la zone 3 (bug 3 de sa section) :
  `ResultatEcritureWp` (`lib/wordpress-progression-client.ts:8`), `Resultat` (`services/accueil.service.ts:27`)
  et le type inline `{ success: boolean; error?: string }` de `wp-progression.service.ts:288`. Toutes sont sur
  la chaîne d'écriture WordPress. Remplacer par `ServiceResult` (`types/index.ts`) ; la preuve est une
  assertion de type que `tsc` fait échouer avant (`error` y est `string | undefined`), puis les appelants
  lisent `error` après avoir testé `success`. Les types `ResultatAction` des composants clients
  (`useSoumissionModal`, `confirm-popover`, `DiscussionThread`) ne sont pas concernés.
- `services/wp-progression.service.ts` : `synchroniserSiNecessaire` (`max-params`, 4 arguments) et
  `envoyerValidationsManquantes` (`:170`, 4 arguments) → un objet typé (§3.3).
- Le repli par email (l. 203-213) écrit `wpUserId` **et `name`**. Décidé (ADR-0008, décisions 1 et 4) : il ne
  garde que `wpUserId`, le `name` étant déjà écrit par le bloc de mise à jour. La ligne 4 de l'ADR-0008 décrit le
  comportement actuel (verte avant tout changement), la ligne 5 s'écrit avant le changement, échoue, puis passe avec lui.
- Les alertes validées plus bas ont pour modèle `admin/dashboard/_components/AlerteEtapesSansDestinataire.tsx`
  (+ `.test.ts`), `AdminDashboardService.getEtapesSansDestinataire` (+ `.test.ts`) et `admin/dashboard/page.tsx`. L'alerte
  A ajoute une colonne à `users` : schéma Prisma et migration écrite à la main (règle 6). La procédure qu'elle nomme est
  `docs/conflit-email-compte.md`, déjà écrite.

### Écarts au guide corrigés

§3.4 « Une seule raison de changer » (4 responsabilités derrière une interface d'une ligne),
§3.3 « 0 à 3 arguments », §5 « Tests ». **Pas corrigés** : §3.2 (`get…` réservé à « sans effet de bord ») et §3.3
« Faire OU renvoyer » : `getUser` écrit toujours (réconciliation, synchronisation), il est seulement mieux découpé et
l'écriture est nommée dans son corps ; son nom reste (44 appels). Écart consigné au §1 du guide, renommage en zone 7.

### Décision à ne pas défaire

La synchronisation de progression **à chaque requête** (au plus toutes les 5 min) est **voulue** :
`docs/sync-progression-plateforme.md`. La friction est qu'elle est cachée derrière un `get…`, pas
qu'elle existe. Elle reste donc branchée, mais visible dans le nom de ce qui l'appelle.

### Fonctionnalités concernées

§0 en entier (connexion, retour sur la page demandée, `/non-membre`), §1.1 (première connexion),
§1.8 (profil et progression plateforme), §5.2 (« l'utilisateur voit son nouvel espace à sa connexion
suivante »), §6 « Synchronisation plateforme ».

### Bugs à corriger dans cette zone

1. **Une collision d'email fait lever `getUser()`** (ADR-0008, décision 5). **Cas réel** : l'administrateur de la
   plateforme confirme (02/12/2026) qu'un compte peut changer lui-même son adresse. **Établi par lecture du code, pas
   par un test** : si l'email d'une personne change sur WordPress pour une adresse que la ligne d'un ancien compte
   (conservée, décision 3) ou d'une personne qui ne s'est pas reconnectée depuis son propre changement porte encore, la mise à jour viole l'unicité de `users.email` (P2002) et chaque requête de cette
   personne n'affiche que la page d'erreur. **Test d'abord** (ligne 13 de l'ADR-0008 : `prisma.user.update` rejette une
   vraie `PrismaClientKnownRequestError` P2002) : il échoue tant que l'erreur remonte. Correction : la connexion
   aboutit, l'ancien email est gardé, le nom, l'avatar et le groupe sont quand même enregistrés (ligne 14),
   l'évènement est journalisé, l'admin le voit (alerte A ci-dessous, forme validée le 01/12/2026).

Pour le reste, le problème est le même qu'au départ : trois branches d'écriture exécutées à chaque requête
authentifiée, sans aucun test. Si les tests de réconciliation en révèlent un autre, il est noté ici puis corrigé.

### Alertes sur `/admin/dashboard`

Proposées puis **validées le 01/12/2026** (les deux ; **la seconde est retirée depuis le 02/12/2026**). Modèle : l'alerte de l'[ADR-0004](./adr/0004-etape-sans-destinataire.md)
(`AlerteEtapesSansDestinataire`) : une section jaune **conditionnelle** (rien quand il n'y a pas d'anomalie), qui
répond à une question précise, visible de tous les rôles du tableau de bord ; le lien d'action n'apparaît que pour qui
gère l'administration (`peutGererAdministration`).

**A. « L'email de N personnes n'a pas pu être mis à jour »** (bug 1 ; validée, colonne et migration comprises)

- **Donnée** : une colonne nullable `User.emailPlateformeEnConflit`, l'adresse que WordPress annonce et
  que l'app n'a pas pu enregistrer. Sans elle l'admin ne peut rien voir : l'app ne lit WordPress que pour la personne
  connectée. Posée au conflit, effacée dès que l'adresse est libre et enregistrée.
- **Détection** : tant que `user.email !== wp.email`, une lecture cherche une autre ligne qui porte l'adresse ; la mise
  à jour n'est tentée que si elle est libre, et une P2002 qui passerait entre-temps est attrapée de la même façon.
  Journal (`console.error`, avec les identifiants des deux lignes) **une fois**, quand la colonne change, pas à chaque
  requête.
- **Texte** : titre « L'email de 2 personnes n'a pas pu être mis à jour » ; corps « La plateforme annonce une adresse
  déjà portée par un autre compte de l'app. Ces personnes se connectent normalement, mais l'app garde l'ancienne
  adresse, et c'est là que partent leurs emails. Demandez-leur de reprendre une autre adresse sur la plateforme ; si
  l'ancien compte est obsolète, voir la procédure `docs/conflit-email-compte.md`. » ; une ligne par personne :
  « **Marie Martin** : l'app garde marie@ancien.fr, la plateforme dit marie@neuf.fr, déjà portée par **Léa Weber** ».
  Le renvoi est le **nom du fichier**, en texte : l'app ne sert pas `docs/`.
- **Qui voit quoi** : les adresses ne s'affichent qu'à qui gère l'administration ; le Coordinateur lit le tableau de
  bord sans accéder à `/admin/users` (ADR-0005), il ne voit que les noms.
- **Lien** « Gérer les utilisateurs » → `/admin/users` (si `peutGererAdministration`).
- **Résolution** : l'app n'a aucun écran pour changer un email (ADR-0008, décision 1). L'admin demande à la personne
  de reprendre une autre adresse sur la plateforme ; si l'ancien compte en conflit est clairement obsolète, un
  administrateur technique libère son adresse en base par une requête documentée. Tout est dans
  `docs/conflit-email-compte.md`.
- **Autres champs** : quand l'email est refusé, le nom, l'avatar et le groupe sont quand même enregistrés (ADR-0008,
  ligne 14).

**B. Référents assignés pas vus depuis 6 mois : RETIRÉE le 02/12/2026** (décision du mainteneur). L'association désigne
elle-même ses référents, a un contact direct avec eux et voit déjà, dans le suivi, les étapes où des chefs attendent une
réponse : l'alerte, la constante `DELAI_ABSENCE_REFERENT_MOIS`, la colonne `users.derniereConnexionAt` et la note de la
connexion n'existent plus (migration `20261202190000_retrait_derniere_connexion`). Règle ajoutée au guide (§2 : « Pas de
mécanisme automatique pour ce que l'association règle par un contact humain »). ADR-0008 : décision 3 réécrite, lignes 17,
18 et 26 marquées retirées (les numéros sont gardés, des tests portent les lignes suivantes).

- [x] Zone 6 terminée — code, tests et migrations faits le 02/12/2026 ; **passe manuelle faite le 02/12/2026** (voir
      « Passe manuelle », en fin de note).
      ✅ Fait — **Quoi.** « Lire la session » et « réconcilier le compte » sont deux modules ; `getUser()` les compose
      et ses 44 appels ne changent pas. Les trois branches d'écriture (rattachement par email, création, mise à jour),
      qu'aucun test n'exécutait, ont leurs 18 cas d'ADR-0008 et leurs 4 d'ADR-0003. Le bug 1 (une collision d'email
      faisait lever `getUser()` à chaque requête de la personne) est corrigé, avec l'alerte qui le rend visible. L'alerte
      « référents pas vus depuis 6 mois », écrite puis **retirée** le même jour, ne fait pas partie de ce qui est livré
      (voir « Retrait », plus bas).

      **Où.**
      - `services/compte.service.ts` (nouveau, + test) : `reconcilier(identite)`, module de fonctions. `lib/compte.ts`
        (nouveau, + test) : `champsAEnregistrer` et `champsAEnregistrerSansEmail`, pures, une par cas (pas de booléen
        de sélection, §3.3). `lib/wordpress-profile.ts` : `IdentiteWp` et `identiteWp(compte, profil)` (+ test).
      - `lib/auth-server.ts` : `getUser` = session → redirection du non-membre → `reconcilier` → synchronisation
        (nommée à cet endroit) → étapes suivies. `lib/wordpress-auth.ts` n'importe plus ni Prisma ni
        `WpProgressionService` : **le cycle `wordpress-auth` ↔ `wp-progression.service` disparaît**, et ses tests
        n'ont plus de mock vide.
      - Les trois copies de `ServiceResult` (`ResultatEcritureWp`, `Resultat`, le type inline de
        `declarerSurPlateforme`) sont remplacées. Preuve : un test lit `resultat.error` comme `string` après avoir
        testé `success` ; `tsc` le refuse sur l'ancien type. Le message du refus devient
        `MESSAGE_PROGRESSION_PLATEFORME_ILLISIBLE`.
      - `synchroniserSiNecessaire` et `envoyerValidationsManquantes` prennent un objet typé (plus de `max-params`).
      - Alertes : `AdminDashboardService.getEmailsEnConflit` et `getRattachementsEnAttente`,
        `admin/dashboard/_components/AlerteEmailsEnConflit.tsx`, `AlerteRattachementsEnAttente.tsx` et leur enveloppe
        commune `AlerteTableauDeBord.tsx` (+ tests), branchées dans `admin/dashboard/page.tsx`. Types `EmailEnConflit` et
        `RattachementEnAttente` dans `types/index.ts`.
      - Migrations, dans l'ordre : `20261202120000_email_en_conflit_et_derniere_connexion` (deux colonnes nullables de
        `users`), puis `20261202190000_retrait_derniere_connexion` (retire `derniereConnexionAt`). Écrites à la main, SQL
        identique à celui de `prisma migrate diff`. **Au final `users` ne gagne qu'une colonne, `emailPlateformeEnConflit
        VARCHAR(191)`.**
      - `lib/email-provisoire.ts` (nouveau, + test) possède la valeur sentinelle : le domaine, `emailProvisoire`,
        `estEmailProvisoire`, `libelleEmail` et le libellé « Adresse en attente de vérification ». `prevenir.service.ts`
        n'envoie plus aucun email à une adresse provisoire (ADR-0008 ligne 28) ; `libelleEmail` remplace l'adresse dans les
        neuf endroits où elle s'affichait (`ProfilForm`, `signaler-un-bug`, `AssignationModal`, `admin/users`,
        `UserModal`, `CelluleUtilisateur`, `ReferentValidationModal`, `RevisionClient`) et dans le CSV des écussons à
        remettre (`lib/suivi.ts`, ligne 29). `lib/affichage-email.test.ts` lit les sources et échoue si un composant
        affiche une adresse sans passer par `libelleEmail`.
      - `docs/conflit-email-compte.md` (bandeau « écrite avant le code » retiré), ADR-0008 (une phrase), `fonctionnalites.md`.

      **Comment les bugs sont prouvés (règle 2).** Les lignes 1 à 4 et 6 à 8 de l'ADR-0008 et les quatre cas de
      l'ADR-0003 ont d'abord été écrits **sur l'ancien code, de bout en bout** (cookie, `fetch` et Prisma simulés) : verts,
      sauf la ligne 5 (le rattachement écrivait `{ wpUserId, name }`). Puis le code a été déplacé et les tests aussi.
      Lignes 13 à 15 et les cas voisins : écrits avant la correction, **7 tests rouges**, dont la vraie
      `PrismaClientKnownRequestError` P2002 qui remontait jusqu'à l'appelant. Les lignes 9 à 11 ont une mutation
      vérifiée (retirer `declareesHorsPlateforme` fait échouer les deux tests de la ligne 11) ; le retrait de la colonne
      de la session fait échouer son test.

      **Écarts au plan, avec leur raison.**
      - **`getSessionWp` garde ses trois états** (`connecte`, `non-membre`, `anonyme`) au lieu de `sessionWp() → ProfilWp | null` :
        la redirection du non-membre et `deconnexion/route.ts` en dépendent. **Pas d'adapter HTTP** : `fetch` se simule
        déjà (`vi.stubGlobal`), les tests de session et de `getUser` le font.
      - **`reconcilier` reçoit `IdentiteWp`** (les cinq champs que l'app copie), pas le profil brut : il ne connaît ni la
        forme de la réponse WordPress, ni `parseWpProfile`.
      - **`getUser()` ne renvoie plus la ligne entière** (règle 10) : une **liste blanche** (`sessionDe`, test sur les clés),
        `id`, `name`, `email`, `image`, `role`, `groupe`, `accueilTermineAt`, `wp`, `etapesReferent`. Avant, la ligne
        complète (`wpUserId`, dates internes, et la nouvelle colonne) partait vers `AppClientLayout`, le profil et
        « Remonter un bug ». Elle ne coûtait que deux lectures à rattacher (`groupe`, `accueilTermineAt`), vues par `tsc`.
      - **L'alerte A ne liste que les conflits vivants** (une autre ligne que la personne porte toujours l'adresse) : une
        adresse libérée n'y figure plus, sans attendre la prochaine requête de la personne. **C'est la base qui compare
        les adresses** (`findFirst` ligne par ligne, `id: { not }`), pas du JavaScript : sa collation ignore casse,
        accents et espaces finaux, et un `toLowerCase()` aurait pu cacher un conflit vivant. Titres et corps accordés
        au singulier. L'enveloppe commune des trois alertes est `AlerteTableauDeBord` (+ test).
      - **Une collision n'est reconnue que si la ligne porteuse n'est pas la personne elle-même** : la base compare les
        emails sans tenir compte de la casse, `Marie@Neuf.fr` et `marie@neuf.fr` sont la même ligne.
      - **Une P2002 est lue comme « email déjà pris »** sans lire son `meta.target` : la mise à jour n'écrit aucun autre
        champ unique.

      **Décisions qui s'appliquent aux zones suivantes.**
      - `reconcilier` n'écrit jamais `role` (ADR-0003) : un test par chemin d'écriture le verrouille.
      - **Une ligne d'encadrant ne se rattache jamais par l'email** si elle est déjà liée à un autre `wpUserId`
        (ADR-0008, décision 4) : toute nouvelle voie de rattachement passe par `peutRattacherParEmail`.
      - **Un email provisoire** (`@email-provisoire.invalid`) marque une ligne en attente de rattachement : aucun code
        ne lui envoie d'email, et les alertes le distinguent (`EMAIL_PROVISOIRE`).
      - Une colonne ajoutée à `users` **ne part pas au navigateur** tant qu'elle n'est pas ajoutée à `sessionDe` : la session
        est une liste blanche, pas la ligne moins quelques champs.
      - Une alerte du tableau de bord passe par `AlerteTableauDeBord`, jamais par une `section` recopiée.
      - Un test d'échec Prisma construit une **vraie** `PrismaClientKnownRequestError` (modèle : `compte.service.test.ts`).

      **Relecture (`relecteur-qualite`) : un GRAVE (décision à rouvrir, pas une erreur de code), quatre MOYEN traités, une
      douzaine de MINEUR traités ou expliqués.**
      - *GRAVE, tranché par le mainteneur le 02/12/2026 et corrigé.* **Le rattachement par email reprenait la ligne
        d'une autre personne** (ADR-0008, décision 4 et ligne 6). Q (rôle `ADMIN`, `wpUserId` 9, `b@`) change son email
        sur la plateforme pour `c@` sans se reconnecter dans l'app ; R crée un compte WordPress (`wpUserId` 20) avec
        `b@`, devenu libre. À la connexion de R, la ligne de Q était rattachée à 20 : R héritait du rôle, des
        assignations, des dossiers et des messages de Q. La réponse du 02/12/2026 (un compte peut changer lui-même son
        adresse) fait de l'unicité de l'email une propriété **à un instant** sur la plateforme, pas **dans le temps**
        face à la copie de l'app. **Décision** (les comptes ne se créent pas librement, ils le sont au paiement de la
        cotisation : risque faible, mais une adresse familiale réutilisée est plausible) : la ligne d'un **chef** liée à
        un autre `wpUserId` se rattache toujours toute seule (décision 4 inchangée pour eux, risque résiduel accepté) ;
        la ligne d'un **encadrant** (`REFERENT`, `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL`, `ADMIN`) liée à un autre
        `wpUserId` **ne se rattache jamais**. La personne reçoit une ligne neuve `CHEF` à email provisoire
        (`attente-<wpUserId>@email-provisoire.invalid`) et `emailPlateformeEnConflit` ; une alerte prévient l'admin, qui
        rattache à la main si c'est la même personne (`docs/conflit-email-compte.md`, « Rattacher à la main »).
        **Prouvé d'abord** : le test « ADR-0008 ligne 19 » (`compte.service.test.ts`) **échouait sur l'ancien code**
        (`expected 'q1' not to be 'q1'` : la personne recevait la ligne de l'administrateur), puis passe avec la garde ;
        le retirer fait échouer 14 tests, dont celui de bout en bout par `getUser` (la personne reste `CHEF`).
        **Où** : `lib/compte.ts` (`peutRattacherParEmail`, `emailProvisoire`, `DOMAINE_EMAIL_PROVISOIRE`, + tests),
        `services/compte.service.ts` (`reconcilier`, `creerEnAttenteDeRattachement`, journalisé une seule fois),
        `AdminDashboardService.getRattachementsEnAttente`, `AlerteRattachementsEnAttente.tsx`, lignes 19 à 25 de l'ADR.
        **Aucune migration de plus** : la colonne de la migration `20261202120000` suffit.
      - *MOYEN, traités.* (1) L'enveloppe d'alerte copiée trois fois : `AlerteTableauDeBord`. (2) La session en liste
        noire (ligne entière moins une colonne, variable `_adresse`) : liste blanche `sessionDe`. (3) La casse des emails
        n'était « prouvée » que par des mocks : deux cas ajoutés à `contraintes-schema.integration.test.ts` (variante de
        casse trouvée, doublon refusé en P2002, ligne de la personne exclue, colonne présente) ; **ils n'ont pas encore
        tourné, MySQL étant arrêté**. (4) Les porteurs de l'alerte comparés en JavaScript : voir ci-dessus.
      - *MINEUR traités.* `select: { id: true }` du rattachement ; la ligne 15 vérifie le `data` des deux `update` ; la
        branche « porteur introuvable après la P2002 » a son test ; le test de la ligne 18 cherche « pas été vu » (singulier
        comme pluriel) ; deux tests ne portent plus le même nom « ligne 11 » ; le doublon avec la ligne 8 est fusionné ;
        `WpUser` reprend `CompteWp` au lieu de le redessiner ; preuve de type de `ServiceResult` aussi pour
        `AccueilService.terminer` et pour `wordpress-progression-client.ts` (nouveau `.test.ts`) ; pointeurs de l'ADR-0003
        et de l'ADR-0008 vers `reconcilier` ; formulation de la ligne 17 de l'ADR (le délai est la constante, le texte est
        vérifié par son rendu).
      - *MINEUR laissés, avec leur raison.* **Première connexion simultanée** : `create` et le rattachement n'attrapent pas
        la P2002 d'une course entre deux requêtes (page d'erreur passagère, relecture suffisante). Défaut **antérieur**, ni
        listé ni prouvé par un test : non corrigé ici (règle 1), **reporté en zone 7** sur décision du mainteneur
        (02/12/2026), voir son bug 1. **Adresses
        envoyées à tout rôle du tableau de bord** par `getEmailsEnConflit` : masquées par le rendu d'un Server Component,
        verrouillé par `droits.pages.test.ts` pour les trois rôles ; à reprendre si le composant devenait client.
        **`ecrireProfilWp`** : `catch` qui ne journalise pas la cause et 32 lignes, antérieur, zone 7. **Alerte B et
        `wpProgressionSyncAt`** : la date n'était écrite que si la plateforme renvoie `progression` et si la synchronisation
        réussit ; un référent actif dont l'une des deux échouait en boucle serait apparu « aucune connexion enregistrée ».
        **Réglé par le mainteneur le 02/12/2026** : l'alerte s'appuyait sur `derniereConnexionAt`, notée par l'app,
        puis **a été retirée** (voir « Retrait » ; la question à l'administrateur de la plateforme tombe). **Amendements de l'ADR-0008** (« conflits encore vivants »,
        « la personne elle-même », formulation de la ligne 17) : confirmés par le mainteneur le 02/12/2026.

      **Retrait de l'alerte « référents pas vus depuis 6 mois » et de la dernière connexion (02/12/2026, décision du
      mainteneur).** *Raison* : l'association désigne elle-même ses référents, a un contact direct avec eux et voit déjà les
      étapes où des chefs attendent une réponse ; l'alerte était un mécanisme automatique pour une chose qu'un contact
      humain règle (règle du guide §2, ajoutée à cette occasion). *Retiré* : `lib/absence-referent.ts`,
      `AlerteReferentsAbsents`, `getReferentsAbsents`, le type `ReferentAbsent`, `noterConnexion` et sa règle des 24 h, le
      champ du schéma, et les tests de ces éléments. *La colonne* : la première migration étant déjà appliquée sur la base
      locale mais **pas en production**, deux façons ont été proposées au mainteneur (nouvelle migration, ou réécriture de
      l'ancienne avec correction à la main de la table interne `_prisma_migrations`) ; **il a retenu la nouvelle
      migration** : aucune table interne de Prisma touchée, aucun risque de reset (donc de seed). SQL montré avant
      application : `ALTER TABLE users DROP COLUMN derniereConnexionAt`, identique à `prisma migrate diff`. **Contrôlé avant
      de supprimer** : 8 lignes dans `users`, 0 date renseignée, rien n'est perdu. Appliquée avec `migrate deploy`, puis
      `generate`, `migrate diff` (« This is an empty migration ») et `migrate status` (« up to date »). *Aussi* : la
      requête de l'étape 1 de `docs/conflit-email-compte.md` relit de nouveau `wpProgressionSyncAt` (un repère pour
      l'admin, pas une règle). **Email provisoire (lignes 28 et 29 de l'ADR)** : plus aucun email vers une adresse
      provisoire, et « Adresse en attente de vérification » à la place de l'adresse inventée ; les deux champs `chefEmail`
      des tableaux **restent** : `AdminDataTable` filtre sur `Object.values(item)`, ils servent à chercher un chef par son
      adresse. **Règles ajoutées au guide** : §2 (contact humain), §3.8, §4 (valeur sentinelle, un prédicat `est…` unique et
      un test qui lit les sources), §5 (une fixture ne contient pas une valeur qu'un vrai appel ne renvoie pas), et la
      ligne correspondante du tableau du §1. Les paragraphes de la seconde relecture, ci-dessous, décrivent l'état **avant**
      ce retrait.

      **Seconde relecture (`relecteur-qualite`) sur l'ajout : rattachement refusé pour un encadrant, alerte, dernière
      connexion. Aucun GRAVE ; cinq MOYEN traités ; dix MINEUR traités ou expliqués.** La relecture confirme, en
      lisant le code, qu'il n'existe aucun autre chemin d'écriture de `wpUserId` ou de `role` que `reconcilier` et
      `changerRole`, que la ligne provisoire ne peut mener à aucune élévation de droits, et que la collation de la base
      ne contourne pas `peutRattacherParEmail`.
      - *MOYEN, traités.* (1) **La procédure « Rattacher à la main » échouait presque toujours** : dès sa première
        requête, la ligne neuve reçoit les étapes que la plateforme déclare (`origine = 'PLATEFORME'`, jalons implicites
        compris), si bien que le contrôle « ligne vide » ne passait pas ; l'étape B ne compte plus que le travail de l'app
        et l'étape C supprime ces lignes déclarées (la synchronisation les réimporte sur la ligne de l'encadrant). (2)
        **L'alerte « pas vu depuis » naît vide, tous les référents y figurent le jour de la mise en ligne** : le
        mainteneur a choisi les colonnes seules, **sans reprise de `wpProgressionSyncAt`** ; le risque (repasser quelqu'un
        `CHEF` sur la foi de « aucune connexion enregistrée ») est écrit dans l'ADR-0008 (décision 3),
        `fonctionnalites.md` §5.1 et la note de mise en ligne ci-dessous. (3) Le test de bout en bout de la ligne 19
        s'appuyait sur une fixture que le vrai `create` ne produit pas (`derniereConnexionAt`) : retirée, et il vérifie
        maintenant le `data` du `create`. (4) La ligne 26 de l'ADR (dernière connexion) et la ligne 27 (adresse
        provisoire) ont leurs tests nommés. (5) Deux cas limites ajoutés : l'adresse de l'encadrant trouvée à une autre
        casse, et l'encadrant qui reprend une adresse que la ligne guérie porte.
      - *MINEUR traités.* `estEmailProvisoire` (lib/compte.ts) : **une ligne provisoire n'est jamais rattachable**, même
        `CHEF` (quelqu'un qui saisirait l'adresse inventée d'une autre personne reprenait sa ligne), test rouge avant la
        garde ; `EMAIL_PROVISOIRE` devient `FILTRE_EMAIL_PROVISOIRE` ; les deux lectures de l'alerte partagent
        `lireConflitsVivants` ; `doitNoterLaConnexion` devient `peutNoterLaConnexion` (préfixe du guide §3.2) ; procédure :
        `UTC_TIMESTAMP(3)` (Prisma stocke en UTC), « Vérifier » relit par identifiants, requête de contrôle des lignes
        d'encadrant sans `wpUserId` ; le test « non-membre » couvre vraiment le non-membre.
      - *MINEUR laissés, avec leur raison.* **`update` du rattachement sans le prédicat dans sa requête** : la décision se
        lit avant l'écriture, la fenêtre est de l'ordre de la milliseconde et exige qu'un admin promeuve un chef au même
        instant ; la poser dans le `where` copierait la règle à un second endroit (§2) et réécrirait le flux : à reprendre
        si le risque change. **L'email provisoire traité comme une vraie adresse** : `prevenir` tente un envoi SMTP vers le
        domaine `.invalid` (journalisé, ADR-0006), l'adresse s'affiche dans les écrans et dans la colonne « Email » du CSV
        des écussons à remettre ; assumé par l'ADR-0008 (« Conséquences assumées »), **proposition** : ne pas envoyer et
        afficher « adresse en attente de rattachement » à partir de `estEmailProvisoire`. **Alerte de rattachement quand
        l'encadrant a été repassé `CHEF`** : le rôle affiché se contredit avec le titre ; rare, aucun code. **Le `create`
        de la ligne provisoire** n'attrape pas non plus la P2002 d'une course : ajouté au bug 1 de la zone 7.
      - *Règles proposées pour le guide, non appliquées.* §5 tests : une fixture de mock ne contient pas une valeur qu'un
        vrai appel ne renvoie pas, pour faire passer une assertion. §3.5 ou §4 : une valeur sentinelle écrite dans une
        colonne métier (l'email provisoire) a **un prédicat `est…` unique**, lu par tous ceux qui lisent la colonne.

      **Note de mise en ligne, à transmettre à la personne qui déploie.** (1) Deux migrations s'appliquent dans l'ordre par
      `npx prisma migrate deploy` (jamais le seed) : `20261202120000_email_en_conflit_et_derniere_connexion`, puis
      `20261202190000_retrait_derniere_connexion` ; au final, `users` gagne **une seule colonne nullable**,
      `emailPlateformeEnConflit`. (2) Contrôler les lignes d'encadrant sans compte lié : requête de
      `docs/conflit-email-compte.md`, « Contrôle ». *(Le piège du jour J de l'alerte « pas vu depuis 6 mois », où tous les
      référents apparaissaient faute de données, **disparaît avec l'alerte**.)*

      **Laissé, avec sa raison.** `wp-progression.service.ts` garde ses avertissements de taille (361 lignes, six
      fonctions de plus de 30 lignes, dont `appliquerEtapesDeclarees` à 88) : ils existaient avant la zone, ce n'est pas
      le sujet de la carte E ; **repris en zone 7**. `ecrireProfilWp` (32 lignes) idem.

      **Migrations appliquées le 02/12/2026**, chacune après lecture du SQL par le mainteneur. La première (deux colonnes
      nullables, « colonnes seules », sans reprise de données), puis la seconde, qui retire `derniereConnexionAt` (nouvelle
      migration retenue). `npx prisma migrate deploy`, `npx prisma generate`, puis `npx prisma migrate diff --from-url
      <DATABASE_URL de .env> --to-schema-datamodel prisma/schema.prisma --script` : **« This is an empty migration »**, et
      `migrate status` : « Database schema is up to date ». Jamais le seed. Les **5 tests d'intégration** de
      `contraintes-schema.integration.test.ts` (jusque-là ignorés, MySQL arrêté) **passent**, dont la comparaison des emails
      sans tenir compte de la casse, qui n'était jusqu'ici « prouvée » que par des mocks. Avant la première application,
      ces 5 tests échouaient sur `The column users.emailPlateformeEnConflit does not exist` : c'était la migration
      manquante, pas un défaut des tests.

      **`npm run check`, règle de la zone : aucune erreur nouvelle.** `tsc` OK ; ESLint **6 erreurs et 73
      avertissements** (départ : 6 et 77 ; les six erreurs sont celles de la zone 7) ; Knip **3** (3, inchangé) ; Vitest
      **1168 verts, 0 ignoré** (départ : 1038 verts, 3 ignorés ; 1191 avant le retrait de l'alerte ; les tests d'intégration tournent) ; `next build` OK. `npm run check` s'arrête
      donc encore à ESLint, comme au départ : les étapes ont été lancées une à une.

      **Passe manuelle faite le 02/12/2026 par le mainteneur (règle 9).** Tous les comptes de test (chef, référent,
      Commission, Coordinateur, admin) se connectent normalement, le profil et la progression plateforme s'affichent, le
      retour sur la page demandée fonctionne. **Non testé à la main** : le rattachement refusé d'un encadrant (prouvé par
      les tests : ADR-0008 lignes 19 à 23 et 27), **reporté à la passe finale** (§4). **Fait après la passe, donc non
      couvert par elle** : l'absence d'email vers une adresse provisoire et l'affichage « Adresse en attente de
      vérification » (lignes 28 et 29), ainsi que le retrait de l'alerte et de la colonne ; **reportés eux aussi à la passe
      finale** (§4). Les deux alertes qui restent sur `/admin/dashboard` (email refusé, rattachement refusé) n'ont pas été
      citées par la passe : elles figurent aussi au §4.

---

## Zone 7 — Finitions

**Objectif** : plus aucun warning non justifié, plus de code mort, et le guide à jour.

### Découpage en cinq sous-zones (validé le 02/12/2026)

La zone ne tient pas en une session. Au 02/12/2026 : ESLint 6 erreurs et 73 avertissements (13 fichiers de plus de
250 lignes, 58 fonctions de plus de 30, 2 `incompatible-library`), Knip 3 symboles, un bug listé, une vingtaine de reports
des autres zones, et la passe manuelle « toutes les cases par régression » représenterait les 238 cases de
`fonctionnalites.md`. **Chaque sous-zone a sa propre liste de cases** ; la passe complète reste celle de la phase 3.
Une session par sous-zone : `npm run check` vert à la fin, sous-agent `relecteur-qualite`, commit
`refacto(qualite): zone 7<x> — <résumé>`. Les renommages passent **en dernier** et en commits séparés (principe de la
zone 0 : un renommage mêlé à un autre changement donne un diff illisible).

| Sous-zone | Contenu | Passe manuelle |
| --- | --- | --- |
| **7a — `check` au vert** | Les 6 erreurs ESLint (3 `set-state-in-effect`, `MessageList.tsx:75`, les 2 directives de `sidebar.tsx`) ; code mort Knip ; bug 1 (P2002), test d'abord ; bouton « signaler un bug » construit au clic ; reliquat des `select` Prisma et passe finale de vérification (dont ce que `AppClientLayout` envoie au navigateur) | Légère : première connexion, signaler un bug, journal, dashboard référent, fil |
| **7b — Services** | `discussion`, `justification`, `wp-progression`, `etape`, `suivi`, `analytics`, `storage` ; les actions et libs longues (cas par cas, voir la politique) ; `Acteur` dans `DiscussionService` ; `ecrireProfilWp` (le `catch` muet) | Légère (le filet de tests existe) |
| **7c — Barre latérale et enveloppe** | `ContextSwitcher` et `sidebar.tsx` (dont le `set-state-in-effect` de la l. 84, invisible pour ESLint, `delete item.href` et `forwardRef`) ; `lib/vue.ts` : des booléens calculés côté serveur, plus de rôle lu dans le navigateur (§3.4) ; restes de la zone 2 : deux `<main>`, écran plein répété trois fois, états vides, boutons « Nouveau », `<h1>` du dashboard référent | `fonctionnalites.md` §6 « Zone 7c » (écrite en ouvrant la sous-zone, d'après l'écran d'avant) |
| **7d — Grosses modales et tableaux** | `EtapeModal`, `JustificationModal`, `AccueilModal`, `EnAttente`, `GrilleEcussons`, `ARemettre`, `JournalTable`, `AdminDataTable`, les pages admin (`etapes`, `etapes/[id]`, `users`), `RevisionClient` | Liste de cases à écrire en ouvrant la sous-zone |
| **7e — Renommages et clôture** | `getUser`, `etapesReferent`, `JalonBadge`, `BADGE_HALF_WIDTH`, `referentName`, libellé « Admins » ; guide §1, §3.2, §6 ; **trois règles de guide reportées de 7b** : (a) §5 « Tests » : un module issu d'un éclatement emporte tous ses tests dans son propre `.test.ts`, seul un scénario d'ADR qui traverse plusieurs modules reste dans le fichier du point d'entrée ; (b) §3.2 ou §3.5 : un message de refus partagé par plusieurs services est une constante exportée de `lib/`, que le test de refus compare ; (c) §4 et §6 : toute écriture de validation d'un `ChefEtapeStatut` passe par `chef-etape-statut.service.ts`, verrouillée par une règle ESLint `no-restricted-syntax` (décidée le 07/12/2026, pour que toute écriture de validation passe par `enregistrerSiPasDejaValidee`, la correction de la double validation de la zone 4) ; `docs/outils-de-test-ecran.md` (évaluation) et `docs/proposition-ci.md` (YAML et note pour la personne qui déploie) ; **passe de regroupement du guide** : le raccourcir sans perdre une règle, parce qu'il est chargé dans chaque session (décision du 02/12/2026) | Légère : `fonctionnalites.md` §6 « Zone 7e » (écrite le 11/12/2026 avant le code : les renommages n'ont pas de case, `tsc` suffit ; les remarques (5) à (8) de la 7d et le libellé « Admins » changent l'écran) |

#### Décisions du mainteneur, 02/12/2026

1. **Fonctions longues : politique (B).** On découpe toute fonction de **plus de 60 lignes** ; entre 31 et 60, **cas par
   cas** (on découpe quand la fonction fait deux choses ; une Server Action qui suit l'ordre du guide, §3.6, ou une
   fonction à peine plus longue que le seuil reste telle quelle). Le seuil du guide (30) ne change pas. Ce qui reste
   en avertissement est **listé avec sa raison dans la note de la sous-zone** qui l'a laissé.
2. **Outils de test d'écran : aucun pour l'instant.** Une évaluation écrite dans `docs/outils-de-test-ecran.md` (7e) :
   coût, ce qui deviendrait automatique, pourquoi on n'installe rien. Ni Testing Library ni Playwright.
3. **Contrainte `CHECK` sur `etapes` : non.** Aucun écran ne crée d'étape, la version de MySQL en production est inconnue
   (avant 8.0.16 un `CHECK` est ignoré sans erreur). La phrase de l'ADR-0002 qui y renvoyait est corrigée (fait le
   02/12/2026).
4. **CI : un YAML proposé dans `docs/proposition-ci.md` (7e), avec une note pour la personne qui déploie.
   `.github/workflows/docker.yml` n'est pas modifié.**
5. **ADR-0007 ligne 14 : la navigation suffit.** `/referent/suivi` n'est pas ajoutée à la liste (consigné dans l'ADR le
   02/12/2026).
6. **Les cinq `router.refresh()` restent**, raison notée dans l'ADR-0007 (02/12/2026). Redondance connue et acceptée.
7. **`BUG_REPORT_EMAIL` : adresse en dur, décision révisée le 02/12/2026.** D'abord une variable d'environnement
   facultative (faite, committée, puis retirée) ; le mainteneur la remplace par une **constante** de
   `src/config/navigation.ts`, à côté de `BUG_REPORT_NAV_ITEM`, parce que la fonction est temporaire et sera retirée
   bientôt : une variable de plus à définir au déploiement, un état « sans variable » et ses tests coûtaient plus que la
   fonction ne dure. Plus de point 11 dans la note de mise en ligne, plus d'avertissement dans `check-env.mjs`. Le bouton
   qui construit le mail **au clic** reste.
8. **Validés tels que proposés** : pas de `global-error.tsx` ; le `select` de `getDashboardEtapesForChef` n'est pas
   resserré (données du chef lui-même, question de sécurité tranchée) ; `etape-filtres.service.ts` est conservé ; les
   lecteurs groupés de l'alerte (~30 petites requêtes d'une page d'admin) ne sont pas touchés ; `chemiseModel.tsx` et
   `contentChemise.tsx` ne sont **pas découpés** (la branche `feature/chemise-3d` les modifie ; leurs avertissements
   restent, justifiés ici) ; `GrilleEcussons.tsx`, qui n'est pas dans le diff de la branche, est découpé en 7d ; les deux
   `incompatible-library` (`ObjectifModal`, `FormationModal`) attendent le React Compiler (§3 du plan).

**Constat du 02/12/2026 : la note de la zone 1 est périmée.** « `AppClientLayout` reçoit encore l'objet Prisma `User`
complet » n'est plus vrai : depuis la zone 6, `getUser()` renvoie la liste blanche `sessionDe` (identifiant, nom,
adresse, image, rôle, groupe, fin d'accueil, profil de la plateforme, étapes suivies). `wpUserId`,
`emailPlateformeEnConflit` et `wpProgressionSyncAt` n'en font pas partie. Vérifié de nouveau en 7a.

### Fichiers concernés

- **Gros fichiers restants** (seuil `max-lines` 250) : `services/discussion.service.ts` (430),
  `admin/etapes/_components/EtapeModal.tsx` (367), `(dashboard)/…/panels/JustificationModal.tsx` (371),
  `components/application/sidebar/ContextSwitcher.tsx` (370),
  `components/application/accueil/AccueilModal.tsx` (353),
  `(dashboard)/…/contentChemise/chemiseModel.tsx` (352), `services/wp-progression.service.ts` (343),
  `components/application/sidebar/sidebar.tsx` (339), `contentChemise.tsx` (310),
  `components/suivi/EnAttente.tsx` (301), `GrilleBadges.tsx` → `GrilleEcussons.tsx` (279),
  `services/justification.service.ts` (269), `lib/wordpress-auth.ts` (253). Ceux que les zones 3, 4
  et 6 n'ont pas déjà réduits sont découpés ici.
- **Longues fonctions restantes** : 74 au départ ; les plus grosses hors zones déjà traitées
  (`ContextSwitcher` 274, `sidebar.tsx:64` anonyme 271, `JournalTable` 192, `AdminDataTable` 180,
  `AccueilModal` 172, `UsersClientPage` 160).
- **Directives sans raison** (§3.1, 2 erreurs) : `sidebar.tsx:219` et `:274` → un `-- <raison>` chacune, ou
  la directive disparaît (celle de `DashboardClient.tsx` a disparu avec son effet, zone 4).
- **Autres erreurs React** : `react-hooks/immutability` sur
  `components/discussion/MessageList.tsx:77` (`lastDay` réassignée après le rendu),
  `set-state-in-effect` restants (`signaler-un-bug/ClientPage.tsx:82`,
  `components/analyse/JournalTable.tsx:125`, `ReferentDashboardClient.tsx:70`).
- **`select` Prisma non ciblés — le reliquat.** Les 16 lectures de l'audit (§5.2 point 1) sont
  réparties dans les zones propriétaires (règle 10) ; il reste ici celles qu'aucune zone n'ouvre :
  `formation.service.ts:13`, `suivi-etape3.service.ts:23/50` (leur `JUSTIFICATION_SUIVIE_INCLUDE` est resserré
  depuis la zone 4), `analytics.service.ts:120`, `etape.service.ts` `getDashboardEtapesForChef` (vérifié en
  zone 4 : lignes complètes `Etape`, `Objectif` et `Justification` **du chef lui-même**, aucune donnée d'un
  autre utilisateur ; les resserrer demande de réécrire `EtapeAvecObjectifs`). Plus la
  **passe finale** : vérifier qu'il ne reste aucune lecture non ciblée, et pour chacune se demander
  **si la donnée part vers un composant client** — c'est à vérifier cas par cas, pas à supposer.
- **Code mort Knip restant** : `LIBELLE_SANS_GROUPE` et `libelleGroupe` (`lib/groupes.ts:3` et `:11`),
  `GroupePlateforme` (`services/accueil.service.ts:14`).
- **Évaluer des tests de composants ou de bout en bout, pour réduire la passe manuelle** (règle 9).
  `npm run check` ne prouve aujourd'hui ni une enveloppe de page, ni un état vide, ni la `key` d'une modale,
  ni un rafraîchissement, et `docs/fonctionnalites.md` (§6 « Modales d'admin », « Titres de page »,
  « Page en erreur », droits par rôle) repose sur une vérification manuelle à chaque zone. À évaluer,
  **sans rien installer avant d'avoir décidé** (**décidé le 02/12/2026 : aucun outil**, évaluation écrite en 7e, voir
  la décision 2) :
  (a) **Vitest + Testing Library** (`jsdom` ou `happy-dom` pour les seuls `*.test.tsx`,
  `@testing-library/react`, `@testing-library/user-event`) : le moins cher ; couvre l'ouverture A → B d'une
  modale, les états vides, les titres ; ne couvre ni les Server Components asynchrones, ni la session, ni le
  rafraîchissement venu du serveur ;
  (b) **Playwright** : couvre le parcours réel (droits par rôle, modales, page d'erreur, mobile), mais
  demande une session WordPress simulable (cookie `wordpress_logged_in*` et API WordPress, voir
  `getSessionWp`), une base de test amorcée et un job de CI (voir l'item CI plus bas).
  Livrable : une recommandation courte ici (outil retenu ou refus, coût, liste des cases de
  `fonctionnalites.md` qui deviendraient automatiques). Si un outil est retenu, la règle 9, le §5 « Tests »
  et le §6 du guide sont mis à jour dans la même modification et `npm run check` l'enchaîne.
- **Restes de la zone 2** (relevés par la relecture, hors de son périmètre) : deux `<main>` imbriqués
  (`app/layout.tsx:43` et `AppClientLayout.tsx:132`) ; `not-found.tsx`, `non-membre/page.tsx` et
  `ErreurPage` répètent les mêmes classes d'écran plein, trois fois (§5 « répété trois fois → un
  composant ») ; pas de `global-error.tsx` ; les cartes mobiles de `admin/users` et `admin/etapes` et
  la grille d'`admin/assignations` n'affichent rien quand la liste est vide ; les boutons « Nouveau » de
  `admin/formations`, `admin/etapes` et `admin/etapes/[id]` ont trois styles différents ; `referent/dashboard`
  n'a pas de `<h1>` quand il affiche seulement un message ; `ReferentDashboardClient.tsx:70`
  (`set-state-in-effect`) et `MessageList.tsx:75` (`immutability`) restent des erreurs ESLint.
- **`router.refresh()` redondants après une action qui revalide** (reportés par la zone 5, ADR-0007 ; **décidé le
  02/12/2026 : ils restent**, décision 6 ci-dessus, la liste qui suit n'est plus à traiter) :
  `(dashboard)/…/panels/JustificationModal.tsx:82` et `:131`, `components/suivi/Historique.tsx:48`,
  `components/suivi/ARemettre.tsx:226`, `components/application/accueil/AccueilModal.tsx:110`. L'action appelée
  revalide déjà la liste de son écriture (`revaliderApres`), et le guide §4 ne veut un `router.refresh()` que
  si l'action ne peut pas revalider elle-même. Les retirer **un par un**, en cochant à la main la case de
  `fonctionnalites.md` qui correspond (règle 9) : sans cette passe, une régression est silencieuse. Le seul
  `router.refresh()` à garder est celui de `RafraichirALaNavigation` (le socle). Vérifier d'abord, pour chacun, que
  l'action revalide bien l'écran où se trouve la modale (`ecransApres`), sinon l'écran resterait périmé.
- **`/referent/suivi` absent de la ligne 14 de l'ADR-0007** (**décidé le 02/12/2026 : la navigation suffit**, consigné
  dans l'ADR, décision 5 ; rien à faire) : la page lit `user.etapesReferent`
  (`(referent)/referent/suivi/page.tsx:13`), donc **toute** étape pour un admin, mais `etape-modifiee`
  (`lib/revalidation.ts`) ne la liste pas. Tant que Next vide tout le cache de l'acteur après une revalidation
  (comportement « temporaire » de `revalidatePath.md`), le défaut ne se voit pas ; il apparaîtra le jour où Next le
  limite à la route nommée. À trancher avec le mainteneur (« ni plus ni moins » : l'ADR liste exactement les écrans
  de chaque ligne) : soit ajouter `/referent/suivi` (et ses voisines `/commission/suivi`, `/coordination/suivi`) à
  la ligne 14, avec son test, dans l'ADR et dans `lib/revalidation.ts` en même temps ; soit consigner dans l'ADR
  que la navigation suffit.
- **`BUG_REPORT_EMAIL` en dur** (audit §5.2 point 4) : **gardée en dur, décision du 02/12/2026** (fonction temporaire,
  voir la décision 7). L'écart de l'audit est assumé : l'adresse personnelle reste dans le dépôt tant que la fonction
  existe.
- **Enums Prisma retapées en chaîne brute** (point 1 « à arbitrer » de l'audit §7) : `statut: "VALIDE"`
  / `"SOUMISE"` dans une douzaine de `where`. **Tranché** : TypeScript les vérifie contre l'enum, donc
  on ne crée une constante nommée que là où le même **ensemble** de statuts est répété (comme
  `STATUTS_VALIDES` de `lib/justification.ts`), pas pour une valeur unique dans un `where`.
- **CI (`.github/workflows/docker.yml`)** (**décidé le 02/12/2026 : le workflow n'est pas modifié**, un YAML proposé et
  une note pour la personne qui déploie vont dans `docs/proposition-ci.md`, en 7e, décision 4) : elle construit et pousse l'image mais ne lance **aucun
  test**. Une fois `npm run check` vert (donc après les zones 2 à 6 : il reste aujourd'hui 19 erreurs
  ESLint), la faire lancer `npm run check` **avec un service MySQL**, pour que les tests d'intégration
  (`lib/contraintes-schema.integration.test.ts`) ne soient plus ignorés : sans base, ils sautent et la
  contrainte `ON DELETE RESTRICT` n'est vérifiée nulle part en CI. Le workflow n'est pas un fichier du
  refacto : **à coordonner avec la personne qui gère le déploiement** avant de le modifier (le job
  de construction pousse sur `ghcr.io` ; ajouter un job de test qui précède la construction est la forme
  la moins risquée). `DATABASE_URL` du service doit désigner `localhost` ou `127.0.0.1` (le test refuse
  tout autre hôte).
- **Guide** : §1 (tableau des fichiers de référence, à mettre à jour avec les modules créés : le socle
  UI est déjà fait en zone 2 ; reste `dossier.service`, *seam* d'envoi, module de revalidation, et
  `acces.service` si une zone l'a changé), §3.2 (ajouter le
  renvoi à `GLOSSARY.md` comme source du vocabulaire métier), §6 (tableau de l'outillage et
  « Exceptions déclarées » si une exception a été ajoutée ou retirée).
- **`services/etape-filtres.service.ts`** : créé en zone 0 parce que `suivi.service.test.ts` (comme
  `suivi-etape3.service.test.ts`) mocke `@/services/etape.service` en entier, `{ EtapeService: {} }` :
  tout autre export de ce module y est « not defined on the mock ». À réévaluer avec un mock partiel
  (`vi.importActual`) : si l'import réel de `etape.service`, donc de `notification.service` et de sa
  chaîne, reste inoffensif dans ces tests, `FILTRE_ETAPES_A_OBTENIR` retourne dans `etape.service.ts`
  et ce fichier `.service` sans classe disparaît.
- **Option refusée le 02/12/2026 (décision 3) : contrainte `CHECK` sur `etapes`** pour que l'état « `ETAPE2` au niveau 3 » devienne
  impossible en base, et non plus seulement non créable par l'admin (ADR-0002). Forme à employer :
  `CHECK (type = 'JALON' OR (type = 'ETAPE2' AND niveau < 3) OR (type = 'ETAPE3' AND niveau >= 3))`.
  L'équivalence « `ETAPE3` ⇔ niveau ≥ 3 » ne tient pas telle quelle : le Jalon Servir (`JALON`, niveau 3)
  serait refusé, d'où l'exemption des Jalons. **Vérifié le 30/11/2026 sur la base locale (MySQL
  9.7.1)** : elle s'ajoute sur les 29 lignes existantes ; `UPDATE etapes SET niveau = 1 WHERE type =
  'ETAPE3'` est refusé (erreur 3819) ; `prisma migrate diff --from-schema-datasource` continue de
  répondre « empty migration » avec la contrainte en place (Prisma ne suit pas les `CHECK` : elle
  s'écrit à la main dans une migration). Contrainte retirée de la base locale après le test. **Non
  vérifié** : `migrate dev` et sa base fantôme ; la version de MySQL en production (avant 8.0.16, un
  `CHECK` est ignoré sans erreur) ; la production elle-même, qui doit passer le même `SELECT` que la
  note de mise en ligne de la zone 0 avant que la contrainte puisse s'y ajouter.

### Écarts au guide corrigés

§3.4 « Signaux d'alerte », §3.1 (directives), §5 (`select` ciblé), §4 « Configuration »,
§3.4 « Pas de code mort », §6 (tableau à jour).

### Fonctionnalités concernées

Toutes, par régression : cette zone est celle où `npm run check` doit finir **sans warning restant
non justifié**, et où la phase 3 (revue finale) prend le relais.

### Bugs à corriger dans cette zone

1. **Corrigé en 7a le 02/12/2026** (tests d'abord, voir la note de 7a). **La première connexion de deux requêtes simultanées peut lever** (venu de la zone 6, relecture du 02/12/2026,
   reporté ici sur décision du mainteneur). `reconcilier` (`services/compte.service.ts`) : le `create` d'une personne
   qui n'a pas encore de ligne, et l'`update` de rattachement par email, n'attrapent pas la P2002. Deux requêtes
   concurrentes de la même personne (page, prefetch, layout) ne trouvent toutes deux aucune ligne ; la seconde viole
   `users.wpUserId` (ou `users.email`) et lève, d'où une page d'erreur passagère. **Établi par lecture du code, pas par
   un test.** **Test d'abord** : un `create` (puis un rattachement) qui rejette une vraie
   `PrismaClientKnownRequestError` P2002 (modèle : le bloc « email refusé » de `compte.service.test.ts`) ; il échoue tant
   que l'erreur remonte. Correction attendue : attraper la P2002, relire la ligne par `wpUserId` (l'autre requête vient
   de la créer) et la renvoyer ; une autre erreur remonte. Le `create` de la ligne provisoire de
   `creerEnAttenteDeRattachement` est concerné de la même façon.

Pour le reste : aucun. Si un `select` élargi s'avère envoyer des champs sensibles à un composant client, c'est un
point de sécurité : il est noté ici et corrigé en priorité, pas reporté.

- [x] **7a** — `npm run check` au vert — code fait le 02/12/2026 ; **passe manuelle faite, tout est conforme** (cases :
      `fonctionnalites.md` §1.9 et §6 « Zone 7a »). Conformes (mainteneur, 02/12/2026) : le lien profond du référent, le
      fil de discussion et le bouton « Écrire le mail » de `/signaler-un-bug`, qui ouvre le logiciel de mail.

      ✅ Fait — **Quoi.** `npm run check` va de nouveau jusqu'au bout (première fois depuis la zone 4) : ESLint passe de
      6 erreurs à 0, Knip de 3 symboles à 0, un bug listé est corrigé, et une adresse personnelle sort du dépôt.

      **Où / comment.**
      - **Erreurs React.** `JournalTable.tsx` : la page revient à 1 dans `handleRecherche` et `handleType`, plus d'effet
        (et deux `useMemo` / `useCallback` inutiles retirés pour que le fichier reste sous 250 lignes).
        `ReferentDashboardClient.tsx` : le lien profond est consommé **pendant le rendu** par un état
        `lienProfondConsomme`, au lieu d'un effet et d'une ref ; même comportement qu'avant (une seule ouverture par
        instance du composant, l'onglet « en attente du chef » choisi pour une demande de précision). Une `key` aurait
        rouvert la fenêtre à chaque lien profond et remis l'onglet à zéro : un changement visible. `MessageList.tsx` :
        l'étiquette du jour se compare au message précédent au lieu d'une variable réassignée. `sidebar.tsx` : les
        `useCallback` de `renderNestItem` et `renderItem` (dépendances incomplètes, d'où les deux directives sans raison)
        sont retirés, les trois fonctions de rendu sont de simples fonctions ; la directive a disparu avec ce qui la
        rendait nécessaire.
      - **Code mort Knip.** `LIBELLE_SANS_GROUPE`, `libelleGroupe` (`lib/groupes.ts`) et `GroupePlateforme`
        (`accueil.service.ts`) ne sont plus exportés : ils servaient seulement dans leur fichier.
      - **Bug 1 (course P2002).** Tests d'abord : un `create` et la création de la ligne provisoire qui rejettent une vraie
        `PrismaClientKnownRequestError` P2002 ; les deux échouaient (la P2002 remontait). Correction dans
        `services/compte.service.ts` : `ecrireOuRelireSiCourse` attrape la P2002, relit la ligne par `wpUserId` (l'autre
        requête vient de l'écrire) et la renvoie ; si aucune ligne ne porte ce `wpUserId` (adresse prise par une autre
        personne) ou si l'erreur n'est pas une P2002, l'erreur remonte. `reconcilier` se découpe en `creer` et
        `rattacher` pour rester sous 30 lignes. **Le rattachement par email n'est pas gardé** (correction de la
        relecture) : deux requêtes qui rattachent la même ligne écrivent la même valeur sur la même ligne, ce que l'index
        unique accepte ; une P2002 y exigerait qu'une **autre** ligne porte déjà ce `wpUserId`, cas que la lecture initiale
        par `wpUserId` écarte. Le texte du bug 1 le supposait ; un test qui simulait cette P2002 passait « pour de
        mauvaises raisons » et a été retiré.
      - **Page « Remonter un bug ».** Le mail se construit **au clic** (`lib/signalement-bug.ts`, avec son test), ce qui
        supprime l'effet qui recopiait `navigator` et l'heure dans un état. La page serveur passe `compte` (« nom
        (adresse) »). **L'adresse reste une constante** (`BUG_REPORT_EMAIL`, `config/navigation.ts`) : une première version
        la sortait en variable d'environnement facultative (lue par la page serveur, message « non configurée » et aucun
        bouton sans elle, avertissement de `check-env.mjs`, point 11 de la note de mise en ligne) ; le mainteneur l'a
        retirée le 02/12/2026 (décision 7 : fonction temporaire). `fonctionnalites.md` §1.9 décrivait un formulaire qui
        n'existe pas (la page ouvre la messagerie) : corrigée.
      - **`select` Prisma : passe finale.** Les douze lectures sans `select` de premier niveau du dépôt, plus les cinq qui
        passent par un `include` à sélection imbriquée (repérées par la relecture), ont été relues une par une, avec la
        question « cette donnée part-elle vers un composant client ? ». **Resserrée** : `FormationService.list` (plus de
        `createdAt` ni `updatedAt` ; `FORMATION_SELECT`, type `FormationAffichee`, test). **Laissées, avec leur raison** :
        `JUSTIFICATION_SUIVIE_INCLUDE` (six lectures de `referent.service` et `suivi-etape3.service` : colonnes de
        la justification que le lecteur a le droit d'ouvrir, aucune donnée d'un tiers) ; `referent.service` `lireDossier`
        (objectifs et justifications du chef dont le dossier est ouvert, droit vérifié avant) ; `etape-admin.service`
        (pages d'admin, la modale édite tous les champs) ; `getDashboardEtapesForChef` (données du chef lui-même,
        décision du 02/12/2026) ; les deux lectures de `compte.service`, qui restent côté serveur. Les cinq `include` à
        sélection imbriquée : `assignation.service` `listEtapesAvecReferents` et `etape-admin.service` `list` (pages
        d'admin, personnes restreintes à `USER_RESUME_SELECT`), `discussion.service` `getThread` (le fil que le lecteur a
        le droit d'ouvrir, auteur et fichier restreints, jamais `cheminFichier`), `justification.service` ×2 (lectures
        internes, jamais renvoyées). `analytics.service.ts`
        était déjà ciblé. Le `select` des notifications lit les messages même pour un chef : volume de quelques lignes,
        jamais envoyé au navigateur, non resserré.
      - **Ce que `AppClientLayout` reçoit** (vérifié, la note de la zone 1 était périmée) : `getUser()` renvoie la liste blanche
        `sessionDe` (identifiant, nom, adresse, image, rôle, groupe, fin d'accueil, profil de la plateforme, étapes
        suivies). Le profil de la plateforme ne porte que le groupe, la branche, les fonctions et la progression de la
        personne elle-même. Ni `wpUserId`, ni `emailPlateformeEnConflit`, ni `wpProgressionSyncAt`. Aucune faille.

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille, aucune régression de comportement ; deux MOYEN.**
      (1) Le garde de `rattacher` visait une P2002 que MySQL ne lève pas : retiré avec son test (voir bug 1).
      (2) `sidebar.tsx` : `useEffect(() => setSelected(defaultSelectedKey), [defaultSelectedKey])` est un
      `set-state-in-effect` **que ESLint ne signale pas** (le compilateur abandonne la fonction, probablement à cause de
      `delete item.href` ou de `forwardRef`) ; « 0 erreur » ne veut pas dire « plus de motif interdit ». **Inscrit en
      7c**, avec `delete item.href` (mute une prop) et `React.forwardRef` (le guide §5 veut `ref` en prop).
      MINEUR **corrigés** : `unicite` défini une fois, l'espion du journal dans un `beforeEach`, le bloc de tests nommé
      d'après le cas ; `MessageList` calcule une fois l'étiquette de chaque jour ; la page `signaler-un-bug` passe
      `compte` (« nom (adresse) ») au lieu de la session ; les constantes de `signalement-bug.ts` sont regroupées ; un
      test prouve l'encodage du lien (`&`, `#`, `+`, accents) ; un test de rendu couvre le lien profond du référent
      (`ReferentDashboardClient.test.ts`, vérifié par mutation) ; la case du lien profond couvre les trois pages ;
      README ; l'adresse personnelle n'est plus citée dans les docs.
      **Laissés, avec leur raison.** « Écrire le mail » est un bouton et non plus un `<a href="mailto:">` : le corps du mail
      porte le navigateur et l'heure **du clic**, qu'un lien rendu côté serveur ne peut pas connaître ; contrepartie
      acceptée (le lien n'est pas copiable ni utilisable avant l'hydratation). `handleCopyEmail` n'attrape pas le rejet de
      `navigator.clipboard.writeText` : antérieur à 7a, rare (contexte non sécurisé), aucune surface d'erreur sur cette page.
      `JournalTable` : le type `(typeof TYPES)[number]["key"]` reste écrit deux fois, le nommer ajoutait deux lignes à un
      fichier qui fait exactement 250 lignes (il est découpé en 7d). `JournalTable.tsx` est à 250 lignes, à garder en tête.
      **Règles de guide : décidées le 02/12/2026**, voir la fin de la note.

      **`npm run check`, règle de la zone : aucune erreur nouvelle, et plus aucune.** `tsc` OK ; ESLint **0 erreur et 73
      avertissements** (départ : 6 et 73, aucun nouvel avertissement) ; Knip **0** (3 au départ) ; Vitest **1183 verts**
      (1168 au départ : 4 pour la course, 4 pour `signalement-bug`, 2 pour la page « signaler un bug », 2 pour la formation,
      3 pour le lien profond du référent) ; `next build` OK.

      **Règles de guide, décidées par le mainteneur le 02/12/2026.** *Appliquées* : (1) §5 « Effets » : pour consommer **une
      seule fois** une valeur arrivée par les props (le lien profond), un état drapeau et un `setState` gardé par ce drapeau
      pendant le rendu ; ni effet ni ref ; une `key` rouvrirait la fenêtre à chaque lien. (2) §5 « Tests » : un test de
      concurrence ne simule une P2002 que pour une collision que la base peut réellement produire (une **autre** ligne détient
      la clé, pas la même ligne). *Sans objet* : la règle sur les variables d'environnement facultatives, proposée avec la
      première version de `BUG_REPORT_EMAIL`, n'a jamais été écrite dans le guide (la variable a été retirée). *Refusée* : un
      test qui lit les sources et cherche `useEffect(() => { setX(…) })`, parce que ESLint ne voit pas les composants que le
      compilateur abandonne (un outil de plus) ; l'effet de `sidebar.tsx` est inscrit en 7c et au §1 du guide.
- [x] **7b** — Services — code fait le 03/12/2026 ; **passe manuelle faite le 08/12/2026, tout est conforme** (cases :
      `fonctionnalites.md` §6 « Zone 7b »). Conformes (mainteneur, 08/12/2026) : la pièce jointe, soumettre et retirer,
      valider puis « Revenir sur la validation » juste après, l'étape validée, la progression plateforme, le suivi et les
      écussons, l'analyse, l'icône d'étape. Aucune régression. Deux gênes d'ergonomie relevées pendant la passe, **non
      faites** (comportements identiques à ceux d'avant la 7b) : `docs/ameliorations-ergonomie.md`.

      ✅ Fait — **Quoi.** Les sept services de la sous-zone sont découpés selon la politique (B) : plus aucune fonction de
      plus de 60 lignes dans `services/`, `actions/` et `lib/`, plus aucun fichier de service au-dessus de 250 lignes,
      `DiscussionService` reçoit un `Acteur`, `ecrireProfilWp` journalise la cause de l'échec. Le comportement visible ne
      change pas, sauf deux défauts hors liste corrigés (une écriture réussie jamais présentée comme un échec, une pièce
      jointe orpheline, voir plus bas).

      **Où / comment.**
      - **`storage`.** `lib/stockage-fichier.ts` (nouveau, + test) : `nettoyerDossier` et `nomFichierStocke`, les deux
        règles d'assainissement du chemin et du nom d'un fichier téléversé (un test prouve qu'un dossier `../..` ne
        remonte pas). `StorageService.uploadFile` les appelle ; premier test de `uploadFile` lui-même (écriture dans un
        dossier temporaire).
      - **`analytics`.** `construireJournal` (+ `toEvenement`) passe dans `lib/analytics.ts` avec ses tests ;
        `filtreValidation` est écrit une fois et sert au journal et au décompte par groupe (la même règle « validé par ce
        référent, dans cette période, sur cette étape »).
      - **`suivi`.** `marquerRemis` se lit en deux temps nommés (`trouverOuCreerRemise`, `rattacherEcussons`) ;
        `lib/suivi.ts` : `lignesEnAttente` se découpe en `ligneDeJustification` et `ligneDossierAValider`.
        `suivi.service.ts` fait exactement 250 lignes : à garder en tête.
      - **`wp-progression`** (361 → 205 lignes). Le calcul de ce qu'il faut créer, promouvoir ou retirer est pur :
        `planifierEtapesDeclarees` (`lib/wordpress-progression.ts`, + 6 tests) ; l'écriture du plan est dans
        `services/chef-etape-statut.service.ts` (`ecrirePlanDeclaration`, + test). Ce que le profil et l'accueil lisent et
        déclarent (`getEtatProgressionPlateforme`, `declarerSurPlateforme`) sort dans
        `services/progression-plateforme.service.ts` (nouveau, + test, dont le cas de succès de `declarerSurPlateforme`
        que rien ne couvrait). `WpProgressionService` ne garde que la synchronisation.
      - **`etape`** (333 → 159). `EtapeService` ne lit plus que le parcours du chef (`getProgressForChef` a désormais ses
        tests : objectifs faits et total, verrouillage, origine de la validation, statuts comptés). Les validations
        (`validerEtape2PourChef`, `validerEtape3PourChef`, `autoValiderJalon`) sont dans
        `services/validation-etape.service.ts` ; l'écriture « enregistrer si pas déjà validée »
        (`enregistrerSiPasDejaValidee`) rejoint `chef-etape-statut.service.ts`. **Ce module écrit les validations
        (`statut`, `origine`, `valideeAt`, `valideeParId`) et le plan de déclaration de la plateforme** ; il n'écrit pas
        `remiseId`, que `suivi.service.ts` écrit (remise des écussons). Les noms `…PourChef` évitent la collision avec les
        actions `validerEtape2` / `validerEtape3`.
      - **`discussion`** (462 → 231) : `getFil` (`fil-discussion.service.ts`), `stockerPieceJointe` et `avecPieceJointe`
        (`piece-jointe.service.ts`, qui porte aussi `FichierData`), `validerJustification` et `annulerValidation`
        (`validation-justification.service.ts`) sortent de la classe, chacun avec son test (les 1284 lignes de
        `discussion.service.test.ts` sont réparties entre quatre fichiers ; seuls les scénarios d'ADR qui traversent
        plusieurs modules restent dans `discussion.service.test.ts`). **`Acteur`** : `getFil(acteur, …)`,
        `postMessage({ acteur, … })`, `validerJustification({ acteur, referentName, … })`, `annulerValidation({ acteur, … })` ;
        les actions passent `user` tel quel, trois tests vérifient que l'acteur de la session arrive au service.
        **Un seul enregistrement « message + mise à jour de la justification »** (`ajouterMessageEtChangerStatut`, une
        transaction, `miseAJour` restreint à `statut`, `soumiseAt`, `valideeAt`, `valideeParId`) sert à poster, à valider,
        à annuler une validation et à retirer une soumission, à la place de quatre copies ; `postMessage` se lit en
        `verifierEcriture` puis `ecrireMessageDuChef` ou `ecrireMessageDEvaluateur` (deux fonctions, pas un booléen de
        sélection). `MESSAGE_JUSTIFICATION_INTROUVABLE` et `MESSAGE_ACCES_REFUSE` (`lib/justification.ts`) remplacent les
        textes écrits cinq et trois fois, y compris dans `api/files/[id]/route.ts`.
      - **`justification`** (284 → 244) : `annulerSoumission` (`annulation-justification.service.ts`, qui reprend les
        tests de `annuler`, ADR-0006 ligne 14 compris) ; `ecrireJustification` (mettre à jour ou créer) est écrit une fois
        pour la soumission et pour l'enregistrement sans évaluation.
      - **Actions.** `submitCompetence` et `submitRealisation` partagent `autoriserSoumission` (`actions/dashboard/soumission.ts` :
        session + schéma, écrits une fois au lieu de deux) ; `postMessage` a son `autoriserEnvoi`. `submitRealisation` et
        `postMessage` passent par **`avecPieceJointe`** (stocker, écrire, supprimer le fichier si l'écriture est refusée ou
        lève) au lieu de deux cycles de vie écrits à part. L'action `postMessage` n'a plus ses deux aides locales ;
        `competence.actions.test.ts` et `realisation.actions.test.ts` sont nouveaux.
      - **`ecrireProfilWp`** (`lib/wordpress-progression-client.ts`) : le `catch` ne se tait plus, il fait un
        `console.error` avec la cause ; le message renvoyé à l'écran est identique. **L'oubli de la session en cache
        n'est plus dans le `try`** (voir le deuxième bug corrigé).
      - **Libs.** `creerCacheMemoire` (56 → sous 30 : `lireEntree` et `faireDeLaPlace` sortent de la fermeture),
        `agregerValidationsParGroupe` (35 → sous 30 : `entreeDeGroupe`), le comparateur de tri « sans groupe en dernier,
        puis total décroissant, puis libellé » était écrit deux fois dans `lib/groupes.ts` : `comparerEffectifs`,
        `resoudreProgressionWp` (`indexerEtapes`), le schéma Zod d'`updateEtapeEcusson` passe au niveau du module.
      - `NouveauMessage` n'est plus exporté (`types/index.ts`) : Knip l'a signalé, seul son fichier le lit.

      **Deux bugs corrigés, hors de la liste de la zone (règle 2 respectée : le test échouait d'abord).**
      *1. Plateforme « injoignable » après une écriture réussie* (décision du mainteneur, 03/12/2026, sur le principe de
      l'ADR-0006 : ce qui suit une écriture réussie ne la fait jamais passer pour un échec). Dans `ecrireProfilWp`,
      l'oubli de la session WordPress mise en cache (`oublierSessionWp`) était dans le même `try` que l'appel à la
      plateforme : s'il échouait **après** une écriture réussie, l'écran disait « Plateforme injoignable » alors que le profil
      était modifié. Il passe dans `oublierSessionEnCache`, qui attrape et journalise ; l'action répond « succès ». Test
      « ADR-0006 : une écriture réussie reste un succès quand l'oubli de la session en cache échoue » (échouait, passe) et
      « ne tente pas d'oublier la session quand la plateforme refuse ». Contrepartie : si l'oubli échoue, la session en
      cache (60 s) peut rester périmée jusqu'à son expiration.
      *2. Pièce jointe orpheline*, invisible, sur demande de la relecture.
      `submitRealisation` (action) stockait le fichier puis ne le supprimait que si le service **répondait** par un refus ;
      si le service **levait** (panne de base), le fichier restait sur le disque sans ligne en base (`postMessage`, lui,
      nettoyait dans les deux cas). **Prouvé d'abord** : le test « est supprimée quand le service lève » de
      `realisation.actions.test.ts` échouait ; il passe avec `avecPieceJointe`, dont `piece-jointe.service.test.ts` porte
      les cinq cas. Aucune manipulation à la mise en ligne.

      **Fonctions restées en avertissement (31 à 45 lignes), avec leur raison** (politique (B), « cas par cas »).
      *Server Actions qui suivent l'ordre du guide §3.6* (`authorizeRole` → `safeParse` → service → `revaliderApres`, plus
      l'échafaudage `try` / `catch` que le §3.5 impose, soit une dizaine de lignes) : `submitCompetence` (31),
      `annulerJustification` (32), `submitRealisation` (38), `postMessage` (34), `tenterValidation` (34),
      `terminerAccueil` (32), `marquerEcussonsRemis` (33), et dans `admin/_actions/etape.actions.ts` `createEtape` (34),
      `updateEtape` (33), `updateEtapeEcusson` (34). *Libs* : `construireCsp` (45 : un tableau de directives, une ligne
      par directive), `layout` de `email-templates.ts` (48 : un seul gabarit HTML). Aucune ne fait deux choses.

      **Défauts repérés, non corrigés** (règle 1, hors de la liste de la zone).
      (2) `StorageService.deleteFile` avale toute erreur, pas seulement « fichier absent ».
      (3) `stockerPieceJointe` renvoie à l'écran le message brut d'une erreur de `fs` : il peut contenir un chemin du
      serveur (les refus de type et de taille sont des phrases écrites, les autres erreurs non). (4) Dans les
      `discussion.service.test.ts` et `justification.service.test.ts` d'origine, des titres de tests restent en anglais
      (la règle « une langue par fichier » est tenue dans les fichiers nouveaux).

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille, aucun comportement visible modifié (chaque fonction
      déplacée a été comparée à `HEAD`) ; cinq MOYEN, tous traités.** (1) La note annonçait un module « seul écrivain » des
      statuts d'étape, ce que `suivi.service.ts` contredit pour `remiseId` : le périmètre est précisé ci-dessus. (2) Une
      quatrième copie du couple « message + statut » dans `annulation-justification.service.ts` : remplacée. (3)
      `getProgressForChef`, réécrite sans aucun test : testée. (4) Les deux actions les plus longues portaient chacune un
      cycle de vie de la pièce jointe, avec des garanties différentes : `avecPieceJointe`. (5) Une trentaine de tests de
      refus ne vérifiaient pas le motif : ils comparent maintenant le message à une constante nommée (nouvelles :
      `MESSAGE_JUSTIFICATION_INTROUVABLE`, `MESSAGE_ACCES_REFUSE`, `MESSAGE_CONTENU_VIDE`, `MESSAGE_OBJECTIF_INTROUVABLE`,
      `MESSAGE_SOUMISSION_VIDE`, `MESSAGE_JALON_INTROUVABLE`, `MESSAGE_ECUSSONS_PLUS_A_REMETTRE`) ou à la phrase construite
      avec `LIBELLE_TYPE_OBJECTIF`. MINEUR traités : docs vivantes (ADR-0001, 0002, 0005, 0006, `etape-3-profils.md`,
      `sync-progression-plateforme.md`) qui citaient des symboles disparus ; deux `ETAPE_PROGRESSION_SELECT` de contenu
      différent renommés (`ETAPE_PARCOURS_SELECT`, `ETAPE_PLATEFORME_SELECT`) ; `statut` de `ajouterMessageEtChangerStatut`
      renommé `miseAJour` et restreint ; `fromChef` calculé une fois et renommé `estLeChef` ; tests rangés avec leur module
      (le bloc « Commission assignée », ADR-0006 ligne 14) ; mocks morts retirés ; le test de `getFil` vérifie l'ordre des
      messages et l'étape validée ; le titre d'un test de `planifierEtapesDeclarees` dit ce qu'il vérifie.
      **Laissés, avec leur raison.** `enregistrerSansEvaluation` lit `statut` en plus de `id` (une colonne de plus, jamais
      envoyée au navigateur ; la requête est la même que celle de la soumission). Les `import type` de services dans des
      composants client (neuf fichiers) : **autorisés** (décision du 03/12/2026, voir ci-dessous).

      **Règles de guide.** *Appliquée* (décision du mainteneur, 03/12/2026) : §3.8, la case « aucun composant client
      n'importe `prisma` ni un service » dit maintenant « par valeur » : un `import type` d'un service est autorisé, il
      disparaît à la compilation. *Gardées pour la passe de regroupement du guide en 7e* (décision du mainteneur,
      03/12/2026) : (a), (b) et (c) ci-dessous ; la proposition (d) est réglée par la règle appliquée.
      (a) §5 « Tests » : un module issu d'un éclatement emporte tous ses tests dans son propre `.test.ts` ; seul un
      scénario d'ADR qui traverse plusieurs modules reste dans le fichier du point d'entrée, et son `describe` le dit.
      (b) §3.2 ou §3.5 : un message de refus partagé par plusieurs services est une constante exportée de `lib/`, et le
      test de refus la compare. (c) §4 : « une écriture de `ChefEtapeStatut` de validation passe par
      `chef-etape-statut.service.ts` », verrouillée par une règle `no-restricted-syntax` (décidé par le mainteneur le 07/12/2026, à écrire en 7e) comme
      pour `prisma.notification`.

      **Chiffres.** ESLint **0 erreur et 38 avertissements** (73 au départ : `max-lines-per-function` 58 → 27 et
      `max-lines` 13 → 9 ; il ne reste dans `services/` aucun avertissement, les neuf `max-lines` restants sont des
      composants de 7c, 7d et de la branche `feature/chemise-3d`) ; Knip **0** ; Vitest **1246 verts**, dont les 5 tests d'intégration (MySQL démarré, aucun ignoré) ; 1183 verts au départ ; `next build` OK. Le code de production grossit de quelques centaines de
      lignes net (huit modules de plus, avec leurs imports et leurs signatures) ; chaque fonction y est plus courte.

      **Règle de conduite ajoutée à `CLAUDE.md` (section Git, 03/12/2026).** Ne jamais lancer `git checkout`,
      `git restore` ou `git reset` sur un fichier qui a des modifications non commitées sans demander, même pour annuler
      un test de mutation : copie de sauvegarde. (Une version non commitée de `discussion.service.ts` avait été remplacée
      par celle de `HEAD` en annulant une mutation ; restaurée depuis une copie faite juste avant, rien n'a été perdu.)

      **Décisions qui s'appliquent à la suite.** Un nouveau service de cette sphère est un module de fonctions par cas
      d'usage (lire le fil, joindre un fichier, valider, annuler) ; **toute écriture de validation d'un `ChefEtapeStatut`
      passe par `chef-etape-statut.service.ts`** ; une pièce jointe se stocke par `avecPieceJointe`, jamais par un cycle
      de vie écrit à la main ; un refus partagé entre services est une constante de `lib/justification.ts`. Le §1 du guide
      (fichiers de référence) et les noms (`referentName`, `validateRealisation` côté action) restent à la sous-zone 7e.
      Les journaux `docs/nettoyage-code.md` et `docs/retours-utilisateurs.md` gardent les anciens noms (phases terminées).
- [x] **7c** — Barre latérale et enveloppe — code fait le 08/12/2026 ; **passe manuelle faite le 08/12/2026, validée par
      le mainteneur, aucune régression** (cases : `fonctionnalites.md` §6 « Zone 7c », écrites **avant** le code,
      d'après l'écran d'avant la zone ; un énoncé corrigé et un ajout à « Ce qui change » après la passe). Cas non
      vérifiés : §4 « Zone 7c ».

      ✅ Fait — **Quoi.** Plus aucun rôle n'est lu dans le navigateur pour choisir les espaces proposés (§3.4) ; la barre
      latérale perd le code d'imbrication que personne n'alimentait, son `forwardRef`, son `delete item.href` et son effet ;
      une page n'a plus qu'une balise `<main>` ; 404, non-membre et erreur passent par un seul composant ; les trois
      boutons « Nouveau » ont un seul style ; les trois listes d'admin ont un état vide ; le tableau de bord du référent a
      son `<h1>` quand il n'affiche qu'un message. Le comportement visible ne change pas, sauf ces quatre derniers points
      (liste « Ce qui change à l'écran » de `fonctionnalites.md`).

      **Où / comment.**
      - **`lib/vue.ts` ne lit plus de rôle.** Il ne garde que ce que le navigateur lit (`Vue`, `VUES`,
        `COOKIE_DERNIERE_VUE`, `LIBELLES_VUES`, `vueDepuisChemin`, `lireVue`) plus cinq fonctions pures nouvelles, avec
        leurs tests : `libelleContexte` (le texte sous le nom), `estEspaceCourant`, `sansEspaceCourant` et
        `sansEtapeCourante` (les deux filtres que `ContextSwitcher` écrivait dans son JSX), `cleDeLEntreeActive` (ce que
        `AppClientLayout` calculait dans un `useMemo` récursif). `lib/navigation-par-role.ts` (nouveau) reçoit ce qui lit
        le rôle : `sidebarItemsPourVue`, `sidebarsParVue` (déplacés, leurs tests avec eux, règle (a) du plan),
        `espacesAccessibles(role)` et `etapesSuiviesVisibles(user)`. `(app)/layout.tsx` les appelle et passe à
        `AppClientLayout` un `compte` (nom et image), la liste des espaces et celle des étapes : **le navigateur ne reçoit
        plus ni l'e-mail, ni le rôle, ni le profil de la plateforme pour la barre latérale**.
      - **`ContextSwitcher`** (370 → 176 lignes) : plus d'import de `lib/roles`. Le décor sort de lui :
        `IconesContexte.tsx` (les deux SVG) et `sections-du-menu.tsx` (espaces, étapes, compte ; des fonctions et non des
        composants, parce que le menu HeroUI lit des `DropdownItem` directs ; + test sur les clés des sections). L'espace Chef n'est masqué que sur `/`,
        comme avant : `estEspaceCourant("chef", "/progression")` vaut `false`, un test l'écrit.
      - **`sidebar.tsx`** (331 → 116 lignes). Aucune entrée de `navigation.ts` n'a jamais porté `items` ni `type: "nest"` :
        les branches Accordion, `ListboxSection`, `renderNestItem`, `renderNestListItem`, `delete item.href`, `forwardRef`
        (aucun appelant ne passe de `ref`) et les props jamais données (`classNames`, `itemClasses`, `sectionClasses`,
        `hideEndContent`, `iconClassName`, `...props`) sont supprimés, pas réécrits. `SidebarItem` n'a plus que `key`,
        `title`, `icon`, `href` et `compteur`. **L'effet qui recopiait `defaultSelectedKey` dans un état disparaît** : la
        sélection se recale **pendant le rendu** quand la clé suivie change (comme `derniereVue` d'`AppClientLayout`), ce qui
        garde le comportement d'avant au clic (la sélection ne change qu'à l'arrivée de la page, mesuré avant et après à la
        passe manuelle) sans `key` ni effet. Les handlers du `Listbox` sont les mêmes qu'avant. La prop
        `defaultSelectedKey` devient `cleActive` (ce n'est plus une valeur initiale mais la clé courante) ; les deux règles
        CSS de `sidebar.css` qui visaient la flèche des sous-menus sont retirées, celle de l'info-bulle ouverte reste.
      - **Une seule balise `<main>`.** Le layout racine n'en pose plus ; `AppClientLayout` garde celle de l'app.
        `components/ui/ecran-message.tsx` (`EcranMessage`, `gabarit` `page` ou `ecran`, + test) remplace les classes
        d'écran plein répétées trois fois : `ErreurPage` le prolonge (son `className` devient un `gabarit`), `not-found.tsx`
        et `non-membre/page.tsx` l'utilisent. En gabarit `ecran` il est lui-même le `<main>`. **`/unauthorized` est supprimée**
        (décision du mainteneur, 08/12/2026) : aucun code ne l'atteignait (`exigerRole` renvoie vers `/`), c'était une page
        morte (§3.4) ; sa case de `fonctionnalites.md` §0 part avec elle.
        **Verrou** : `app/balise-main.test.ts` lit les sources et échoue si une balise `<main>` apparaît ailleurs que dans
        `AppClientLayout` et `EcranMessage` (vérifié par mutation : un `<main>` remis dans le layout racine le fait
        échouer) ; `erreur-page.test.ts` couvre `ErreurPage`.
      - **Boutons « Nouveau ».** Le `Button` partagé gagne une couleur `accent` (tokens `nav-active` et `nav-hover`, les
        mêmes `#2f4a35` et `#4d634f` que le bouton écrit à la main, avec son test) ; `admin/formations`, `admin/etapes` et
        `admin/etapes/[id]` l'utilisent. **Choix visible** : le vert foncé déjà porté par deux des trois boutons l'emporte
        sur le jaune de « Nouvelle Étape » ; « Ajouter un objectif » perd ses bords peu arrondis et son survol écrit en
        JavaScript ; l'anneau de focus de « Nouvelle formation » passe du vert succès au vert foncé commun (constaté à la
        passe manuelle, accepté par le mainteneur le 08/12/2026). Les autres boutons à couleur en dur de ces pages (« Enregistrer l'écusson », « Gérer les assignations »)
        restent : zone 7d.
      - **États vides.** `EtatVide` (variante `cadre`, comme `admin/formations`) dans les cartes mobiles d'`admin/users` et
        d'`admin/etapes` et dans la grille d'`admin/assignations`. Aucun écran ne permet de les produire à la main : un test
        de rendu par page (liste vide, puis liste non vide sans le message ; vérifiés par mutation).
      - **`<h1>` du dashboard référent.** `messageDuDashboard` (`referent/dashboard/page.tsx`) rend le titre masqué sur
        téléphone et le message dans un cadre, pour « aucune étape choisie » et « vous ne suivez pas cette étape ». Trois
        tests de page (vérifiés par mutation).

      **Défauts repérés, non corrigés** (règle 1). (1) Sur `/progression`, `/formation` et `/profil`, « Mon Progrès (Chef) »
      reste proposé dans « Changer de vue » : l'entrée n'est masquée que sur `/` (comportement d'avant, gardé et nommé par
      un test ; `fonctionnalites.md` §0 dit « jamais l'espace où l'on se trouve déjà »). (2) `/unauthorized` n'était
      référencée nulle part (page jamais atteinte, §3.4) : **supprimée** sur décision du mainteneur, avec sa case. (3) Cliquer l'entrée déjà sélectionnée du menu fait vraisemblablement
      disparaître sa surbrillance (le `Listbox` HeroUI laisse la sélection se vider et le code ne l'interdit pas) : non vérifié
      sans navigateur connecté, comportement identique avant et après la zone.

      **Fonctions et fichiers restés en avertissement.** `EtapesClientPage` (173), `EtapeDetailClientPage` (189) et
      `UsersClientPage` (163) : pages d'admin de la sous-zone 7d, qui reçoit aussi leurs tableaux.

      **`npm run check`.** `tsc` OK ; ESLint **0 erreur et 34 avertissements** (38 au départ : les quatre de `ContextSwitcher`
      et de `sidebar.tsx` ont disparu, aucun nouveau) ; Knip **0** ; Vitest **1291 verts**, dont les 5 tests d'intégration
      (1246 au départ) ; `next build` OK.

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille, comportement de `ContextSwitcher` et de la sélection
      équivalent à `HEAD` (comparé fichier par fichier) ; deux MOYEN, traités.** (1) L'invariant « une seule balise `<main>` »
      n'était verrouillé par rien : `app/balise-main.test.ts`. (2) `sectionsDuMenu` n'avait pas de test et les deux filtres
      (espace courant, étape courante) étaient écrits dans le JSX : `sansEspaceCourant` et `sansEtapeCourante` dans
      `lib/vue.ts`, `sections-du-menu.test.ts`. MINEUR **corrigés** : `cleDeLEntreeActive` perd son repli `"dashboard"`
      (jamais atteint avec les vraies vues) et son test du repli « referent » tourne sur les vraies entrées de
      `referentSidebarItems` (une fixture à la main n'aurait pas cassé au renommage de la clé) ; `defaultSelectedKey` →
      `cleActive` et noms d'état alignés ; règles CSS mortes retirées ; `CompteursEncadrement` n'est plus exporté ;
      `ErreurPage` testé ; le test du bouton de `/admin/etapes` ne prétend plus verrouiller les trois pages ;
      `sectionsDuMenu.tsx` renommé en `sections-du-menu.tsx` (kebab-case, §5) ; quatre inexactitudes de
      `fonctionnalites.md` (cases « (après) » distinguées des cases « avant », « Ce qui change » complété par la forme,
      l'icône et le texte du bouton « Ajouter un objectif » et le cadre du message du dashboard référent, clic sur l'entrée
      déjà sélectionnée, §0 nuancé). **Laissés, avec leur raison.** Les `href` de `ESPACES` (`navigation-par-role.ts`)
      répètent ceux de `config/navigation.ts` : héritage de `HEAD` (le même texte vivait dans `ContextSwitcher`), des
      constantes `ROUTE_…` partagées sont à décider avec la passe du guide en 7e. `IconesContexte.tsx` garde deux icônes sous
      un nom qui ne les distingue pas (déplacées telles quelles). Le test « bouton de création » ne couvre que
      `/admin/etapes` : le style commun des trois boutons tient à `color="accent"` et à la case manuelle.
      **Décisions du mainteneur, 08/12/2026** : `/unauthorized` supprimée avec sa case de §0 ; le vert des boutons
      « Nouveau » est validé.
      **Passe manuelle faite le 08/12/2026 (trois instances Playwright MCP, `docs/tests-navigateur.md`) : aucune
      régression, validée par le mainteneur.** Comptes : A (chef) ; B, D et E (l'encadrant, rôles dans l'ordre
      `REFERENT`, `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL`, puis rôle d'origine remis ; ses assignations sont
      identiques au relevé de départ) ; F (admin, aux trois largeurs). Le code d'avant la zone (`bdf23e0`, second serveur
      de dev) a servi de comparaison pour le clic sur une entrée, le survol et le focus des boutons « Nouveau » et le
      titre du dashboard référent. **Trouvé et corrigé** : en colonne d'icônes, les entrées du menu n'avaient aucun nom
      accessible, ni avant ni après la zone (`6233c50` : titre en texte masqué dans `sidebar.tsx`, avec
      `sidebar.test.ts`). **Trouvé, non corrigé**, même rendu avant la zone (guide §1, « Écarts connus ») : trois autres
      contrôles icône sans nom (sélecteur d'espace, lien « Remonter un bug », croix du tiroir mobile). **Écrit
      autrement qu'à l'écran** : la case « Clic » (la sélection suit l'arrivée de la page, pas le clic, avant comme
      après) et la liste « Ce qui change » (anneau de focus de « Nouvelle formation »), corrigées dans
      `fonctionnalites.md`. Le titre du dashboard référent est bien masqué sous 768 px et visible à partir de 768 px.
      **Non vérifié** : §4, « Zone 7c ».
      **Règles de guide proposées pour la passe de regroupement (7e).** (a) §3.2 : une prop `default…` est une valeur
      initiale, une valeur resynchronisée à chaque changement s'appelle `cle…` ou `courant…`. (b) §4 : les adresses de
      destination d'un menu sont des constantes de `config/navigation.ts`, pas des chaînes retapées dans `lib/`.
      *Appliquée* : §5 « Pages », une seule balise `<main>`, verrouillée par un test.
- [x] **7d** — Grosses modales et tableaux — code fait le 09/12/2026 ; **passe manuelle faite le 10/12/2026, validée par
      le mainteneur : tout est conforme** (cases : `fonctionnalites.md` §6 « Zone 7d », écrites **avant** le code d'après
      l'écran d'avant, commit `f369e40` ; rejouées d'abord par Claude le 09/12/2026 avec les trois instances Playwright
      MCP, aucun écart). Défauts gardés, à corriger après la mise en ligne : `docs/ameliorations-ergonomie.md`. Cas non
      vérifiés : §4 « Zone 7d ».

      ✅ Fait — **Quoi.** Les douze fichiers de la sous-zone passent sous les seuils du guide : ESLint **0 erreur et 17
      avertissements** (34 au départ ; il ne reste que ce que les décisions de la zone justifient, voir plus bas) ; Knip **0** ;
      Vitest **1362 verts** dont les 5 tests d'intégration (1291 au départ) ; `next build` OK. Le comportement visible ne
      change pas, sauf les deux boutons à couleur écrite en dur que la 7c avait renvoyés ici (liste « Ce qui change » de
      `fonctionnalites.md`). Le filtre, le tri et la pagination des tableaux, la logique de la fenêtre de saisie du chef
      et celle du formulaire d'une étape sont des fonctions pures de `lib/`, avec leurs tests.

      **Où / comment.**
      - **Fonctions pures nouvelles (`lib/`, tests à côté).** `suivi-filtres.ts` : `filtrerEnAttente`, `filtrerARemettre`,
        `listerGroupes` (le calcul de la liste des groupes était écrit à l'identique dans `EnAttente` et `ARemettre`),
        `TOUS`. `tableau.ts` : `filtrerParTexte`, `trierParColonne` (celles d'`AdminDataTable`, ordre des opérations
        gardé : filtre, découpe, tri). `pagination.ts` : `extrairePage` (page demandée, ramenée à la dernière si la liste
        a rétréci, une page vide minimum), partagée par `EnAttente` et `JournalTable`. `analytics.ts` : `filtrerJournal`,
        `trierJournal`. `saisie-justification.ts` : `etatSaisieJustification`, ce que la fenêtre d'un objectif montre
        (destinataire, texte obligatoire, « Annuler la validation », fil de discussion), calculé à six endroits du JSX
        et d'une fonction de 300 lignes avant.
      - **`JustificationModal`** (354 → 189 lignes, la fonction de 306 lignes passe sous 150) : l'état et les gestionnaires restent dans la
        coque (leur durée de vie dépend de la `key` de la fenêtre) ; `SaisieJustification` (en-tête, consigne, champ,
        zone de fichier, erreur) et `PiedJustification` (boutons) sont de simples affichages ; `envoyerSoumission` choisit
        l'action. Les deux `router.refresh()` restent (décision 6).
      - **`EtapeModal`** (367 → 157) : `etape-formulaire.ts` (schéma Zod, types, valeurs initiales, `ongletEnErreur`,
        `infosEnErreur`, + test), `OngletInfosEtape`, `OngletObjectifsEtape` ; `useFieldArray` reste dans la fenêtre
        (le titre de l'onglet compte les objectifs).
      - **`AccueilModal`** (353 → 166) : `ChoixEtapes` (tuiles), `ChoixGroupe`, `PiedAccueil`. Le `useMemo` des étapes
        déjà déclarées disparaît (calcul d'une ligne).
      - **`EnAttente`** (311 → 121) : `SyntheseParEtape` (tableau « Par étape » et ses compteurs), `TableauEnAttente`
        (le détail), `SelectGroupe` (le sélecteur « Tous les groupes », aussi utilisé par `ARemettre`).
      - **`ARemettre`** (232 → 195), **`JournalTable`** (250 → 232 : `CelluleJournal`, `ObjetJournal`), **`AdminDataTable`**
        (212 → 169 : plus de `useMemo` ni de `useCallback`, plus de `hasSearch`, jamais faux ; la prop `initialRowsPerPage`
        devient `rowsPerPage`, un seul appelant). `CLASSES_PAGINATION` (`components/ui/table-classes.ts`) remplace les
        cinq classes de la pagination écrites à l'identique dans `AdminDataTable` et `JournalTable`.
      - **`GrilleEcussons`** (282 → 197) : `EcussonEtape` (écusson et pastilles d'état) sort dans son fichier.
      - **`RevisionClient`** (212 → 146) : `CarteObjectifRevise` (une carte d'objectif, + test) et `BarreValidationEtape`
        (la barre du bas : elle affiche le refus que le serveur a calculé, + test).
      - **Pages d'admin.** `etapes` : `CarteEtape` ; `etapes/[id]` : `PanneauEcusson` (qui porte l'état de l'écusson) ;
        `users` : `CarteUtilisateur`, `FiltreGroupes`, et les deux `useMemo` retirés. « Enregistrer l'écusson » et « Gérer
        les assignations » passent au `Button color="accent"` (plus de couleur ni de survol écrits en JavaScript).

      **Défauts repérés, non corrigés** (règle 1 : gardés tels quels, chacun a sa case « défaut repéré » dans
      `fonctionnalites.md`). (1) `AdminDataTable` **ne trie que la page affichée** (la page est découpée avant le tri :
      sur `/admin/etapes`, trier « NOM » reclasse les 10 mêmes lignes) ; sa recherche **lit aussi les champs que l'écran
      n'affiche pas** (un identifiant interne ramène des lignes) ; « Total N items » **ne suit pas la recherche** ; trier
      « UTILISATEUR » ou « OBJECTIFS » **ne trie rien** (aucun champ de la ligne ne porte ce nom). (2) `AccueilModal` :
      « Annuler » **ne remet pas la sélection à zéro** (la fenêtre revient au pas 1/2, les tuiles cochées restent). (3) La
      pagination d'`EnAttente` garde l'aspect par défaut de HeroUI, celle d'`AdminDataTable` et du journal a les classes
      vertes : deux aspects pour la même chose, décision visible, à prendre. (4) Charger `?onglet=a-remettre` avec un compte
      qui gère les remises écrit une erreur d'hydratation (clé aléatoire de la colonne des cases de HeroUI) : constaté
      **aussi sur `HEAD`** (version d'`ARemettre` d'avant remise en place le temps d'un essai). (5) `GrilleEcussons`,
      `useLignesSelonHauteur` appelle `setLignes` depuis l'effet (par `sync()`) : ESLint ne le voit pas, `useSyncExternalStore`
      est l'idiome ; non touché, un composant de plus à tester à l'écran. (6) `RevisionClient` écrit son `<h1>` à la main
      (`CLASSES_TITRE_PAGE`) au lieu de `PageEntete`, et ses titres de section en `<h5>` : la page est un écran de hauteur
      fixe avec sa barre du bas, pas une page d'`PageEnveloppe`. (7) `#FAF6EB` écrit en dur dans `PanneauEcusson` et dans
      la grille des assignations (le jeton le plus proche, `dashboard-panel`, vaut `#faf6ea` : un point de bleu de moins).
      (8) Les boutons verts d'`AccueilModal` (`PiedAccueil`, bouton partagé : `color="accent"` changerait la couleur de
      l'anneau de focus au clavier) et de `PiedJustification` (bouton de HeroUI : passer au bouton partagé en change aussi
      la forme) gardent leurs classes écrites à la main ; le même ensemble de classes est écrit à dix endroits, dans six
      fichiers. **(5) à (8) reportées à la sous-zone 7e** (décidé par le mainteneur le 11/12/2026) : corriger si c'est
      simple, sinon les inscrire aux « Écarts connus » du guide §1. **Inscrits le 11/12/2026** : le `<h1>` de
      `RevisionClient` et les six boutons de HeroUI, avec la 7e comme porteuse ; le passage de `#FAF6EB` à `dashboard-panel`
      est validé d'avance.

      **Passe rejouée par Claude (09/12/2026, instances `playwright-admin`, `playwright-chef`, `playwright-encadrant`,
      `docs/tests-navigateur.md`).** Méthode : avant de toucher au code, le HTML de `main` et des fenêtres ouvertes de
      chaque écran a été relevé (normalisé : sans identifiants générés, commentaires d'hydratation, ordre des attributs,
      styles d'animation) ; après le refacto, les mêmes états ont été rouverts et comparés. **Identiques** : `/admin/users`
      (liste, filtre « COLMAR »), les fenêtres « Créer une Étape » (deux onglets, formulaire invalide), la fiche d'une
      étape **hors** le bouton « Enregistrer l'écusson », `/admin/assignations` hors les 12 boutons, « En attente »
      (étape « Formateur », page 2), le tableau cliquable du dashboard référent, les trois dossiers (`RevisionClient`),
      le tableau de bord du chef à 900, 800 et 700 px de haut, les fenêtres d'un objectif (compétence, réalisation,
      fil), la fenêtre d'accueil (pas 1 et 2). **Constatés à l'écran, comme avant** : le tri qui ne porte que sur la page,
      la recherche par identifiant interne, « Total 26 items » qui ne bouge pas, la page vide (« Aucune donnée trouvée »,
      pagination « 1 »), « Annuler » de l'accueil qui garde « Santé » cochée, la remise à la page 1 du carrousel quand la
      fenêtre change de hauteur, la saisie lente qui garde le focus, « Enregistrement… » (désactivé, icône qui tourne)
      puis retour du bouton. **Écart** : aucun, hors les deux boutons annoncés (238 × 36 px, coins de 12 px, 13 px gras →
      238 × 40 px, pilule, 14 px). **Non rejouable ou non rejoué** : « Valider l'étape » (aucun dossier complet à valider
      dans la base de développement) ; la première connexion (aucun compte neuf) ; l'envoi d'une justification, « Marquer
      comme remis » et « Enregistrer » de l'accueil (écrivent en base, par courriel ou sur la plateforme réelle) ; les cases
      **B** et **E** (REFERENT, COORDINATEUR_NATIONAL) : le rôle de l'encadrant n'a pas été changé, `peutGerer` est couvert
      par **D** (Commission : sans cases) et **F** (administrateur : avec) ; le jugement visuel des deux boutons. Le compte
      de l'instance `playwright-admin` est celui du mainteneur (écart connu, `tests-navigateur.md` §6).

      **Passe manuelle faite le 10/12/2026, validée par le mainteneur : tout est conforme.** Le mainteneur a fait ce que la
      passe rejouée ne pouvait pas faire sans écrire en base ou sur la plateforme : il a **soumis une justification**,
      **marqué un écusson comme remis** et **enregistré la fenêtre d'accueil** ; tout est conforme. **Les deux boutons au
      nouveau style** (« Enregistrer l'écusson » et « Gérer les assignations », 40 px, pilule, 14 px, anneau de focus) **sont
      acceptés**. **Décidé** : les sept défauts gardés (les quatre du tableau d'admin, « Annuler » de l'accueil, la pagination
      d'« En attente », l'erreur d'hydratation de « À remettre ») sont à corriger juste après la mise en ligne, chacun avec
      son écran et sa case dans `docs/ameliorations-ergonomie.md`, « Défauts à corriger juste après la mise en ligne ».
      **Non vérifié** : §4, « Zone 7d » (« Valider l'étape », première connexion).

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille, aucun écart de comportement avec `HEAD` (chaque
      bloc déplacé comparé) ; quatre MOYEN, traités.** (1) `ObjectifModal` écrivait une seconde fois l'objectif neuf :
      il importe `OBJECTIF_VIDE`. (2) Le bouton « Soumettre » (actif ou non, libellé) n'avait aucun test : `peutSoumettre`
      et `libelleSoumission` rejoignent `lib/saisie-justification.ts`. (3) Le test de `CarteObjectifRevise` n'essayait
      qu'un espace : il essaie aussi la Commission. (4) Le test du schéma d'une étape ne vérifiait pas le motif : il
      compare le chemin et le message. MINEUR **corrigés** : casts `as UserRole` inutiles, `PanneauEcusson` ne reçoit que
      `id`, `couleur` et `image_src` (`isPending`, `handleEnregistrer`), `isPending` pour `PiedJustification`,
      `afficheLeFil` → `aUnFil`, « Ce qui change » complété (graisse, effet d'appui, opacité désactivée). **Laissés, avec
      leur raison.** `CLASSES_TABLEAU_ADMIN` reste dans `AdminDataTable` (deux jeux de marges différents, les fusionner
      dépend de `tailwind-merge`, donc d'un changement de rendu possible) ; le type `{ success, error? }` est écrit à
      cinq endroits, un type partagé est du ressort de la 7e ; les libellés de statut de « En attente » sont dans trois
      tableaux déjà à `HEAD` ; `lib/analytics.ts` fait 244 lignes (un `lib/journal.ts` si une fonction s'y ajoute) ;
      fixtures castées dans deux tests ; la règle « annulable » de `etatSaisieJustification` recopie celle du service
      (déjà ainsi à `HEAD`, le serveur a le dernier mot, §3.4 en 7e).
      **Règles de guide proposées pour la passe de regroupement (7e).** (a) §4 ou §5 : une logique pure propre à un seul
      écran vit à côté de lui en `kebab-case` (modèle : `etape-formulaire.ts`), dans `lib/` si deux écrans la lisent.
      (b) §5 « Tests » : un test de composant qui affiche une valeur reçue en prop (`espace`, `refusValidation`) en essaie
      au moins deux, sinon une valeur écrite en dur le fait passer. (c) §5 : le filtre, le tri et la pagination d'une
      liste sont des fonctions pures de `lib/` (`extrairePage`, `filtrerEnAttente`, `filtrerParTexte`…), pas un `useMemo`
      dans le composant.

      **Fonctions et fichiers restés en avertissement** (17, tous hors de la sous-zone) : les 10 Server Actions de 31 à 38
      lignes (politique (B), 7b) ; `chemiseModel.tsx` et `contentChemise.tsx` (branche `feature/chemise-3d`, décision 8) ;
      les deux `incompatible-library` (`ObjectifModal`, `FormationModal`, React Compiler) ; `construireCsp` et `layout` de
      `email-templates.ts` (un tableau de directives, un gabarit HTML).

- [x] **7e** — Renommages et clôture — code fait le 11/12/2026 ; passe de regroupement du guide appliquée le
      13/12/2026 ; **passe manuelle faite le 13/12/2026, validée par le mainteneur : tout est conforme** (cases :
      `fonctionnalites.md` §6 « Zone 7e », écrites **avant** le code d'après l'écran d'avant, commit `a5c9a17` ; rejouées
      d'abord par Claude le 11/12/2026 avec les trois instances Playwright MCP, aucun écart). Conformes (mainteneur) : le
      carrousel, l'anneau de focus de l'accueil, la pastille « Autres encadrants » sur ordinateur et sur téléphone, les
      fonds. Écarts gardés, propriétaire « à décider », après la mise en ligne : guide §1. Cas non vérifié : la carte d'un
      Jalon (deux boutons), qu'aucun compte de la base de développement ne permet d'afficher.
      - [x] Règle de guide (a), reportée de 7b : §5 « Tests », un module issu d'un éclatement emporte tous ses tests
            dans son propre `.test.ts` ; seul un scénario d'ADR qui traverse plusieurs modules reste dans le fichier du
            point d'entrée, et son `describe` le dit. **Écrite** (guide §5, « Tests »).
      - [x] Règle de guide (b), reportée de 7b : §3.2 ou §3.5, un message de refus partagé par plusieurs services est
            une constante exportée de `lib/`, et le test de refus la compare. **Écrite** (guide §3.2, « Pas de valeur
            magique »).
      - [x] Règle de guide (c), reportée de 7b, **verrouillage décidé par le mainteneur le 07/12/2026** : §4, toute
            écriture de validation d'un `ChefEtapeStatut` passe par `chef-etape-statut.service.ts`. **Pourquoi** : c'est
            là que vit `enregistrerSiPasDejaValidee` (`updateMany` sur les lignes pas encore `VALIDE`, puis `create`, la
            P2002 étant lue comme « déjà validée »), la correction du bug 1 de la zone 4 : deux encadrants ou un
            double-clic validaient deux fois, le valideur était écrasé et le chef recevait deux « Félicitations »
            (ADR-0001, lignes 36 et 37). Toute écriture de validation qui contourne ce chemin rouvre ce bug ; la règle
            ESLint empêche qu'elle s'écrive ailleurs.
            Écrire la règle `no-restricted-syntax` (modèle : celle de `prisma.notification`), son test, la ligne du
            tableau du §6 et l'exception déclarée, dans la même modification. **Elle vise les écritures de validation**
            (`statut`, `origine`, `valideeAt`, `valideeParId`), pas tout le modèle : `suivi.service.ts` écrit
            `chefEtapeStatut.updateMany` pour `remiseId` seul (remise des écussons, `retirerDeRemise` et
            `rattacherEcussons`) et doit rester libre. Exemptions : `chef-etape-statut.service.ts` et les `.test.ts`.
            **Écrite** (guide §4, §6 et « Exceptions déclarées » ; `eslint.config.mjs` ; `lib/regles-eslint.test.ts`, 26 cas).
      - [x] **Reste de la 7d, remarque (5) : `setLignes` appelé dans le corps d'un effet** (`GrilleEcussons.tsx`,
            `useLignesSelonHauteur` : `sync()` s'exécute juste après l'abonnement aux `matchMedia`). Décidé par le
            mainteneur le 11/12/2026 : **corriger si c'est simple, sinon l'inscrire aux « Écarts connus » du guide §1.**
            ESLint ne le voit pas (l'appel passe par une fonction), mais c'est le motif que le guide §5 interdit (« `setState`
            seulement dans un callback asynchrone ») et que le plan (§3) fait corriger avant le React Compiler. **Probablement
            simple** : `React.useSyncExternalStore` (abonnement aux requêtes, instantané = le nombre de lignes, instantané
            serveur = `LIGNES_MAX`, la valeur initiale d'aujourd'hui) ; aucun usage dans le dépôt, ce serait le premier.
            L'effet du `scrollTo` à gauche reste : il parle au DOM. **Coût réel : revoir le carrousel à l'écran**
            (`fonctionnalites.md` §6 « Zone 7d », « Carrousel d'écussons » : 12, 9 et 6 écussons par page à 900, 800 et 700 px
            de haut, retour à la première page quand la hauteur change). Les `sync()` de `chemiseModel.tsx` et de
            `contentChemise.tsx` (branche `feature/chemise-3d`, décision 8) n'ont pas été regardés.
      - [x] **Reste de la 7d, remarque (6) : `RevisionClient`, `<h1>` écrit à la main et titres de section en `<h5>`**
            (`RevisionClient.tsx`). Même décision. **Simple** : `<h5>` → `<h2>` avec les mêmes classes sur « Compétences (N) »
            et « Réalisations (N) » (la page saute de `<h1>` à `<h5>`) ; la taille et la graisse viennent des classes, à
            constater sur les trois dossiers. **Pas simple** : remplacer le `<h1>` par `PageEntete`. La pastille « Dossier
            complet » est posée **à côté** du titre alors que `PageEntete` ne prend qu'un `titre` en texte, et la page est un
            écran de hauteur fixe avec sa barre du bas, pas une `PageEnveloppe`. Lui donner une place pour une pastille
            serait une abstraction à un seul usage (guide §2) : **écart connu, inscrit au guide §1 le 11/12/2026, que la 7e
            porte** ; il se corrige si un second usage apparaît (et sa ligne quitte alors le tableau), sinon il reste.
      - [x] **Reste de la 7d, remarque (7) : `#FAF6EB` écrit en dur** (`admin/etapes/_components/PanneauEcusson.tsx` : le
            fond ; `admin/assignations/ClientPage.tsx` : le fond de la carte et deux `ring-[#FAF6EB]` d'avatar). Même
            décision. **Simple** : le thème a `dashboard-panel` (`tailwind.config.mjs`, `#faf6ea`), qui ne diffère que d'**un
            point sur le bleu** (`EA` au lieu de `EB`) : `bg-dashboard-panel` et `ring-dashboard-panel`. C'est pourtant **un
            changement de rendu** (invisible à l'œil, mais réel), **validé d'avance par le mainteneur le 11/12/2026** : le
            faire sans redemander, et l'écrire dans « Ce qui change » pour que la passe manuelle ne le prenne pas pour une
            régression (règle 1). Les deux `#FAF6EB` de `lib/email-templates.ts` restent : un courriel ne lit pas le thème.
      - [x] **Reste de la 7d, remarque (8) : boutons verts écrits à la main.** Même décision. Relevé du 11/12/2026 : le
            vert (`bg-nav-active text-white` et le survol `nav-hover`) est écrit **à dix endroits, dans six fichiers**, alors
            que le guide §5 fait d'un ensemble de classes répété trois fois un composant, ici `color="accent"` du bouton
            partagé. **Deux familles.** (1) *Bouton partagé* (`@/components/ui`) : `PiedAccueil.tsx` (« Suivant »,
            « Enregistrer ») et `JalonBadge.tsx` (deux boutons) : **simple**, `color="accent"` ; seul changement visible,
            l'anneau de focus au clavier, aujourd'hui `ring-foreground` (bouton sans couleur), devient `ring-nav-active`, comme
            « Nouvelle formation » en 7c (accepté par le mainteneur). (2) *Bouton de HeroUI* (`data-[hover=true]:bg-nav-hover`) :
            `PiedJustification.tsx`, `ValidateRealisation.tsx` (deux), `MessageComposer.tsx` et `ValidationFinaleButton.tsx`
            (deux) : **pas simple**, passer au bouton partagé change la forme (pilule, 40 px, 14 px), l'effet d'appui et les
            props (`onPress`, `isDisabled`, `startContent` deviennent `onClick`, `disabled`, `startIcon`). Six boutons dont
            l'écran change : **écart connu, inscrit au guide §1 le 11/12/2026, que la 7e porte** ; à corriger avec l'accord
            du mainteneur, comme les deux boutons de la 7d (sa ligne quitte alors le tableau), sinon il reste.
      ✅ Fait — **Quoi.** Les trois règles de guide reportées de la 7b sont écrites, dont la règle
      ESLint qui verrouille l'écriture d'une validation ; les remarques (5) à (8) de la 7d sont traitées (les deux
      écarts du guide §1 qu'elles portaient restent, voir plus bas) ; six symboles ont leur nom définitif ; le compteur
      d'admin dit ce qu'il compte ; l'évaluation des outils de test d'écran et la proposition de CI sont écrites ; la
      passe de regroupement du guide est appliquée (13/12/2026, voir « Règles de guide »).

      **Où / comment.**
      - **Règle (c).** `eslint.config.mjs` : `no-restricted-syntax` refuse, hors de `chef-etape-statut.service.ts`,
        l'écriture de `statut`, `origine`, `valideeAt`, `valideeParId` ou `valideePar` dans `data`, `create` ou `update`
        d'un `chefEtapeStatut` (clé nue, entre guillemets ou calculée), et tout ce qui cacherait une validation : un
        argument, un `data`, un `create` ou un `update` qui n'est pas un objet littéral, un `...`, un élément de tableau
        qui n'est pas un objet littéral. Trois blocs de config, parce que `no-restricted-syntax` ne se fusionne pas d'un
        bloc à l'autre (aucune règle perdue : `chef-etape-statut` garde la règle `prisma.notification`, `prevenir` et
        `notification` gardent celle de la validation). `lib/regles-eslint.test.ts` (26 cas, ESLint lu contre la vraie
        config) ; **vérifié par mutation** : sans leur sélecteur, les 4 cas du `...` et du tableau, puis les 5 de la clé
        entre guillemets, de la clé calculée, de `valideePar`, de l'argument variable et du `...` dans l'argument
        échouent. **Limites écrites au guide §6** : alias, client déstructuré, accès par crochets, écriture imbriquée
        depuis un autre modèle, `delete`, `deleteMany`, SQL brut. Le module a deux chemins d'écriture
        (`enregistrerSiPasDejaValidee`, `ecrirePlanDeclaration`) : le message d'ESLint et le guide disent les deux.
      - **Remarque (5).** `GrilleEcussons` : `useLignesSelonHauteur` passe à `React.useSyncExternalStore` (`subscribe` et
        `getSnapshot` au niveau du module, instantané = un nombre, instantané serveur = `LIGNES_MAX`) ; plus de
        `setState` dans un effet. Le choix du nombre de lignes devient `lignesSelonHauteur` (`lib/carrousel-ecussons.ts`,
        pure, + test). L'effet du `scrollTo` à gauche reste (il parle au DOM). Les `sync()` de `chemiseModel.tsx` et de
        `contentChemise.tsx` n'ont pas été regardés (branche `feature/chemise-3d`).
      - **Remarque (6).** `RevisionClient` : les titres « Compétences (N) » et « Réalisations (N) » passent de `<h5>` à
        `<h2>`, mêmes classes. Le `<h1>` écrit à la main **reste** (écart connu, guide §1) : aucun second écran n'a besoin
        d'une pastille à côté du titre.
      - **Remarque (7).** `#FAF6EB` devient `dashboard-panel` (`PanneauEcusson`, cartes et anneaux d'avatar de
        `/admin/assignations`), `rgb(250, 246, 235)` → `rgb(250, 246, 234)`. Les deux `#FAF6EB` de `email-templates.ts`
        restent.
      - **Remarque (8).** `PiedAccueil` et `CarteJalon` (quatre boutons) passent à `Button color="accent"` ; seul
        l'anneau de focus au clavier change (`rgb(15, 21, 17)` → `rgb(47, 74, 53)`). **Les six boutons de HeroUI restent**
        (guide §1) : les passer au bouton partagé change forme, effet d'appui et props, six écrans à faire valider.
      - **Libellé.** « Admins » devient **« Autres encadrants »** (`stats.admins` → `stats.autresEncadrants`) : il compte
        `ROLES_ADMIN` (administrateur, Commission, Coordination), pas les administrateurs seuls ; un test verrouille la
        requête et un autre le texte de la pastille. **Choisi par le mainteneur le 13/12/2026, après un essai écarté** :
        « Commission, Coordination et admins » (plus explicite) passait sur trois lignes à 375 px et le texte débordait
        sur la pastille voisine, le `Badge` ayant une hauteur fixe ; une exception de hauteur sur cette seule pastille
        l'aurait corrigé, le mainteneur a préféré garder « Autres encadrants » et la hauteur fixe. **Mesuré à l'écran le
        13/12/2026** : une ligne, 20 px de haut, 116 à 132 px de large, dans sa carte, à 375, 600, 768 et 1280 px.
      - **Renommages**, un commit chacun, vérifiés par `tsc`. `JalonBadge` → `CarteJalon` ; `BADGE_HALF_WIDTH` →
        `DEMI_LARGEUR_PASTILLE` ; `referentName` → `valideurName` (et, pour le journal, `referentId` → `valideurId`,
        `referentRole` → `valideurRole` : le filtre `referentId` de l'adresse, public, ne change pas) ;
        `validateRealisation` → `validerRealisation` et son composant `ValidateRealisation` → `ValiderRealisation` ;
        `etapesReferent` → `etapesSuivies` et le type du menu `EtapeReferent` → `EtapeSuivieAffichee` (`EtapeSuivie` existe
        déjà dans `lib/suivi.ts` ; **le modèle Prisma `EtapeReferent`, l'assignation, ne change pas**) ; `getUser` →
        `ouvrirSession` (le préfixe `get…` est réservé à ce qui ne change rien). Les documents vivants suivent
        (`CLAUDE.md`, guide, ADR, `tests-navigateur.md`) ; **les journaux gardent les anciens noms**.
      - **`ResultatAction`** (`types/index.ts`) : le type `{ success, error? }`, écrit à sept endroits (reporté par la
        relecture de la 7d), est défini une fois.
      - **Documents.** `docs/outils-de-test-ecran.md` (aucun outil, raisonnement et ce qui ferait changer d'avis) et
        `docs/proposition-ci.md` (YAML **non exécuté**, version de MySQL de production à demander).

      **Rejeu par Claude (11/12/2026, trois instances Playwright MCP, `docs/tests-navigateur.md`).** Cases écrites
      **avant** le code (`a5c9a17`), relevé « avant » mesuré sur le même compte. **Conformes** : carrousel du chef à 900
      px (12 écussons, une page), 800 px (9 et 3, précédente désactivée, point de gauche actif ; page 2 : `scrollLeft`
      235, flèches et points inversés) et 700 px (6 et 6), retour à la première page au redimensionnement de 800 à 700 px
      depuis la page 2, rechargement direct à 800 px (9 et 3, aucune erreur de console), bande sans flèches sous 768 px ;
      « Suivant » (86 × 40 px, 14 px, graisse 500, pilule, `rgb(47, 74, 53)`) et « Enregistrer » (136 × 40 px) de la
      fenêtre d'accueil : seul l'anneau de focus change, comme annoncé ; trois dossiers (`<h2>` 14 px, graisse 500, 12 px de
      marge, 20 px de haut, `rgb(15, 21, 17)`, identiques aux `<h5>`) ; panneau d'écusson, 12 cartes et anneaux
      d'avatar à `rgb(250, 246, 234)` ; « 5 Autres encadrants » (même nombre ; libellé changé depuis, voir « Libellé ») ; `/referent/suivi` de l'admin identique ;
      menu « Étapes suivies » de l'encadrant (Branche Petits Flambeaux, Animation, Communication) égal à ses
      assignations ; fenêtre d'un fil de discussion avec « Valider la réalisation » (non cliqué) ; pages du chef
      (`/`, `/progression`, `/formation`, `/profil`) et `/commission/suivi` s'ouvrent sans erreur. **Écarts** : aucun,
      hors ceux annoncés. **Non rejouable ou non rejoué** : les deux boutons de la carte d'un Jalon (aucun chef n'a de
      Jalon à franchir ni de livret « Servir » à lire dans la base de développement ; mêmes classes que les deux boutons
      de la fenêtre d'accueil, leur rendu s'en déduit) ; le survol des boutons ; « Enregistrer » de l'accueil (écrit sur
      la plateforme, jamais cliqué) ; les rôles `REFERENT` et `COORDINATEUR_NATIONAL` de l'encadrant (le rôle n'a pas été
      changé : aucune case de la 7e n'en dépend, le compte est resté `COMMISSION_FORMATION`, ses assignations intactes) ;
      l'ordre d'affichage d'un navigateur qui hydrate (le rendu serveur donne 12 écussons avant que le client ne lise la
      hauteur : comme avant). Captures `avant-7e-*` et `apres-7e-*` dans `.playwright-mcp/<instance>/`. Le jugement
      visuel reste celui du mainteneur.

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille, aucun comportement visible modifié ; quatre MOYEN,
      traités.** (1) et (2) La règle de validation se contournait par la forme que le service écrit lui-même
      (`{ ...validation, chefId, etapeId }`), par un tableau de variables, par une clé entre guillemets ou calculée, par
      `valideePar`, par un argument variable : fermé, avec un test de refus par forme (voir « Règle (c) »), les limites
      restantes écrites au guide. (3) « Le seul chemin d'écriture » était faux (`ecrirePlanDeclaration` est un second
      chemin, appelé par la synchronisation de la plateforme) : le guide et le message d'ESLint disent les deux. (4)
      Renommage incomplet : `referentId` et `referentRole` du journal suivent `valideurName` ; la clé de menu
      `referent-<id>` devient `etape-suivie-<id>`. MINEUR **corrigés** : un extrait illisible fait échouer le test de la
      règle au lieu de passer sans rien prouver ; le test des services de prévention et de notification compare le motif
      et essaie une écriture opaque ; chargement de la config ESLint chauffé dans un `beforeAll` à délai explicite ; le
      titre d'un test du carrousel dit ce qu'il vérifie ; `outils-de-test-ecran.md` sans chiffre périmé ni passe écrite
      au passé ; `proposition-ci.md` dit que `prebuild` ne tourne pas dans le job ; les cases (5) à (8) restent non
      cochées jusqu'à la passe manuelle. **Laissés, avec leur raison.** `agregerParReferent` et `referentsActifs` gardent
      leur nom : ce sont des statistiques « par référent » du tableau d'analyse, que la Commission et la Coordination
      alimentent aussi, à décider avec le libellé de l'écran.

      **`npm run check`.** `tsc` OK ; ESLint **0 erreur et 17 avertissements** (17 au départ, aucun nouveau, les mêmes :
      `max-lines-per-function` 13, `max-lines` 2, `incompatible-library` 2) ; Knip **0** ; Vitest **1395 verts**, dont les
      5 tests d'intégration (1362 au départ) ; `next build` OK.

      **Règles de guide.** *Écrites* (décidées le 02 et le 07/12/2026) : (a) §5 « Tests », (b) §3.2 « Pas de valeur
      magique », (c) §4, §6 et « Exceptions déclarées ».

      **Passe de regroupement du guide, appliquée le 13/12/2026** (décisions du mainteneur, liste montrée avant). Les
      numéros de § ne changent pas (ESLint et `relecteur-qualite` les citent). *Fusions* : §1 deux puces sur la doc, §2
      « on écrit une fois » dans « une règle = un seul endroit » et « le moins de code » dans « simple avant malin », §3.1
      (tableau de six types en liste, « le pourquoi » dans la règle), §3.2 (intention et portée, mots vides et
      `isPending`), Server Component par défaut (§3.4 → §5), mécanisme `useTransition` (§5 → §3.5), « toutes les pages se
      ressemblent » (§4 → §5 « Pages »), checklist du §3.8 de 23 à 16 cases (un mot-clé gardé par case d'origine).
      *Suppressions* : seuils du §3.4 (ils vivent au §6), répétitions de §4 et §5 (`revalidatePath`, « fait échouer le
      build », ordre d'une Server Action), récits (« constaté en zone 5 », « exemple retiré »). *Déplacement* : le tableau
      des exceptions déclarées passe dans `docs/exceptions-outillage.md` (le guide §6 garde la règle et le renvoi) ; le
      tableau « Écarts connus » **reste** dans le guide (décision du mainteneur : il doit être lu à chaque session).
      *Huit règles proposées*, fondues dans des règles existantes, une ligne chacune, aucune section nouvelle :
      `default…` / `cle…` et verbe d'action en face de `get…` (§3.2) ; filtre, tri et pagination en fonctions pures
      (§3.3) ; logique pure d'un écran à côté de lui (ligne « Calcul pur » du §4) ; adresses de menu en constantes de
      `config/navigation.ts` (ligne « Constante de navigation » du §4) ; `useSyncExternalStore` pour `matchMedia` (§5
      « Effets ») ; un test de composant essaie au moins deux valeurs de prop (§5 « Tests ») ; une règle
      `no-restricted-syntax` liste ses limites (§6). *Ajouts du plan* : trois lignes de référence au §1 (`prevenir`,
      `dossier.service`, `regles-eslint.test.ts`), le renvoi à `GLOSSARY.md` au §3.2, et une ligne d'écart connu (la
      règle « annulable » recopiée côté client, §3.4).
      **Taille** : 49 477 octets avant la passe, 47 872 après (47 534 au début de la 7e). **Le gain est bien plus faible
      que les 15 à 22 % annoncés** : l'essentiel du guide est des règles denses, que la consigne « aucune règle perdue »
      interdit de réduire ; seuls la checklist (−1,4 Ko) et les exceptions déplacées (−3,3 Ko) pèsent, et les huit règles,
      les trois lignes de référence et l'écart ajoutent environ 3 Ko. Pas de passage de reformulation (décision du
      mainteneur).
      **Une règle citée par le mainteneur n'était pas dans le guide** : « un bug se prouve d'abord par un test qui
      échoue, puis se corrige » n'existait que dans ce plan (règle 2). Le mainteneur l'a validée le 13/12/2026 ; elle est
      écrite au guide, §5 « Tests », en une ligne (+71 octets).
      **Décisions du mainteneur, 13/12/2026** : libellé « Autres encadrants » (voir « Libellé ») ; les six boutons de
      HeroUI, le `<h1>` de `RevisionClient` et la règle « annulable » côté client restent, propriétaire « à décider »,
      après la mise en ligne (guide §1).

      **Décisions qui s'appliquent à la suite.** Toute écriture de validation d'un `ChefEtapeStatut` passe par
      `chef-etape-statut.service.ts`, ce que verrouille ESLint (limites écrites au guide §6) ; le modèle d'un test de règle
      ESLint est `lib/regles-eslint.test.ts`. Les noms de la sous-zone sont les noms définitifs (`ouvrirSession`,
      `etapesSuivies`, `valideurName`, `CarteJalon`…) ; les journaux gardent les anciens. Le résultat d'une action vu d'un
      composant est `ResultatAction` (`types/index.ts`). Les trois écarts qui restent au guide §1 (les six boutons de
      HeroUI, le `<h1>` de `RevisionClient`, la règle « annulable » côté client) ont pour propriétaire « à décider », après
      la mise en ligne. Les `sync()` de `chemiseModel.tsx` et de `contentChemise.tsx` n'ont pas été regardés (branche
      `feature/chemise-3d`) : à traiter avec elle. La CI (`docs/proposition-ci.md`) n'est pas appliquée : à coordonner avec
      la personne qui déploie. Aucun outil de test d'écran (`docs/outils-de-test-ecran.md`).
- [x] Zone 7 terminée (les cinq sous-zones cochées, passe manuelle de chacune faite)

---

## 3. Ce que ce plan ne traite pas

- **React Compiler** : activé **après** le refacto (décision de la phase 0). Les 13
  `set-state-in-effect` sont exactement le code qu'il rend instable ; on les corrige d'abord. Les
  3 composants que `watch()` de react-hook-form empêche de compiler
  (`admin/etapes/_components/ObjectifModal.tsx:113`, `FormationModal.tsx:63`, `UserModal.tsx:77`)
  sont à revoir à ce moment-là, pas avant.
- **La chemise 3D** : sortie sur `feature/chemise-3d` (commit `a3e8dcb`, `wip`), terminée à part.
  **L'ordre est décidé** : le refacto part d'abord, la branche se rebase ensuite sur `main` et porte
  **deux renommages** — `BADGE` → `ETAPE2` / `ETAPE3` dans son propre code (6 occurrences, dont
  `contentChemise.tsx:114/118` et `chemise-parts.ts:47/74/81`) et `barette` → `passant`. L'inverse
  (finir la chemise d'abord) demanderait de terminer une fonctionnalité pendant que le refacto
  réécrit les cinq fichiers qu'elle modifie. La checklist de cette passe est au §1 de
  `GUIDE-CODE-PROPRE.md`, « Écarts connus ».
- **`Etape.actif`** : hors périmètre de l'ADR-0001, aucun écran ne permet de le passer à `false`.
- **Les `wpValue`** qui font le pont avec WordPress : inchangés (ADR-0002).
- [x] **Lecture seule d'une Étape 2 et textes qui disent pourquoi on ne peut pas valider** — décidés le
      01/12/2026 (séance de la zone 4), **fait juste après la zone 4** : c'est un changement de droits,
      pas un refacto. ADR-0001, sections « Lecture seule d'une Étape 2 par la Commission et la Coordination »
      et « Dire pourquoi on ne peut pas valider » (lignes 38 à 45, un test chacune). Contient : le droit
      d'ouvrir en lecture seule, *écrire dans le fil* qui exige le droit d'évaluer, le lien des lignes d'Étape 2
      du suivi (`ouvrable` suit alors le droit), et `refusEvaluation` calculé côté serveur pour
      `ReferentValidationModal` et `DiscussionThread`, ce qui ferme l'écart du §1 du guide pour cette modale.
      **Code et tests faits le 01/12/2026 ; passe manuelle faite, tout est conforme** (règle 9 : les cases de
      `docs/fonctionnalites.md` §2.5, §2.2, §2.3, §3.3, §4.1 et §6, avec un compte `COMMISSION_FORMATION`, un
      `COORDINATEUR_NATIONAL` et un `REFERENT` non assigné ; texte sur son propre travail ; admin dans l'espace
      Coordination).

      ✅ Fait — **Quoi.** La Commission et la Coordination **ouvrent n'importe quelle Étape 2, sans
      assignation, en lecture seule** : dossier, fil de chaque justification, fichiers joints. Évaluer, valider et
      écrire dans le fil restent au référent assigné et à l'admin (le chef propriétaire écrit toujours dans son
      fil). Chaque absence du bouton « Valider » ou du champ de message est expliquée à l'écran par **le texte du
      refus du serveur**, calculé côté serveur : plus aucun composant ne compare `chefId` à `viewer.id`, l'écart du §1
      du guide pour `ReferentValidationModal` est fermé (ligne retirée).

      **Où.**
      - `lib/roles.ts` : `droitsSelonRole` (Étape 2 : `peutOuvrir` = référent de l'étape **ou** la condition que
        l'Étape 3 utilisait déjà, désormais nommée `peutConsulterTousLesDossiers`) ; `MESSAGE_PAS_REFERENT_ETAPE_2`
        (ligne 45), renvoyé par `messageRefusEvaluation` **et** `messageRefusValidation`.
      - `lib/justification.ts` : fins de phrase de `MESSAGE_AUTO_EVALUATION_VALIDER` (ligne 43) et
        `MESSAGE_AUTO_VALIDATION` (ligne 44) ; `refusDeEvaluation({ type, aLeDroit, peutTraiterCeChef })` (même
        priorité que `refusDeValidation` : le droit, puis son propre travail) ; `peutEcrireDansLeFil` (un seul
        prédicat pour l'écran et pour `postMessage`) ; `buildJustificationAvecDroits(justification, { acteur, type,
        aLeDroit })` qui ajoute `peutEcrire`, `peutValider` et `refusEvaluation` (`""` quand rien n'est refusé, comme
        `refusValidation` du dossier).
      - `services/discussion.service.ts` : `validateRealisation` appelle `refusDeEvaluation`, la **même fonction**
        que les pages ; `postMessage` passe par `peutEcrireDansLeFil`. Le contrôle d'évaluateur de `postMessage`
        est ce qui tient « lire n'est pas écrire » (ligne 41) ; vérifié par mutation (contrôle retiré, la ligne 41
        échoue).
      - `lib/suivi.ts` : `ouvrable` disparaît, `LigneAttente.lien` n'est plus nullable. Une ligne d'Étape 2 ouvre
        l'**espace Référent** quel que soit l'espace du lecteur (`/commission/evaluations` et `/commission/dossier`
        ne servent que l'Étape 3) ; une ligne d'Étape 3 garde l'espace du lecteur. `EnAttente.tsx` n'a plus de cas
        « sans bouton ».
      - Pages `referent/dashboard`, `commission/evaluations`, `coordination/validations` : chaque justification
        (listes et `justificationCiblee`) passe par `buildJustificationAvecDroits`. `DiscussionViewer` perd
        `peutTraiterSonPropreDossier` (et `roles.ts` ne l'exporte plus), `ReferentDashboardClient` et
        `ReferentValidationModal` perdent `peutEvaluer` ;
        `DiscussionThread` reçoit `refusEvaluation` et n'écrit plus « Lecture seule : l'évaluation revient à la
        commission Formation ». Type `JustificationSuivieAvecDroits` (`types/index.ts`).
      - Tests : `test/cas-droits-etape.ts` (lignes 38 et 39 à la place des lignes 5 et 7, lues par `roles.test.ts`,
        `acces.service.test.ts` et `referent.service.test.ts`), `acces.service.test.ts` (ligne 40),
        `app/api/files/[id]/route.test.ts` (nouveau : le fichier joint, ligne 40),
        `app/(app)/(referent)/referent/dashboard/page.test.ts` (nouveau : la page, seul endroit où le droit d'ouvrir
        rencontre l'écran ; lignes 43 et 45, mutation vérifiée), `discussion.service.test.ts` (lignes 40, 41, 43, 45,
        avec le **vrai** `peutOuvrirJustification`), `etape.service.test.ts` (ligne 45),
        `referent.service.test.ts` (lignes 44, 45), `prevenir.service.test.ts` (ligne 42, avec un membre de la
        Commission présent), `justification.test.ts` (lignes 43 à 45, `peutEcrireDansLeFil`), `roles.test.ts`
        (ligne 45), `suivi.test.ts` (lignes 38 et 39 : liens), `suivi-espace.service.test.ts` (ADR-0004 cas 7).
        Les anciens tests des lignes 5, 7 et 29 sont **remplacés**, pas ajoutés : aucun titre ne les porte plus.

      **Décisions qui s'appliquent à la suite.**
      - Le droit d'**ouvrir** n'est plus le droit d'**évaluer** sur une Étape 2 : tout appelant de
        `droits.peutOuvrir` qui veut dire « peut agir » est un bogue. Les trois appelants actuels (`chargerDossier`,
        le dashboard référent, `peutOuvrirJustification`) lisent seulement.
      - Un texte qui explique un refus est **calculé par la fonction qui refuse** (`refusEvaluation`,
        `refusDeValidation`) et passé au composant : un composant n'écrit aucune phrase de refus.
      - L'ADR-0004 (cas 7) change de sens : les lignes d'une Étape 2 du suivi de la Commission et de la
        Coordination **ont** un lien.

      **Changements visibles voulus (règle 1), vérifiés à la main.**
      1. La Commission et la Coordination ouvrent une Étape 2 (suivi, fil, fichier joint, dossier) en lecture seule.
         Le titre du dashboard référent dit « …de cette étape, en lecture seule » pour elles.
      2. Textes de refus : « …votre propre travail » et « …votre propre étape » finissent par « : un autre
         encadrant doit le faire à votre place. » ; le refus d'un non-référent d'Étape 2 devient « Vous n'êtes pas
         référent de cette étape : seul son référent l'évalue et la valide. » (écran **et** serveur).
      3. **Hors de la lettre de l'ADR** : dans le fil d'une Étape 3 lu par le Coordinateur National,
         « Lecture seule : l'évaluation revient à la commission Formation » devient le texte du refus du serveur
         (« Seuls la commission Formation et un administrateur évaluent les compétences et réalisations de l'étape 3 »).
      4. **Décidé le 01/12/2026 par le mainteneur** : un `ADMIN` évalue aussi depuis l'espace Coordination
         (champ de message et bouton « Valider » dans le fil d'une Étape 3), comme le serveur l'accepte (ADR-0001
         ligne 14). Avant, la page passait « pas d'évaluation » à tout le monde ; elle suit maintenant les droits
         du serveur (`peutEvaluerEtape3`), sans exception pour l'espace. Test : `coordination/validations/page.test.ts`.

      **Relecture (`relecteur-qualite`) : aucun GRAVE, aucune faille de droits ; deux MOYEN, traités.** (1) « Qui
      peut écrire dans le fil » était écrit deux fois (`postMessage` et l'écran) : un seul prédicat,
      `peutEcrireDansLeFil`. (2) `aLeDroit: false` de la page Coordination : remplacé par `peutEvaluerEtape3(role)`,
      l'admin évalue aussi dans cet espace (décision du mainteneur, écrite dans l'ADR-0001). MINEUR corrigés : `peutValider` calculé côté serveur au lieu d'être déduit de
      `refusEvaluation === null` ; `refusEvaluation` vaut `""` plutôt que `null` ; `refusDeEvaluation` /
      `buildJustificationAvecDroits` (même mot que `refusDeValidation`, préfixe du guide) ; `peutTraiterSonPropreDossier`
      n'est plus exporté ; titres de tests « ADR-0001 ligne N : » ; doublons de tests retirés ; test de la page
      `referent/dashboard` ajouté ; description du dashboard en lecture seule ; paramètre qui masquait `justification`.
      **Laissés :** l'erreur `set-state-in-effect` de
      `ReferentDashboardClient.tsx` est celle de la zone 7 ; la phrase de l'ADR « pas de rendu de page en test » (ligne 21,
      `/referent/suivi`) est plus large que la réalité et n'est pas touchée.

      **Restent ouverts.**
      - Sur une réalisation déjà validée, la Commission non assignée lit « fil clôturé » avant « pas référent » :
        `postMessage` contrôle la clôture avant le droit d'écrire ; pas de fuite, ordre différent de `refusDeEvaluation`.
      - La barre latérale d'un membre de la Commission ou de la Coordination qui arrive en `/referent/...` est
        celle de la vue Référent (sans étape suivie) ; pas modifiée ici.
      - **Règles de guide appliquées le 01/12/2026** (décision du mainteneur), au §3.4 et à la checklist du §3.8 :
        un texte de refus est calculé par la fonction qui refuse et le composant ne fait que l'afficher (fusionnée
        avec la règle « un composant client ne décide jamais d'un droit » ; c'est aussi la règle proposée par la
        relecture de la zone 4, désormais appliquée) ; « ouvrir n'implique jamais agir ».

---

## 4. À vérifier à la passe finale (phase 3)

Ce que les passes manuelles de chaque zone n'ont pas pu vérifier et que la revue finale (`docs/prompts-refacto.md`,
phase 3) reprend. **Regroupé le 13/12/2026 par compte, puis par écran** : les 19 cases de l'ancienne liste (par zone)
y figurent chacune une fois, scindées quand leurs parties ne se rejouent pas de la même façon (27 lignes ci-dessous,
voir « Correspondance » en fin de section). **Rien n'est coché ici** : le jugement final est celui du mainteneur
(`docs/tests-navigateur.md` §6).

**Comptes** (mêmes lettres que `fonctionnalites.md` §6) : **A** `CHEF` (instance `playwright-chef`) ; **B**
`REFERENT`, **D** `COMMISSION_FORMATION`, **E** `COORDINATEUR_NATIONAL` (une seule instance, `playwright-encadrant` :
un rôle à la fois, changé depuis `playwright-admin`, **rôle d'origine `COMMISSION_FORMATION`**, 3 étapes assignées) ;
**F** `ADMIN` (instance `playwright-admin`, le compte réel du mainteneur).

**Rejeu** (chaque ligne porte l'une de ces quatre marques) :

- 🟢 **Playwright maintenant** : les données de la base de développement suffisent et rien n'est écrit (hors le
  changement de rôle de l'encadrant, rétabli à la fin, `tests-navigateur.md` §4).
- 🟡 **Playwright après préparation d'un état** : l'état n'existe pas dans la base de développement ; il faut le
  fabriquer (UPDATE ou INSERT SQL sur la base locale, ou écriture de l'app) puis le rétablir. **À ne lancer qu'avec ton
  accord**, donné une fois pour tout le groupe, après avoir vu ce qui sera écrit.
- ✋ **Ta main** : écriture sur la plateforme réelle, courriel, compte qu'aucune instance n'incarne, jugement visuel.
- 📱 **Vrai téléphone ou version en ligne**.

**État de la base de développement relevé le 13/12/2026** (lecture seule, comptages sans donnée personnelle) : 8 comptes
(2 `ADMIN`, 2 `CHEF`, 1 `REFERENT`, 2 `COMMISSION_FORMATION`, 1 `COORDINATEUR_NATIONAL`), dont **3 seulement ont une
connexion à la plateforme** (l'administrateur du mainteneur, le chef de test, l'encadrant de test) ; **aucun dossier
complet en attente de validation** (estimation par comptage des objectifs validés : Étape 2, 2 dossiers validés et 1
commencé ; Étape 3, 2 commencés) ; **aucun compte avec une
adresse provisoire ni une adresse en conflit** ; aucune remise d'écussons ; les trois Jalons sont les seules étapes sans
écusson ; l'accueil du chef de test est terminé ; la Commission a 23 notifications de dépôt d'Étape 3 non lues.
**`SMTP_HOST` est vide dans le `.env` local** : aucun courriel ne part, contrairement à ce que dit `fonctionnalites.md`
(« `SMTP_HOST` est défini en développement ») ; à reconfirmer avant d'écrire en base. Le serveur de développement
répondait (HTTPS, port 3000) ; les trois instances n'ont pas été lancées pour ce classement (`tests-navigateur.md` §7 est
la première étape d'un rejeu).

**Ordre de rejeu proposé.** (1) 🟢 avec `playwright-chef` et `playwright-admin` : A3, B6, X3. (2) 🟢 avec
`playwright-encadrant`, un rôle à la fois : `REFERENT` (B1, B2, B5, B7), puis `COORDINATEUR_NATIONAL` (E3, E4, E5), puis
**remise en `COMMISSION_FORMATION`** et vérification des 3 assignations. (3) 🟡 après accord : A1, B4, D1, E1, E2, F1, F2,
F3. (4) ✋ et 📱 : à ta main.

### Compte A — `CHEF` (`playwright-chef`)

**`/` — fenêtre d'accueil**

- [ ] **A1 · 🟡 · Zone 7d « première connexion » et zone 5 « passer l'accueil »** — mettre `accueilTermineAt` du chef de
      test à `NULL` (noter la valeur d'origine, la remettre à la fin), recharger `/` : la fenêtre « Bienvenue sur
      Flambeaux Progrès » s'ouvre seule sur « 1/2 · Étapes déjà obtenues », avec « Tu pourras modifier ces informations
      plus tard depuis ton profil. » ; **pas de croix**, ni Échap ni un clic à côté ne la ferment ; « Passer » remplace
      « Annuler », ferme la fenêtre **sans recharger la page** (ADR-0007 ligne 10) et n'écrit que `accueilTermineAt` ;
      « Suivant » mène au pas 2/2. Un vrai compte neuf n'existe pas : les cinq comptes sans accueil terminé n'ont aucune
      connexion à la plateforme.
- [ ] **A2 · ✋ · Zone 7d « Enregistrer » et zone 5 « accueil avec des étapes déclarées »** — « Enregistrer » appelle
      `terminerAccueil`, qui écrit sur le **profil réel de la plateforme** (`declarerSurPlateforme`, `changerGroupe`,
      `AccueilService.terminer`) : avec un compte neuf, terminer l'accueil en déclarant des étapes met à jour
      `/progression` et `/profil` **sans recharger** ; « Suivant » puis « Enregistrer » ferment la fenêtre. La fenêtre
      d'accueil hors première connexion a été comparée avant et après la zone 7d (`ChoixEtapes`, `ChoixGroupe`,
      `PiedAccueil`), pas la première connexion elle-même.

**`/?justification=…` — lien profond**

- [ ] **A3 · 🟢 · Zone 5 « lien profond »** — après une visite de `/`, ouvrir `/?justification=<une justification du
      chef>` : la fenêtre reste ouverte, l'étape et le sous-onglet restent sélectionnés, l'adresse est nettoyée ensuite
      (ce nettoyage déclenche maintenant un rafraîchissement). Constaté conforme le 01/12/2026, **avant** la correction
      du rafraîchissement.

**`/` — navigation « Précédent »**

- [ ] **A4 · 📱 · Zone 4 « anomalie connue non reproduite »** — la fenêtre d'une justification se rouvre après
      « Précédent » (observée une fois en mode téléphone, sans effet sur les données). **Sur un vrai téléphone, sur la
      version en ligne** : notification (tiroir), ouverture de la justification, fermeture, autre page tapée dans la
      barre d'adresse, « Précédent ». Noter si la page est restituée (l'étape reste sélectionnée) ou rechargée, et si la
      fenêtre se rouvre. Un essai en fenêtre étroite (`browser_resize`, `browser_navigate_back`) est possible mais ne
      prouve rien : le cache de navigation d'un téléphone n'est pas celui de Chrome sur ordinateur.

### Compte B — `REFERENT` (l'encadrant, passé en `REFERENT` depuis `playwright-admin`)

**`/referent/dashboard`**

- [ ] **B1 · 🟢 · Zone 5 « menu du référent »** — dans « Étapes suivies » (3 étapes), passer de `?etapeId=A` à `B`, puis
      `A` : la bonne liste s'affiche chaque fois. Constaté conforme le 01/12/2026, **avant** la correction.
- [ ] **B2 · 🟢 · Zone 7d « rôle B » (1)** — onglet « Réalisations à valider » de `?etapeId=…` : un clic sur une ligne
      ouvre le dossier ou la fenêtre de la justification (ne rien valider), le pointeur est une main ; comparer avec F.
      Si aucune des 3 étapes n'a de réalisation soumise (2 seulement en Étape 2 dans la base), lire la case sur F.
- [ ] **B3 · ✋ · Zone 7c « référent sans aucune assignation » (case C)** — avec un `REFERENT` sans assignation, le
      lien « Justifications à valider » n'a pas d'`etapeId` et ouvre « Dashboard Référent » avec « Veuillez sélectionner
      une étape dans le menu de gauche pour commencer. ». Demande de retirer les 3 assignations de l'encadrant puis de
      les remettre : Playwright peut le faire (`/admin/assignations`), mais `tests-navigateur.md` §4 exige des
      assignations intactes et une liste relevée avant ; **à ne faire qu'avec ton accord explicite**, sinon à ta main.
- [ ] **B4 · 🟡 · Zone 7c « étape sans écusson »** — dans « Étapes suivies » une icône de repli remplace l'écusson, et sur
      `/referent/dashboard?etapeId=<l'étape>` le bouton du sélecteur garde l'avatar. Seuls les trois Jalons n'ont pas
      d'écusson : mettre `image_src` à `NULL` pour une des 3 étapes assignées (noter la valeur, la remettre ensuite).

**`/referent/suivi?onglet=a-remettre`**

- [ ] **B5 · 🟢 · Zone 7d « rôle B » (2)** — « À remettre » en lecture : texte d'introduction, sélecteur de groupe,
      recherche, « Export CSV », **aucune case ni « Marquer comme remis »** (`peutGerer` faux,
      `ROLES_GESTION_REMISES`).

**`/referent/revision?chefId=…&etapeId=…`**

- [ ] **B6 · 🟢 · Zone 7c « `/referent/revision?…` »** — « Justifications à valider » reste sélectionnée dans le menu
      quand on ouvre un dossier d'Étape 2. L'adresse avec ses paramètres s'ouvre sans dossier « en attente » (chef
      `test3plateforme`, « Branche Petits Flambeaux », déjà validée) ; le chemin par « Voir son étape » n'est pas
      reproduit. Rejouable avec F aussi.
- [ ] **B7 · 🟢 · Zone 7d « rôle B » (3)** — le dossier d'une Étape 2 : mêmes cases que pour F (`fonctionnalites.md` §6
      « Zone 7d », « Dossier d'un chef »). « Valider l'étape » si le dossier est complet : voir F3.

### Compte D — `COMMISSION_FORMATION` (le rôle d'origine de l'encadrant)

**`/commission/evaluations` et tiroir des notifications**

- [ ] **D1 · 🟡 · Zone 3 bis « clic sur un message du chef d'une Étape 3 »** — espace Commission : le clic mène au fil
      de la justification (ADR-0006). Aucune notification « nouveau message » d'Étape 3 n'existe pour D (les 23
      notifications d'Étape 3 non lues sont des dépôts ; les deux messages existants sont en Étape 2) : insérer une
      `NOUVEAU_COMMENTAIRE` pour D sur une justification d'Étape 3 existante (la supprimer ensuite). Le clic sur un
      dépôt d'Étape 3 (🟢, 23 disponibles) vérifie la même destination pour un autre type.

*Alertes de `/admin/dashboard` avec ce compte : voir F1. Dossier d'une Étape 3 (`/commission/dossier`) : « Valider
l'étape » n'y est jamais proposé à D (« Seuls le Coordinateur National et un administrateur valident l'étape 3 »).*

### Compte E — `COORDINATEUR_NATIONAL` (l'encadrant, passé en `COORDINATEUR_NATIONAL`)

**`/coordination/validations`**

- [ ] **E1 · 🟡 · Zone 5 « Validations »** — avec un dossier d'Étape 3 complet, la première visite de « Validations »
      depuis la barre latérale affiche un compteur égal au nombre de lignes de la liste (même cas que « Évaluations »,
      `fonctionnalites.md` §6 « Compteur et liste », point 5). Non revérifié après la correction du 01/12/2026
      (rafraîchissement à chaque navigation). **Aucun dossier d'Étape 3 complet** dans la base (2 commencés) : sans lui
      le rejeu se réduit à « 0 » et ne prouve presque rien.
- [ ] **E2 · 🟡 · Zone 3 bis « Dossier prêt à valider » et « Validé par X »** — le clic sur la notification « Dossier
      prêt à valider » ouvre le dossier de la Coordination ; « Validé par X » s'affiche une fois le dossier validé.
      Aucune notification de ce type pour E : même dossier complet
      qu'en E1, et la validation qui fait apparaître « Validé par X » est définitive (voir F3).

**`/coordination/suivi`**

- [ ] **E3 · 🟢 · Zone 7d « rôle E » (1)** — « En attente » : les cinq cases de `fonctionnalites.md` §6 « Suivi — En
      attente » (deux sections « Par étape » et « Détail », clic sur une ligne de « Par étape », filtres, 15 lignes par
      page avec pagination, flèche de fin de ligne), comparées avec F et D.
- [ ] **E4 · 🟢 · Zone 7d « rôle E » (2)** — « À remettre » **avec cases** (`peutGerer` vrai) : cocher une ligne active
      « Marquer comme remis (1) », changer de groupe vide la sélection, « Marquer comme remis » ouvre « Remise
      d'écussons » (**ne pas confirmer** : la remise écrit en base) ; l'erreur d'hydratation connue au chargement direct
      de `?onglet=a-remettre` (`ameliorations-ergonomie.md`, D7) se lit dans la console.

**`/coordination/dossier?chefId=…&etapeId=…`**

- [ ] **E5 · 🟢 · Zone 7d « rôle E » (3)** — le dossier d'une Étape 3 : le Coordinateur National valide l'étape 3, donc
      « Valider l'étape » s'y trouve si le dossier est complet (voir F3) ; sinon le texte de refus vient du serveur.

*Alertes de `/admin/dashboard` avec ce compte (noms sans adresses ni lien) : voir F1.*

### Compte F — `ADMIN` (`playwright-admin`, le compte réel du mainteneur)

**`/admin/dashboard`**

- [ ] **F1 · 🟡 · Zone 6 « alertes »** — avec **F**, **D** et **E** : « L'email de N personnes n'a pas pu être mis à
      jour » (ADR-0008, décision 5 : `emailPlateformeEnConflit` renseigné) et « Une personne porte l'adresse d'un
      encadrant déjà lié à un autre compte » (décision 4 : adresse provisoire). **F** voit les noms, les adresses et le
      lien ; **D** et **E** voient les noms, jamais les adresses ni le lien. Aucun des deux états n'existe : poser
      `emailPlateformeEnConflit` sur un compte sans connexion (et l'adresse annoncée sur un autre compte), puis une
      adresse `attente-<id>@email-provisoire.invalid` sur un autre (rétablir ensuite).

**`/admin/users` (liste et fiche), `/admin/assignations`, dossiers du référent, CSV des écussons à remettre**

- [ ] **F2 · 🟡 · Zone 6 « adresse provisoire » (écrans admin)** — « Adresse en attente de vérification » remplace
      l'adresse dans `/admin/users` (liste et fiche), les assignations, les dossiers du référent et le CSV des écussons à
      remettre ; une vraie adresse s'affiche telle quelle. Même état que F1 (compte sans connexion avec une adresse
      provisoire ; pour le CSV, une ligne « à remettre » de ce compte). Le côté `/profil` et « aucun email ne part » :
      voir X5.

**`/referent/revision`, `/commission/dossier`, `/coordination/dossier`**

- [ ] **F3 · 🟡 puis ✋ · Zone 7d « Valider l'étape »** — avec le dossier **complet** d'une étape pas encore validée :
      titre « Revue finale », pastille « Dossier complet », barre du bas « Validez l'étape pour notifier le chef. » avec
      « Valider l'étape » ; le clic ouvre « Confirmation de la validation » (« Cette action est définitive et enverra une
      notification au chef »), « Annuler » la ferme sans rien écrire (🟡). **« Confirmer la validation » (✋)** valide pour
      de bon, notifie le chef, et la barre passe à « Cette étape est déjà validée pour ce chef » sans recharger : la
      synchronisation à l'ouverture de session (`auth-server.ts`, `WpProgressionService.synchroniserSiNecessaire`) peut
      renvoyer cette validation vers la plateforme réelle pour le chef de test. Aucun dossier complet à valider dans la
      base ; fabriquer un dossier complet en supprimant une validation existante n'est pas fiable (la synchronisation
      peut la réimporter). La barre elle-même (refus du serveur, bouton absent quand on ne peut pas valider) est couverte
      par ses tests et vue avec un dossier incomplet et un dossier validé.

### Hors compte précis, ou sans instance qui l'incarne

- [ ] **X1 · ✋ · Zone 7c « erreur en plein écran »** — arrêter la base, recharger une page : « Une erreur est survenue »
      et « Réessayer » sur le fond du tableau de bord, sans barre latérale ; la base relancée, « Réessayer » recharge la
      page. Il faut arrêter MySQL : c'est ta main (CLAUDE.md : ne pas relancer par un autre outil une commande
      refusée) ; une fois la base arrêtée, je peux constater le rendu avec n'importe quelle instance.
- [ ] **X2 · ✋ · Zone 7c « Déconnexion »** — le clic termine la session et renvoie vers la connexion WordPress. Se
      déconnecter peut invalider la connexion capturée (`docs/tests-navigateur.md` §5) : avec un compte dont tu acceptes
      de recapturer `.auth/…`, ou à la main.
- [ ] **X3 · 🟢 pour les relevés, ✋ pour le jugement · Zone 7c « petits restes »** — (a) cliquer l'entrée déjà
      sélectionnée du menu : sa surbrillance disparaît-elle ? (identique avant et après la zone d'après le code, jamais
      vu à l'écran) ; (b) la couleur orange des pastilles ; (c) « Page introuvable » (n'importe quelle URL inexistante) et
      « Non-membre » (la route `/non-membre` n'a pas de garde : elle s'ouvre en direct) : mêmes position, tailles et
      couleurs qu'avant (textes et fond relevés, pas comparés à l'ancien code : **jugement visuel du mainteneur**) ; (d)
      un clic sur « Profil » du sélecteur, juste après l'ouverture du menu, s'est perdu une fois (non reproduit en quatre
      essais ensuite : quelques essais de plus avec `browser_click`).
- [ ] **X4 · ✋ · Zone 6 « rattachement refusé d'un encadrant »** (ADR-0008, décision 4, lignes 19 à 23 et 27) — avec un
      compte de test dont l'adresse est celle d'un encadrant déjà lié à un autre compte de la plateforme, la personne se
      connecte en `CHEF` **sans aucun droit**, ne voit rien de l'encadrant, qui ne perd ni son rôle ni son travail.
      Prouvé par les tests, jamais à la main (demande du mainteneur, 02/12/2026). Il faut un **quatrième compte de la
      plateforme** : aucune instance ne l'incarne et une instance = un compte.
- [ ] **X5 · ✋ · Zone 6 « adresse provisoire » (compte concerné, courriel)** (lignes 28 et 29) — sur ce même compte :
      « Adresse en attente de vérification » dans `/profil`, et **aucun email ne part** (les notifications restent
      visibles dans l'app) ; les écrans d'admin sont en F2. Le courriel se constate dans une boîte, et `SMTP_HOST` est vide
      en local (aucun courriel ne part de toute façon) : à faire en ligne ou avec un SMTP de test.
- [ ] **X6 · ✋ · Zone 3 bis « lien de l'email d'étape validée »** — le lien du courriel d'étape validée mène au dossier
      (vérifié par les tests seulement) : il faut lire le courriel, donc une boîte.
- [ ] **X7 · 📱 · Zone 6 « migrations en ligne »** — sur la version en ligne : `npx prisma migrate deploy` applique les deux
      migrations dans l'ordre (`20261202120000_email_en_conflit_et_derniere_connexion`, puis
      `20261202190000_retrait_derniere_connexion`), `migrate diff` répond « empty migration », et `users` ne porte que la
      colonne `emailPlateformeEnConflit` de plus. **Rejoué sur la base locale le 13/12/2026 : « empty migration »** ;
      reste la base en ligne, à la charge de la personne qui déploie.

### Rejeu du 15/12/2026 (Playwright, base locale) — rien n'est coché

**Méthode.** Les trois instances (`playwright-chef`, `playwright-admin`, `playwright-encadrant`), le serveur de développement
en HTTPS lancé pour l'occasion puis arrêté. **Avant chaque écriture** : `DATABASE_URL` vérifiée locale (le script refuse
sinon) ; un **instantané complet** de la base (9 tables) pris avant la première écriture, avec un script de retour et un
`retour.sql` (hors dépôt). **À la fin** : base rétablie, **aucun écart avec l'instantané** ; l'encadrant est remis en
`COMMISSION_FORMATION` avec ses 3 assignations (jamais passé par `CHEF`). MySQL (DBngin) était arrêté au début : démarré.
Écritures faites (toutes rétablies) : accueil du chef de test remis « à faire » ; écusson de l'étape 2e retiré ; 5
justifications créées pour le chef sans connexion plateforme (Étape 3, « Expert Branche Petits Flambeaux », dont 4
validées, la cinquième validée **par l'app** pour qu'elle produise ses notifications) ; adresses en conflit et provisoire
posées sur deux comptes de départ ; rôle de l'encadrant changé six fois (`COORDINATEUR_NATIONAL`, `COMMISSION_FORMATION`,
`REFERENT`, d'un rôle d'encadrement à l'autre) ; un message du chef sur une Étape 3 posté par l'app. **Aucune validation d'étape, aucun « Enregistrer » de
l'accueil, aucune remise confirmée**, aucun courriel (`SMTP_HOST` vide).

**Conformes** (la case, avec ce qui a été constaté) :

| Ligne | Constaté |
| --- | --- |
| **A1** | La fenêtre s'ouvre seule sur « 1/2 · Étapes déjà obtenues » avec la phrase « Tu pourras modifier ces informations plus tard depuis ton profil. » ; pas de croix nommée ; Échap et un clic à côté ne la ferment pas ; « Suivant » mène à « 2/2 · Ton groupe » (« Retour », « Enregistrer ») ; « Passer » (pas 1) la ferme **sans rechargement** (marqueur de page conservé). |
| **A3** | Visite de `/`, puis `/progression`, puis lien profond par le routeur (sans rechargement) : la fenêtre s'ouvre et reste ouverte, le panneau de droite montre l'étape « Expert Branche Petits Flambeaux » et le sous-onglet « Compétences », l'adresse revient à `/`. *Observation, comparée à `main` le 15/12/2026* : la grille de gauche reste sur l'onglet « Étape 2 » alors que l'étape visée est un profil d'Étape 3 (capture `.playwright-mcp/chef/rejeu-a3-lien-profond.png`). **Ce n'est pas une régression** : sur `main` aussi, `niveauChoisi` démarre à `NIVEAU_SPECIALITES`, sans tenir compte de l'étape visée (`contentChemise.tsx`). Rangé dans `docs/ameliorations-ergonomie.md`, « Après la mise en ligne ». |
| **B1** | Le sélecteur et l'adresse suivent chaque choix (Animation, Communication, Animation) ; les trois étapes de l'encadrant n'ont aucune ligne à afficher, donc les listes ont aussi été comparées avec **F** par navigation sans rechargement : G8 Construction, puis H8 Cuisine, puis G8 de nouveau. |
| **B2** | Avec **F** (aucune réalisation soumise dans les étapes de l'encadrant) : le pointeur est une main, un clic sur la ligne ouvre la fenêtre de la justification. |
| **B3** | Rejoué le 15/12/2026 avec l'accord du mainteneur : les 3 assignations de l'encadrant retirées (instantané pris, rétablies ensuite), rôle `REFERENT`. Le lien « Justifications à valider » du menu est `/referent/dashboard`, **sans `etapeId`**, et ouvre « Dashboard Référent » avec « Veuillez sélectionner une étape dans le menu de gauche pour commencer. ». |
| **B4** | « Animation » (étape 2e sans écusson) : icône de repli dans « Étapes suivies » ; sur `?etapeId=…` le bouton du sélecteur garde l'avatar (image de la plateforme), alors qu'il montre l'écusson (`/etapes/2f-spe_communication.svg`) pour une étape qui en a un. |
| **B5** | Texte d'introduction, sélecteur de groupe, recherche, « Export CSV », **aucune case ni « Marquer comme remis »**. |
| **B6** | Sur `/referent/revision?chefId=…&etapeId=…`, « Justifications à valider » est l'entrée sélectionnée du menu. |
| **B7** | Dossier d'Étape 2 déjà validé : « Revue finale », « Dossier complet », « Cette étape est déjà validée pour ce chef », « Retour », « Compétences (7) », « Réalisations (2) », « Ouvrir la discussion » ×2, pas de bouton « Valider l'étape ». **Dossier d'Étape 2 complet non validé** (fabriqué pour le chef de départ sur l'étape 2e, 9 justifications) vu par l'encadrant en `REFERENT` assigné : « Revue finale », « Dossier complet », barre « Validez l'étape pour notifier le chef. », « Valider l'étape » ; la fenêtre « Confirmation de la validation » s'ouvre, « Annuler » ne fait **aucun appel au serveur** ; « Confirmer » n'a pas été cliqué. |
| **D1** | Un vrai message du chef posté par l'app sur une Étape 3 : notification « Nouveau message du chef … a répondu pour "E1" » ; le clic mène à `/commission/evaluations?justification=…` avec le fil ouvert. |
| **E1** | Avec un dossier d'Étape 3 complet : « Validations 1 » dans la barre latérale, une ligne dans la liste, aussi après un clic depuis « Suivi » (stable 3 s plus tard). **À 929 px de large la barre latérale est compacte et masque les compteurs** (`sidebar.tsx` : pas de pastille en mode compact) : rejoué à 1280 px. |
| **E3** | Deux sections « Par étape » (7 lignes) et « Détail » (15 + 5 lignes, deux pages) ; un clic sur une ligne de « Par étape » réduit le détail (15 → 1) et fait apparaître « Toutes les étapes », un second clic rend tout ; les quatre filtres de statut et la recherche (« Rien ne correspond ») réduisent le détail ; la flèche de fin de ligne ouvre la discussion dans l'espace du lecteur. |
| **E4** | Cocher une ligne active « Marquer comme remis (1) » ; la recherche ne vide pas la sélection ; changer de groupe la vide ; « Marquer comme remis » ouvre « Remise d'écussons » (fermée par Échap, **jamais confirmée**) ; l'erreur d'hydratation connue (`ameliorations-ergonomie.md`, D7) s'écrit au chargement direct de `?onglet=a-remettre`. |
| **E5** | Dossier d'Étape 3 complet : « Revue finale », « Dossier complet », barre « Validez l'étape pour notifier le chef. », « Valider l'étape ». |
| **F2** | Rejoué le 15/12/2026 (adresse provisoire posée sur le chef et sur le référent de départ, un écusson à remettre ajouté au chef) : « Adresse en attente de vérification » à la place de l'adresse dans `/admin/users` (liste **et** fenêtre « Modifier l'utilisateur »), dans la fenêtre des assignations (le référent y figure), dans le dossier du chef et dans la liste du tableau de bord référent ; le **CSV des écussons à remettre** (`ecussons-a-remettre-2026-12-15.csv`) porte « Adresse en attente de vérification » dans la colonne « Email » et aucune adresse inventée. |
| **F1** | **F** voit les deux encadrés avec les adresses et les liens ; **E** voit les noms, aucune adresse, aucun lien, et un menu réduit à « Tableau de bord » ; **D** voit les adresses et les liens comme **F** (la Commission est dans `ROLES_GESTION_ADMIN`) : cohérent avec la case, qui ne restreint que le coordinateur. |

**Partiellement rejouées** : **E2** : le clic sur « Dossier prêt à valider » (notification produite par l'app) ouvre le dossier
de la Coordination ; « Validé par X » demande la validation définitive : non rejoué. **F3** : titre « Revue finale », pastille, barre, fenêtre « Confirmation de la
validation » (« Cette action est définitive… »), « Annuler » ne fait aucun appel au serveur ; **« Confirmer » n'a pas été cliqué**.
**X3** : relevés pour ton jugement : (a) cliquer l'entrée déjà sélectionnée du menu ne fait pas disparaître sa surbrillance
(fond `rgb(47, 74, 53)` avant et après) ; (b) la pastille de compteur « Validations 1 » : fond jaune-orangé à 20 %
(`oklab(0.81 0.04 0.17 / 0.2)`), texte `rgb(166, 115, 0)`, 21 × 24 px ; (c) « Page introuvable » : chiffre 60 px graisse 700 en
`rgb(178, 170, 217)`, titre 24 px graisse 600, bouton `rgb(252, 194, 38)` 213 × 40 px ; « Non-membre » : titre 24 px, texte
16 px, bouton `rgb(252, 194, 38)` 146 × 40 px, un seul `<main>` ; (d) **six essais** de « Profil » juste après l'ouverture du
menu : six fois `/profil` s'ouvre (non reproduit).

**Droits par rôle** (priorité du plan, hors §4) : `CHEF` (9 adresses interdites), `REFERENT`, `COORDINATEUR_NATIONAL` et
`COMMISSION_FORMATION` (9 adresses chacun) : chaque adresse interdite renvoie vers `/`, chaque adresse permise s'ouvre ;
**F** ouvre tout. Aucun écart.

**Écarts constatés au rejeu** (tous corrigés, voir le §5) : (1) **« Annuler » d'une fenêtre à formulaire envoyait le
formulaire** (attendu : fermer sans rien enregistrer ; constaté : dans « Modifier l'Étape », un champ modifié puis « Annuler »
fait partir la mise à jour, vérifié en bloquant les appels serveur ; dans « Remise d'écussons », mes deux clics sur « Annuler »
ont **créé deux remises**, supprimées au retour de la base) ; (2) trois boutons figés si l'appel d'action est rejeté
(`ValidationFinaleButton`, `PanneauEcusson`, `AssignationModal`) ; (3) « Passer » l'accueil se ferme malgré un échec ;
(4) la fenêtre « Remise d'écussons » garde le nom précédent. Pas de capture pour (1) à (4) : la preuve est la requête
interceptée, la ligne en base, ou la réponse du serveur falsifiée.

**Ce qui reste, après les décisions du mainteneur du 15/12/2026** :

| Ligne | Qui, quand | Pourquoi |
| --- | --- | --- |
| **A2** | Le mainteneur, avec le compte chef de test | « Enregistrer » de l'accueil écrit sur le profil réel de la plateforme ; terminer l'accueil avec des étapes déclarées et voir `/progression` et `/profil` à jour sans recharger. |
| **E2 (« Validé par X »)** et **F3 (« Confirmer »)** | Le mainteneur, avec le compte chef de test | La validation d'une étape est définitive, notifie le chef, et peut repartir vers la plateforme réelle (`WpProgressionService.synchroniserSiNecessaire`). |
| **X1** | Le mainteneur | Arrêter MySQL pour voir « Une erreur est survenue » / « Réessayer » en plein écran. |
| **X2** | Le mainteneur | « Déconnexion » invalide la connexion capturée. |
| **X3** | Le mainteneur | Le jugement visuel des relevés ci-dessus (et de la comparaison avec l'ancien code). |
| **A4**, **X6**, **X7** | **Après la mise en ligne** | « Précédent » sur un vrai téléphone ; le courriel d'étape validée ; les migrations sur la base en ligne. |
| **X4**, **X5** | **Après la mise en ligne** : `docs/ameliorations-ergonomie.md`, « Après la mise en ligne » | Un quatrième compte de la plateforme ; le courriel (et `SMTP_HOST` est vide en local). |

**B3**, **F2** et **B7**, laissés d'abord au mainteneur, ont été rejoués le 15/12/2026 avec son accord (même méthode : `DATABASE_URL`
locale vérifiée, instantané, retour à l'état initial, encadrant remis en `COMMISSION_FORMATION` avec ses 3 assignations ; base
rétablie à l'identique à la fin, aucun écart) : conformes, voir le tableau plus haut.

**Correspondance avec l'ancienne liste (19 cases → 27 lignes).** Zone 5 : accueil → A1, A2 ; « Validations » → E1 ; menu
et lien profond → B1, A3. Zone 4 → A4. Zone 3 bis → D1, E2, X6. Zone 6 : rattachement → X4 ; adresse provisoire → F2, X5 ;
alertes → F1 ; migrations → X7. Zone 7c : case C → B3 ; étape sans écusson → B4 ; `/referent/revision` → B6 ; erreur en plein
écran → X1 ; « Déconnexion » → X2 ; petits restes → X3. Zone 7d : « Valider l'étape » → F3 ; première connexion → A1, A2 ;
rôle B → B2, B5, B7 ; rôle E → E3, E4, E5.
**Par mode** : 🟢 10 lignes (A3, B1, B2, B5, B6, B7, E3, E4, E5, X3) ; 🟡 8 (A1, B4, D1, E1, E2, F1, F2, F3) ; ✋ 7 (A2, B3,
X1, X2, X4, X5, X6) ; 📱 2 (A4, X7). S'y ajoutent, à ta main, la confirmation de la validation dans F3 et le jugement
visuel de X3.

---

## 5. Phase 3 — revue finale (13/12/2026)

- [x] **Phase 3 faite** (les sept étapes de `docs/prompts-refacto.md`). Le 13/12/2026 aucun fichier de `src/` n'était modifié : les
      constats attendaient la décision du mainteneur. **Le 15/12/2026 il a décidé** : M1 à M7 sont corrigés (voir « Suite du
      15/12/2026 »), M8 à M20 sont dans `docs/ameliorations-ergonomie.md`. Reste la passe manuelle du §4 (cases ✋ et 📱), puis la
      mise en ligne. Rien n'est mergé.

✅ Fait — **Quoi.** `npm run check` vert ; aucun avertissement non justifié ; revue de tout `src/` par `relecteur-qualite` ;
comparaison des pages ; section « Après » dans `docs/audit-qualite.md` (§8) ; guide à jour ; §4 regroupé par compte et par
écran avec le mode de rejeu de chaque ligne.

**`npm run check`** : `tsc` OK ; ESLint **0 erreur, 17 avertissements** (tous justifiés, liste en `audit-qualite.md` §8.7) ;
Knip **0** ; Vitest **1 395 verts** (109 fichiers, les 5 tests d'intégration exécutés : aucun `IGNORÉ`) ; `next build` OK,
28 routes. **Directives** : 10 commentaires en `src/` (3 `eslint-disable-next-line` et 1 `@ts-expect-error` avec leur raison après
`--`, 1 `eslint-disable` de fichier pour React Three Fiber avec sa raison, 5 `/*turbopackIgnore: true*/`, une directive de
Turbopack dont la syntaxe ne peut pas porter de raison). `docs/exceptions-outillage.md` ne déclarait pas les
`globalIgnores` d'ESLint : déclarés, dont **quatorze entrées sans effet** (résidu du gabarit HeroUI) à retirer avec
l'accord du mainteneur.

**Comparaison des pages.** Matrice de recherche sur chaque `page.tsx`, `ClientPage.tsx` et `*Client.tsx` (enveloppe, titre,
état vide, `<h1>`, `<main>`, `useTransition`, `result.error`, `confirm`, `useEffect`), puis lecture des pages qui s'écartent
de la matrice. **Aucun écart non documenté dans les pages** : les pages du chef et de l'admin passent par `PageEnveloppe`,
`PageEntete` et `EtatVide` ; suivi, évaluations, validations et dossiers délèguent à des composants qui le font ;
`RevisionClient` (`<h1>` à la main) et le tableau de bord du chef (écran de hauteur fixe) sont des écarts déjà décidés ;
les `router.refresh()` après une action sont ceux de l'ADR-0007 ; chaque page appelle `exigerRole` (rôle restreint) ou
`ouvrirSession` (tous les rôles). **Un écart non documenté trouvé** : un **septième** bouton vert écrit à la main,
`NotificationDrawer.tsx:54` (la cloche ronde) ; inscrit au guide §1 avec les six autres, sans correction (changement
d'écran, décision du mainteneur du 13/12/2026).

**Relecture.** `relecteur-qualite` en trois tranches parallèles (lib, services, actions, config, types ; components ; app),
chacune lue en entier. **0 GRAVE, aucune faille de droits** (toutes les pages et actions ont leur garde, les écritures
passent par leurs modules propriétaires, aucun composant client n'importe un service ni Prisma par valeur). **20 MOYEN**,
dont un **vrai trou du serveur** (M1) ; un nombre plus grand de MINEUR (cités plus bas par thème). Aucun n'est un
constat de régression de la branche ; ceux que les relecteurs ont comparés à `main` y existaient déjà (M1 vérifié ici).

### Les 20 MOYEN, avec ma recommandation

*Recommandé avant la mise en ligne* (un comportement faux, ou un garde-fou absent) :

| # | Où | Constat | Correction proposée |
| --- | --- | --- | --- |
| M1 | `services/validation-justification.service.ts:115-136`, `services/discussion.service.ts:180-195` | **Le serveur ne vérifie que « pas déjà `VALIDEE` ».** Un évaluateur peut valider une justification `BROUILLON` (le chef l'avait retirée : fenêtre restée ouverte, ancien lien d'email) ou `AUTO_VALIDEE` (une compétence d'Étape 2 repasse en `VALIDEE`, donc `estJustificationValidante` ne la compte plus et le dossier redevient incomplet) ; un message d'évaluateur sur un `BROUILLON` le passe en `DEMANDE_PRECISION` et prévient le chef. Aucun test. **Vérifié dans le code, présent sur `main`** (`statut === "VALIDEE"` seul). | refuser quand `!STATUTS_EN_ATTENTE.includes(statut)` (le prédicat existe, `annulation-justification.service.ts` s'en sert) ; test de refus par statut (`BROUILLON`, `AUTO_VALIDEE`, `VALIDEE`) qui compare le motif à une constante ; test d'abord (règle 2) |
| M2 | `components/application/referent/ValidationFinaleButton.tsx:34-47`, `admin/etapes/_components/PanneauEcusson.tsx:21-43`, `admin/assignations/_components/AssignationModal.tsx:62-83` | `isLoading` / `isPending` posés à la main, sans `try/finally` : si l'appel de l'action est rejeté (réseau, déploiement décalé), le bouton tourne ou la case reste bloquée ; `AssignationModal` n'annule pas non plus son état optimiste. | `useTransition` + `startTransition(async () => …)` comme `ProgressionPlateforme.tsx` |
| M3 | `components/application/accueil/AccueilModal.tsx:70-73` | `passer()` ignore le résultat de `passerAccueil` : en cas d'échec la fenêtre se ferme sans rien dire et revient à la connexion suivante. | lire `result.success`, afficher `result.error` comme `terminer()` |
| M4 | `components/suivi/MarquerRemisModal.tsx:35-40` | modale montée en permanence : la remise suivante s'ouvre **pré-remplie** (nom, date, mode) et `remiseId` est figé au montage. | `useOuvertureModal` + `key={modale.cle}` dans `ARemettre` |
| M5 | `src/actions/{etape,suivi,profil,notification,dashboard}/*` (six fichiers) | **aucun test d'action** : les gardes `ROLES_ENCADRANT` (`validerEtape2`, `validerEtape3`, `validerJalon`) et `ROLES_GESTION_REMISES` (trois actions de remise) ne sont verrouillées par aucun test de refus. | un `.test.ts` par fichier sur le modèle de `discussion.actions.test.ts` |
| M6 | `services/referent.service.test.ts` (six cas), `accueil.service.test.ts:142` | six tests de refus de `chargerDossier` ne vérifient que `success === false` ; `MESSAGE_DOSSIER_INACCESSIBLE` n'est pas exporté ; deux refus de `justification.service.ts` (`TEXTE_OBLIGATOIRE`, compétence d'Étape 3 vide) n'ont aucun test. | exporter les messages, comparer le motif, ajouter les deux tests |
| M7 | `lib/wordpress-auth.ts:164-166` | `lireSessionWp` transforme toute panne réseau en « anonyme », **sans journal** : une panne de WordPress ressemble à une session absente (redirection vers la connexion, aucune trace). | `console.error` avec contexte ; test « `fetch` lève » |
| H1 (hors liste, trouvé au rejeu) | `components/ui/button.tsx` (le bouton partagé), `components/admin/FormModal.tsx` | « Annuler » d'une fenêtre à formulaire était un **bouton d'envoi** (le `Button` partagé n'avait pas de `type`, `FormModal` est le seul `<form>` de l'app) : modifier un champ puis « Annuler » **enregistrait** (« Modifier l'Étape » : la mise à jour partait ; « Remise d'écussons » : deux remises créées au rejeu). Présent sur `main`. | **Corrigé, commit `ff27eaf`, validé par le mainteneur le 15/12/2026** : `type="button"` par défaut, `"submit"` seulement quand on le demande ; test d'abord (`button.test.ts`), rejoué à l'écran en bloquant les appels serveur |

*À décider, de préférence après la mise en ligne* (règle écrite deux fois, couleurs ou noms, sans effet visible ou déjà
« à décider ») :

| # | Où | Constat |
| --- | --- | --- |
| M8 | `components/analyse/ClassementGroupes.tsx:25` | `useMemo` autour d'un filtre et d'un tri (guide §3.3 et §5, le React Compiler est désactivé). Le retirer change l'identité de `data` à chaque rendu et peut relancer l'animation du graphique : à vérifier à l'écran. |
| M9 | `ClassementGroupes.tsx`, `FiltresBar.tsx`, `ui/filtre-segmente.tsx` | le sélecteur à boutons existe en trois copies ; `FiltreSegmente` n'a pas d'`aria-label` (rendu un peu différent : `flex-wrap`, `w-fit`). |
| M10 | `components/discussion/MessageComposer.tsx:109-143` | « joindre », « envoyer » (boutons icône) et le champ de message sans nom accessible. **Inscrit au guide §1.** |
| M11 | `JournalTable`, `ARemettre`, `EnAttente`, `AdminDataTable` | quatre champs de recherche identiques, sans `label` ni `aria-label` ; à extraire en un composant. **Inscrit au guide §1.** |
| M12 | `admin/_actions/etape.actions.ts:19-20`, `schemas.ts:9` | le schéma du serveur est **plus lâche** que celui du client (description vide et `ordre` quelconque acceptés) ; dans l'autre sens le client n'a aucun `max`. Aucune faille (admin seulement). |
| M13 | `(compte)/profil/page.tsx:28-34` | la page passe tout l'objet de `ouvrirSession()` à un composant client qui n'en affiche que cinq champs (§4). **Vérifié : c'est la liste blanche `sessionDe` et les données de la personne elle-même, aucune fuite** ; à resserrer pour la règle. |
| M14 | `(dashboard)/_component/contentAction/panels/JustificationModal.tsx:64,77-84` | `handleSubmit` recopie la règle de `peutSoumettre` (`texteRequis` seul au lieu de `texteObligatoire`) et retape le retour en brouillon ; le bouton est de toute façon désactivé par `peutSoumettre`. |
| M15 | `(dashboard)/formation/ClientPage.tsx`, `admin/formations/ClientPage.tsx`, `signaler-un-bug/ClientPage.tsx` | couleurs hexadécimales écrites à la main (`#2f4a35`, `#E06511` ×5, beiges) alors que les tokens existent ; le bouton « Accéder » du chef n'est client que pour ses `onMouseEnter`. |
| M16 | `lib/navigation-par-role.ts:42-60`, `lib/espaces-suivi.ts:3-13` | adresses de destination d'un menu retapées dans `lib/` (guide §4). **Inscrit au guide §1.** |
| M17 | `lib/groupes.ts`, `lib/suivi.ts` | « Sans groupe, en dernier » écrit deux fois, deux constantes `SANS_GROUPE` de valeurs différentes. |
| M18 | `lib/suivi.ts:187`, `lib/links.ts:23`, `JournalTable.tsx:218` | « quel espace ouvre la discussion d'une étape » décidé à trois endroits, par deux critères (type, niveau). |
| M19 | `lib/a11y.ts` (`clickable`), `NotificationPanel.tsx:123`, `AssignationModal.tsx:117` | un `div` / `li` cliquable qui contient un `Button` ou une `Checkbox` : contrôle interactif imbriqué. **Inscrit au guide §1.** |
| M20 | `DiscussionThread.tsx:60-64` (et `CarteObjectifRevise.tsx:29`) | `peutRetirer` recopie la règle « annulable » côté navigateur, comme `peutAnnulerCompetence` ; `aUnFil` y est défini une seconde fois sans le cas `BROUILLON`. **Inscrit au guide §1.** |

**MINEUR, par thème** (le détail est dans les rapports de la séance ; aucun n'est bloquant) : chaînes d'enum retapées
(`"APP"`, `"JALON"`, `"ETAPE3"`, `z.enum([...])`) ; messages standard d'action retapés (`"Non autorisé"` ×22, `"Données
invalides"` ×24, `"Erreur serveur"` ×14, `"Non authentifié"` ×5) au lieu de constantes de `lib/` ; `useMemo` sans raison
(`ProgressionPlateforme`, `ClassementChart`) ; `ouvrirSession()` appelée hors du `try` dans `notification.actions.ts` et
« tout utilisateur connecté » écrit de deux façons (`authorizeRole("CHEF", ...ROLES_ENCADRANT)` ou `ouvrirSession()`) ;
`tls.rejectUnauthorized: false` de `email.service.ts` sans raison écrite ; langue mélangée (`thread`/`fil`,
`isAssigned`/`estAssigne`) ; `export const metadata` absent de presque toutes les pages ; exports que Knip ne voit pas (lus seulement par un test) ;
`type: string` au lieu de `TypeEtape` dans `parcours.ts` ; `"Close menu"` et autres textes en anglais ; `ProfilForm` : espace
manquant avant le lien « Modifier sur WordPress » (rendu « WordPress.Modifier ») ; `createEtape` annonce un échec alors que
l'étape existe quand seule l'icône échoue ; `progression/page.tsx` sans `EtatVide` pour une liste vide ; `color.ts` et
`csv.ts` sans test propre ; fichiers `contentAction.tsx` / `tabsContentAction.tsx` en `camelCase`.

**Règles proposées au guide, à décider** (rien n'est écrit : le guide ne s'allonge pas sans ton accord) : (1) un test de
refus par fichier d'actions ; (2) une action lit la session **dans** le `try` et relance les redirections
(`unstable_rethrow`) ; (3) une écriture qui change un statut vérifie le **statut de départ** attendu (M1) ; (4) le schéma
client dérive du schéma serveur ; (5) un message de refus d'action est une constante de `lib/` ; (6) deux règles
vérifiables par un outil : `no-restricted-syntax` sur les chaînes d'enum retapées et sur les couleurs `[#xxxxxx]` ;
(7) chaque `page.tsx` exporte `metadata` (avec un test qui lit les sources) ou la règle est retirée.

**Écarts d'outillage relevés.** (a) Le seuil de longueur de fonction ne couvrait ni un `.ts` de `components/` ni un Route
Handler, (b) quatorze entrées de `globalIgnores` n'avaient aucun effet, (c) `SMTP_HOST` est **vide** dans le `.env` local
(aucun courriel ne part en développement) alors que `fonctionnalites.md` le disait défini : **les trois sont traités le
15/12/2026** (voir « Suite du 15/12/2026 »). (d) Le §3 de ce plan décide d'activer le React Compiler **après** le refacto : il
ne l'est pas, et deux composants que `watch()` empêche de compiler (`ObjectifModal`, `FormationModal` ; `UserModal`, le
troisième de la phase 0, ne l'est plus) restent à revoir à ce moment-là.

### Suite du 15/12/2026 — décisions du mainteneur appliquées

Décisions reçues le 15/12/2026 : corriger M1 à M7 avant la mise en ligne (un test qui échoue d'abord), ranger M8 à M20 dans
`docs/ameliorations-ergonomie.md`, retirer les quatorze `globalIgnores` sans effet, étendre le seuil de longueur de
fonction, n'écrire au guide que les règles liées à M1–M7, corriger la phrase sur `SMTP_HOST`, puis rejouer les cases 🟢 et 🟡
(accord d'écrire dans la base locale à trois conditions : base locale vérifiée, retour à l'état initial préparé avant,
tout rétabli à la fin). **Tout est fait** ; le rejeu est au §4.

**M1 à M7, chacun prouvé avant d'être corrigé.**

- **M1** (le serveur ne vérifie pas le statut de départ). Quatre tests rouges d'abord : valider une justification `BROUILLON`,
  valider une `AUTO_VALIDEE`, repasser en `VALIDEE` une compétence auto-validée de l'Étape 2, message d'évaluateur sur un
  `BROUILLON` (qui le repassait en `DEMANDE_PRECISION`). Correction : `lib/statut-de-depart.ts` (`refusDeStatutDeDepart`,
  `messageDejaValidee`, `messageNonSoumise`, + `.test.ts`) appelé par `validerJustification` et par `refusDEcriture` ;
  le chef propriétaire écrit toujours dans son fil. **Interprétation à confirmer** : « qui n'est pas `SOUMISE` » est lu
  « qui n'est pas **en attente** » (`STATUTS_EN_ATTENTE` : `SOUMISE` et `DEMANDE_PRECISION`) ; un évaluateur peut donc
  toujours valider une justification où il a demandé une précision (comportement d'avant, conservé).
- **M2** (trois boutons figés si l'appel d'action est rejeté). Pas de jsdom (règle 9) : rouge **à l'écran**, en bloquant
  l'appel serveur (`ValidationFinaleButton` : bouton en `data-loading` et désactivé ; `PanneauEcusson` : « Enregistrement... »
  sans fin ; `AssignationModal` : case cochée à tort, ni retour ni message). Correction par `useTransition`, comme
  `ProgressionPlateforme` ; vert : l'appel rejeté mène à la page « Une erreur est survenue » avec « Réessayer » (React 19 remonte
  l'erreur d'une action asynchrone à la frontière d'erreur) ; un refus du serveur (réponse falsifiée) annule la case et affiche
  le message dans la fenêtre.
- **M3** (`passer()` ignore l'échec). Rouge à l'écran avec une réponse `{ success: false }` synthétique (la fenêtre se ferme,
  rien n'est dit) ; vert : elle reste ouverte et affiche « Erreur serveur ».
- **M4** (modale de remise pré-remplie). Rouge à l'écran (le nom précédent revient) ; correction `useOuvertureModal` et
  `key={modale.cle}` dans `ARemettre` ; vert : champs remis à zéro.
- **M5** (six fichiers d'actions sans test). `etape`, `suivi/remise`, `profil/accueil`, `profil/progression`,
  `notification`, `dashboard/justification` : rôle refusé (par rôle), session absente, données invalides, ni service ni
  revalidation en cas de refus, identifiant de la session passé au service, panne du service. Ils passent tout de suite
  (le code était juste, il n'était pas verrouillé) : **mutation vérifiée** sur quatre gardes (rôle de `validerEtape2`,
  `ROLES_GESTION_REMISES`, `markAllAsRead`, `chefId` de l'annulation), chacune fait échouer le test.
- **M6** (refus sans motif). `MESSAGE_DOSSIER_INACCESSIBLE`, `MESSAGE_GROUPE_INCONNU`, `MESSAGE_TEXTE_OBLIGATOIRE` et
  `MESSAGE_COMPETENCE_A_DECRIRE` exportés et comparés ; deux tests ajoutés (texte obligatoire vide, compétence d'Étape 3
  vide), rouges tant que les constantes n'étaient pas exportées.
- **M7** (panne de WordPress prise pour une session absente). Deux tests rouges (exception, réponse ≥ 500) ; `lireSessionWp`
  journalise puis répond « anonyme » ; un troisième garde le silence pour une session simplement absente ou expirée.

**Trouvé en rejeu, hors liste, corrigé : « Annuler » envoyait le formulaire.** Le `Button` partagé n'avait pas de `type` : dans
le seul `<form>` de l'app (`FormModal`), « Annuler » était un bouton d'envoi. Dans « Modifier l'Étape », modifier un champ puis
« Annuler » faisait partir la mise à jour (constaté en bloquant les appels serveur) ; dans « Remise d'écussons », mes deux clics
sur « Annuler » ont créé deux remises. **Présent sur `main`.** Test rouge d'abord (`button.test.ts`), puis `type="button"` par
défaut ; rejoué à l'écran : « Annuler » ne fait aucun appel, « Mettre à jour » en fait un. C'est un commit à part (`ff27eaf`), **validé par le mainteneur le 15/12/2026 : on le garde** ; il figure au tableau des corrections ci-dessus (ligne H1).

**Outillage et docs.** (1) Les quatorze `globalIgnores` sans effet sont **retirés** d'`eslint.config.mjs` (ESLint rend les
mêmes 17 avertissements) et leur ligne de `docs/exceptions-outillage.md`. (2) `max-lines-per-function` couvre maintenant
`src/app/**/route.ts` et `src/components/**/*.ts` : **trois avertissements nouveaux**, `useDiscussionThread` (172 lignes) et
son effet de rechargement (61), et le `GET` de `api/files/[id]/route.ts` (61) ; inscrits au guide §1, « à découper après la mise
en ligne » (le `GET` d'abord avec un test par réponse). (3) Guide : trois règles fusionnées dans des puces existantes (§3.5
la panne de session, §5 « Tests » un test par fichier d'actions et le statut de départ d'une écriture) ; les autres règles
sont dans `docs/ameliorations-ergonomie.md`. (4) `fonctionnalites.md` et `tests-navigateur.md` disent que `SMTP_HOST` est vide en
local. (5) M8 à M20, les deux fonctions à découper et les règles proposées : `docs/ameliorations-ergonomie.md`, section « Après
la mise en ligne ». (6) `fonctionnalites.md` §6 : un bloc « Revue finale » de cases à constater à la main.

**Chiffres.** `npm run check` : `tsc` OK ; ESLint **0 erreur, 20 avertissements** (17 d'avant, justifiés, plus les 3 ci-dessus) ;
Knip 0 ; Vitest **1 527 verts** (116 fichiers) **dont les 5 d'intégration** (la base locale était démarrée) ; `next build` OK,
28 routes. 

**Relecture des corrections (`relecteur-qualite`)** : aucun GRAVE, aucun trou de droits. **Deux MOYEN, traités.** (1) Rien ne verrouillait
que le chef écrit toujours dans le fil de sa justification `BROUILLON`, ni qu'un évaluateur qui écrit sur une justification
validée lit toujours « fil clôturé » : deux tests ajoutés, mutation vérifiée (la règle appliquée à tout le monde fait échouer le
premier). (2) Les tests d'action ne vérifiaient que « `revalidatePath` a été appelé » : ils comparent maintenant aux écrans de
l'écriture attendue (`test/ecrans-revalides.ts`, `verifierRevalidation`), mutation vérifiée sur deux clés. **MINEUR traités** :
fixtures de refus remplacées par les vraies constantes (`MESSAGE_DOSSIER_INCOMPLET`, `MESSAGE_JALON_INTROUVABLE`,
`MESSAGE_ECUSSONS_PLUS_A_REMETTRE`, `MESSAGE_REMISE_INTROUVABLE`, `MESSAGE_GROUPE_INCONNU`, `MESSAGE_RETOUR_EN_ARRIERE_REFUSE`,
`MESSAGE_PLATEFORME_INJOIGNABLE`) ; `justification.service` appelle `messageDejaValidee` ; la ligne irréaliste « `AUTO_VALIDEE`
d'une réalisation » est retirée ; le verrou global de `AssignationModal` (toutes les cases se grisent pendant un appel) est
inscrit à la case de `fonctionnalites.md` ; guide §5 et §6 corrigés (les `_actions/` de l'admin n'ont qu'un test de droits, la
limite du seuil est de nouveau nommée). Vérifié par le relecteur : aucun autre `<form>` ni `Button` ne dépend du type « submit » par
défaut.

**Deuxième série de décisions, 15/12/2026.** (1) Lecture de M1 confirmée : `SOUMISE` et `DEMANDE_PRECISION` restent validables. (2) Le
correctif de « Annuler » (`ff27eaf`) est **gardé** ; il figure au tableau des corrections (ligne H1). (3) A3 comparé à `main` : la
grille démarre déjà sur « Étape 2 » sans tenir compte de l'étape visée (`niveauChoisi`), **ce n'est pas une régression** ; rangé
dans `docs/ameliorations-ergonomie.md`, « Après la mise en ligne ». (4) **B3, F2 et B7 rejoués** avec son accord, même méthode
(`DATABASE_URL` locale vérifiée, instantané, retour à l'état initial) : conformes, voir le §4 ; la base est rétablie à l'identique,
l'encadrant est remis en `COMMISSION_FORMATION` avec ses 3 assignations, le serveur de développement est arrêté. (5) Le mainteneur
fait lui-même **X1, X2, X3, A2 et F3/E2** avec le compte chef de test ; **A4, X6 et X7** se feront après la mise en ligne ; **X4 et
X5** sont dans `docs/ameliorations-ergonomie.md`, « Après la mise en ligne ».
