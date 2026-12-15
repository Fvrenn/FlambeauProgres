# Audit qualité — situation de départ et après

Phase 0 du refacto qualité (`docs/prompts-refacto.md`). Les sections 1 à 7 figent l'état du code **avant**
tout refacto, pour pouvoir mesurer l'écart à la fin ; la section 8 (« Après », phase 3) reprend les mêmes indicateurs.

- Branche : `refacto/qualite`, créée depuis `main` au commit `538b01f` (« fix : v1.5.3 »).
- Date de l'audit : 29 novembre 2026.
- Versions : Next 16.3.6, React 19, Prisma 6.19.3, Zod 4.1.12, Vitest 4.1.11, ESLint 9.38.
- Le travail en cours sur la chemise 3D (célébration des barettes, aperçus de l'étape 3) a été
  sorti de cette branche vers `feature/chemise-3d` (commit `a3e8dcb`, créé depuis `main`) : il
  n'entre pas dans le refacto et sera terminé à part. **Tous les chiffres ci-dessous sont mesurés
  sans lui.**

> Aucune erreur du code de l'app n'a été corrigée dans cette phase : elle met l'outillage en place
> et constate. Le plan de traitement est écrit en phase 1 (`docs/refacto-qualite.md`).

---

## 1. Fichiers de référence du guide (§1)

Les 33 fichiers cités au §1 de `GUIDE-CODE-PROPRE.md` existent tous, à leur emplacement indiqué.
Aucun n'a bougé, le tableau du §1 n'a pas besoin d'être corrigé.

---

## 2. Outillage mis en place

| Règle du guide (§6) | Outil installé | Niveau | État de départ |
| --- | --- | --- | --- |
| Typage strict, pas de `any` | `tsc --noEmit` (`strict` déjà actif) + `@typescript-eslint/no-explicit-any` | erreur | **0** |
| Règles des hooks + React Compiler | `eslint-plugin-react-hooks` **7.1.1** (`configs.flat.recommended`) | erreur / warning | **16** |
| Directive sans raison après `--` | `@eslint-community/eslint-plugin-eslint-comments` 4.8.1 (`require-description`) | erreur | **3** |
| Idem pour `@ts-expect-error` | `@typescript-eslint/ban-ts-comment` (`allow-with-description`) | erreur | **0** |
| `TODO` / `FIXME` | `no-warning-comments` | erreur | **0** |
| `console.log` | `no-console` (autorise `warn`, `error`) | erreur | **0** |
| `alert()` / `confirm()` | `no-alert` | erreur | **0** |
| Composant client qui importe un service ou Prisma | `import "server-only"` dans les 23 fichiers du §5 | build en échec | build OK |
| Page ou action qui importe `@/lib/prisma` | `no-restricted-imports` sur `src/app/**` et `src/actions/**` | erreur | **0** |
| Signaux d'alerte (§3.4) | `max-lines` 250, `max-params` 3, `max-lines-per-function` 30 (`lib/`, `services/`, `actions/`) et 150 (`.tsx`) | warning | **92** |
| Code mort | Knip 6.49 (`knip.json`) | erreur | **7** |
| Forme du code | Prettier + ESLint | auto | **1** |

### Détail des changements d'outillage

- **`eslint-plugin-react-hooks` 5.2.0 → 7.1.1.** La 5.2 n'expose que `rules-of-hooks` et
  `exhaustive-deps` ; les règles du React Compiler demandées au §6 n'arrivent qu'en v6+. Le preset
  est appelé par sa forme plate documentée dans le README de la version installée
  (`reactHooks.configs.flat.recommended`), à la place de `compat.extends("plugin:react-hooks/recommended")`.
- **`@next/eslint-plugin-next` 15.3.4 → 16.3.6**, épinglé à la version exacte de Next installée
  (`--save-exact`) pour que les deux ne divergent plus ; le preset plat `configs.recommended`
  remplace la forme eslintrc. Vérifié avant d'épingler : les presets `recommended` de 16.3.6 et de
  16.4.6 (la dernière) contiennent **exactement les mêmes 22 règles**, donc l'alignement ne coûte
  aucune règle.
- **`no-console` passe de `warn` à `error`** (§6). Aucun `console.log` dans le code, donc sans effet
  immédiat. L'exception `prisma/**` et `scripts/**` existante est conservée.
- **`server-only`** installé en dépendance : Next intercepte l'import sans le paquet, mais l'avoir
  évite que Knip le signale comme dépendance non déclarée
  (`node_modules/next/dist/docs/01-app/02-guides/data-security.md`).
- **Vitest** : `server-only` est aliasé vers `test/server-only-stub.ts` (module vide) dans
  `vitest.config.ts`, sinon le vrai paquet lève hors contexte React Server Components et les 20
  tests de service échouent.
- **Seuils désactivés sur les `*.test.ts`** : `max-lines` et `max-lines-per-function` comptent les
  blocs `describe` comme des fonctions, ce qui ferait avertir tous les fichiers de test sans que
  cela dise quoi que ce soit sur leur qualité.
- **`max-lines` désactivé sur le seul `prisma/seed.ts`** (1 332 lignes) : c'est un jeu de données,
  le découper n'apporterait rien et le warning polluerait chaque `npm run check`. L'exemption est
  volontairement limitée à ce fichier, pas à tout `prisma/`.
- **Knip — `ignoreDependencies`** : deux dépendances sont utilisées mais invisibles pour Knip, donc
  déclarées pour que son verdict reste fiable. `@gltf-transform/cli` est appelé depuis
  `scripts/optimize-glb.sh` (un script shell, que Knip ne lit pas) — raison notée dans
  `docs/chemise.md`. `@react-types/shared` est utilisé par un `declare module` dans
  `src/app/providers.tsx` : une augmentation de types ne compte pas comme un import pour Knip, mais
  la dépendance est nécessaire au typecheck.
- **Scripts** : `typecheck` (`tsc --noEmit`) et `check` ajoutés ; le script `lint` existant n'a pas
  été touché.

`npm run check` = `typecheck` → `eslint .` → `knip` → `vitest run` → `next build`.

Les exceptions ci-dessus (ESLint, Knip, Vitest) sont récapitulées de façon durable au §6 de
`GUIDE-CODE-PROPRE.md`, « Exceptions déclarées » : c'est là qu'il faut les tenir à jour, ce document
n'étant qu'un état des lieux daté.

### État de `npm run check` au départ

| Étape | Résultat |
| --- | --- |
| `tsc --noEmit` | ✅ 0 erreur |
| `eslint .` | ❌ **19 erreurs**, 96 warnings, sur 58 fichiers |
| `knip` | ❌ **7 signalements** (3 exports, 4 types) |
| `vitest run` | ✅ 378 tests, 39 fichiers, tous verts |
| `next build` | ✅ 29 routes construites |

**`npm run check` ne passe donc pas** : il s'arrête sur ESLint. C'est le point de départ attendu —
les 19 erreurs sont dans le code de l'app et se traitent zone par zone (phase 2).

---

## 3. Volume de code

`src/` : **245 fichiers**, **25 633 lignes** (dont 5 756 de tests et 211 générées dans
`lib/icons.generated.ts`), soit ~19 700 lignes de code applicatif. Les 23 fichiers qui reçoivent
`import "server-only"` comptent 2 lignes de plus qu'avant la phase 0 ; aucun ne franchit le seuil de
250 lignes de ce seul fait (`lib/wordpress-auth.ts` était déjà à 251).

| Dossier | Fichiers | Lignes |
| --- | --- | --- |
| `app/` | 76 | 6 793 |
| `components/` | 61 | 6 355 |
| `services/` | 37 | 6 109 |
| `lib/` | 56 | 5 381 |
| `actions/` | 9 | 724 |
| `config/` | 3 | 157 |
| `types/` | 1 | 60 |

### Les 15 plus gros fichiers (hors tests et généré)

| Lignes | Fichier |
| --- | --- |
| 430 | `services/discussion.service.ts` |
| 380 | `app/(app)/admin/etapes/_components/EtapeModal.tsx` |
| 371 | `app/(app)/(dashboard)/_component/contentAction/panels/ObjectifModal.tsx` |
| 370 | `components/application/sidebar/ContextSwitcher.tsx` |
| 365 | `services/notification.service.ts` |
| 353 | `components/application/accueil/AccueilModal.tsx` |
| 352 | `app/(app)/(dashboard)/_component/contentChemise/chemiseModel.tsx` |
| 343 | `services/wp-progression.service.ts` |
| 339 | `components/application/sidebar/sidebar.tsx` |
| 314 | `services/etape.service.ts` |
| 310 | `app/(app)/(dashboard)/_component/contentChemise/contentChemise.tsx` |
| 301 | `components/suivi/EnAttente.tsx` |
| 279 | `app/(app)/(dashboard)/_component/contentChemise/GrilleBadges.tsx` |
| 269 | `services/justification.service.ts` |
| 253 | `lib/wordpress-auth.ts` |

Ces 15 fichiers sont exactement ceux qui dépassent le seuil de 250 lignes. `prisma/seed.ts`
(1 332 lignes) est exempté volontairement (voir §2).

### Les 15 plus longues fonctions

74 fonctions dépassent leur seuil (30 lignes dans `lib/` / `services/` / `actions/`, 150 dans les
`.tsx`).

| Lignes | Fonction | Fichier |
| --- | --- | --- |
| 326 | `ObjectifModal` | `(dashboard)/_component/contentAction/panels/ObjectifModal.tsx:46` |
| 310 | `EtapeModal` | `admin/etapes/_components/EtapeModal.tsx:71` |
| 274 | `ContextSwitcher` | `components/application/sidebar/ContextSwitcher.tsx:97` |
| 271 | (anonyme) | `components/application/sidebar/sidebar.tsx:64` |
| 235 | `ContentChemise` | `(dashboard)/_component/contentChemise/contentChemise.tsx:76` |
| 210 | `EnAttente` | `components/suivi/EnAttente.tsx:76` |
| 203 | `EtapeDetailClientPage` | `admin/etapes/[id]/ClientPage.tsx:32` |
| 192 | `JournalTable` | `components/analyse/JournalTable.tsx:57` |
| 188 | `DashboardClient` | `(dashboard)/_component/DashboardClient.tsx:41` |
| 182 | `EtapesClientPage` | `admin/etapes/ClientPage.tsx:27` |
| 180 | `AdminDataTable` | `components/admin/AdminDataTable.tsx:33` |
| 174 | `ARemettre` | `components/suivi/ARemettre.tsx:58` |
| 172 | (anonyme) | `(dashboard)/_component/contentAction/panels/ObjectifModal.tsx:195` |
| 172 | `AccueilModal` | `components/application/accueil/AccueilModal.tsx:37` |
| 160 | `UsersClientPage` | `admin/users/ClientPage.tsx:29` |

### `max-params` (3 fonctions)

`lib/auth-guards.ts:75` (`referentSuitEtape`, 4), `services/wp-progression.service.ts:170`
(`envoyerValidationsManquantes`, 4) et `:214` (`synchroniserSiNecessaire`, 4).

---

## 4. Écarts au guide relevés en parcourant le code

### 4.1 `useEffect` utilisés pour ce qui n'est pas une synchronisation externe (§5) — 13 erreurs

`react-hooks/set-state-in-effect` : un effet qui fait un `setState` à partir de props ou d'un autre
state. C'est l'écart le plus répandu et le plus facile à mal refactorer, donc à traiter zone par zone.

| Fichier | Ligne(s) |
| --- | --- |
| `(dashboard)/_component/DashboardClient.tsx` | 77, 102, 113 |
| `(dashboard)/_component/contentAction/panels/ObjectifModal.tsx` | 65 |
| `(dashboard)/_component/contentAction/panels/ObjectifPanel.tsx` | 44 |
| `(dashboard)/_component/contentChemise/contentChemise.tsx` | 133 |
| `(compte)/signaler-un-bug/ClientPage.tsx` | 82 |
| `admin/assignations/_components/AssignationModal.tsx` | 50 |
| `admin/etapes/_components/EtapeModal.tsx` | 106 |
| `components/analyse/JournalTable.tsx` | 125 |
| `components/application/referent/ReferentDashboardClient.tsx` | 70 |
| `components/discussion/useDiscussionThread.ts` | 84 |
| `components/suivi/EnAttente.tsx` | 110 |

Les quatre modales d'admin (`AssignationModal`, `EtapeModal`, `ObjectifModal`, `UserModal`,
`FormationModal`) font toutes le même effet « réinitialiser le formulaire quand la modale s'ouvre ».
Le guide (§5) répond à ce cas par une `key` sur le composant : c'est **une seule correction à faire
une fois** dans `FormModal` / `useSoumissionModal`, pas cinq.

### 4.2 Autres erreurs React (3)

- `react-hooks/use-memo` (1) : `chemiseModel.tsx:302` — premier argument de `useMemo` qui n'est pas
  une fonction inline.
- `react-hooks/immutability` (1) : `components/discussion/MessageList.tsx:77` — la variable
  `lastDay` est réassignée après le rendu.
- `react-hooks/refs` (1) : `components/discussion/useDiscussionThread.ts:55` — lecture d'une ref
  pendant le rendu.

### 4.3 Règle métier recopiée au lieu d'être appelée (§2)

> 🔴 **Priorité n° 1 de la zone 0 — c'est un point de sécurité, pas une question de style.**
> Quatre copies d'une garde d'accès, ce sont quatre endroits où une faute de copie ouvre un espace
> entier à un rôle qui n'y a pas droit, et quatre endroits à ne pas oublier quand un rôle change.
> À traiter avant tout le reste de la zone 0, et à vérifier avec les tests manuels de
> `docs/fonctionnalites.md` §6 (« Droits par rôle »).

**La garde de rôle est réécrite à la main dans les 4 layouts** alors que `exigerRole` existe
exactement pour ça (`lib/auth-guards.ts`) :

```
if (!user || !("role" in user) || !estAdmin(user.role)) redirect("/");
```

- `app/(app)/(referent)/layout.tsx:14` (`estReferent`)
- `app/(app)/admin/layout.tsx:14` (`estAdmin`)
- `app/(app)/commission/layout.tsx:14` (`accedeEspaceCommission`)
- `app/(app)/coordination/layout.tsx:14` (`accedeEspaceCoordination`)

La même construction `"role" in user` ressort aussi dans `(dashboard)/page.tsx:49`,
`app/(app)/layout.tsx:24` et `api/files/[id]/route.ts:31`. Le test `"role" in user` trahit un type
`SessionUser` trop flou : c'est lui qu'il faut resserrer (`types/index.ts`), sinon chaque nouvel
appel recopiera la garde.

### 4.4 Logique métier dans un composant client (§3.4)

`(dashboard)/_component/contentAction/panels/ObjectifModal.tsx:118-123` recalcule côté client le
statut qu'aura la justification (`AUTO_VALIDEE` vs `SOUMISE`, `valideeAt`, `soumiseAt`) pour la mise
à jour optimiste. La règle est donc écrite deux fois : ici et dans le service. Le composant réutilise
bien `competenceSoumiseAEvaluation` (§2 respecté sur le prédicat), mais pas la construction du
statut. À extraire en fonction pure partagée dans `lib/`.

### 4.5 Les pages ne se ressemblent pas (§4, dernier point)

Il n'existe **aucune enveloppe de page partagée**. Chaque page ouvre son propre `<div>` et pose son
titre à la main, avec une typographie différente à chaque fois :

| Page | Balise et classes du titre |
| --- | --- |
| `(dashboard)/page.tsx` | `<h4 className="text-3xl font-extrabold">` |
| `progression/page.tsx` | `<h4 className="text-3xl font-extrabold">` |
| `formation/page.tsx` | `<h4 className="text-3xl font-extrabold">` |
| `(compte)/profil/ClientPage.tsx` | `<h1 className="text-3xl font-bold">` |
| `(compte)/signaler-un-bug/ClientPage.tsx` | `<h1 className="text-3xl font-extrabold">` |
| `admin/*/ClientPage.tsx` (4 pages) | `<h1 className="text-2xl font-extrabold">` |
| `admin/dashboard/page.tsx` | `<h1 className="text-2xl font-extrabold">` |

Le `<h4>` utilisé comme titre de page est aussi un problème d'accessibilité (§5 « Accessibilité ») :
il n'y a pas de `<h1>` sur les trois pages du chef.

Dans le même esprit :

- **États vides écrits à la main dans 18 fichiers** (`Aucun…` / `Aucune…`), plus les blocs
  `<div className="flex h-full items-center justify-center"><p className="text-lg text-default-500">`
  répétés dans `referent/dashboard/page.tsx` (deux fois) et ailleurs. Seul `components/analyse/EmptyChart.tsx`
  est un composant.
- **Les 4 pages de liste d'admin** (`users`, `etapes`, `assignations`, `formations`) répètent la même
  structure : `useState(isModalOpen)` + titre + bouton « Nouveau » + `AdminDataTable` + modale.
  C'est le composant d'enveloppe manquant le plus évident.
- **`error.tsx` n'existe qu'à la racine** : aucun segment n'a sa frontière d'erreur, alors que le §3.5
  demande un `error.tsx` de segment pour l'inattendu. `loading.tsx` n'existe que dans `(dashboard)`
  et `(referent)`.

### 4.6 Incohérences de forme (§3.6)

- **Deux façons d'importer les Server Actions** : `@/actions/...` pour les actions partagées,
  mais chemins relatifs `../../_actions/...` pour celles de l'admin (6 fichiers).
- **Deux `ObjectifModal.tsx`** avec le même nom pour deux choses différentes
  (`admin/etapes/_components/` = édition d'un objectif par l'admin ;
  `(dashboard)/_component/contentAction/panels/` = soumission d'une justification par le chef).
  Ce ne sont pas des doublons, mais les noms prêtent à confusion.
- `next.config.ts:6` : `'standalone'` au lieu de `"standalone"` (seul écart Prettier du projet).

### 4.7 Directives sans raison (§3.1) — 3 erreurs

`(dashboard)/_component/DashboardClient.tsx:120`, `components/application/sidebar/sidebar.tsx:219`
et `:274`. Chacune doit recevoir son `-- <raison>`, ou disparaître si la règle désactivée n'a plus
lieu d'être.

### 4.8 Code mort signalé par Knip (7)

| Type | Élément | Emplacement |
| --- | --- | --- |
| export | `LIBELLE_SANS_GROUPE` | `lib/groupes.ts:3` |
| export | `libelleGroupe` | `lib/groupes.ts:11` |
| export | `DUREE_AFFICHAGE_NOTIFICATION_LUE_MS` | `services/notification.service.ts:30` |
| type | `BadgeARemettreLigne` | `components/suivi/ARemettre.tsx:29` |
| type | `LigneAttenteDatee` | `components/suivi/EnAttente.tsx:33` |
| type | `RemisePassee` | `components/suivi/Historique.tsx:17` |
| type | `GroupePlateforme` | `services/accueil.service.ts:14` |

Les deux devDependencies que Knip signalait au départ (`@gltf-transform/cli`,
`@react-types/shared`) sont en réalité utilisées : elles sont déclarées dans
`knip.json` → `ignoreDependencies`, avec la raison au §2. Les 7 signalements restants sont du vrai
code mort, à supprimer dans la zone du domaine concerné (ou dans la zone « finitions »).

### 4.9 Commentaires explicatifs

`no-warning-comments` ne trouve aucun `TODO` / `FIXME`, et le refacto de septembre 2026
(`docs/refacto-code-propre.md`) avait déjà passé les commentaires. Aucun écart systématique repéré
au §3.1 en dehors des 3 directives sans raison du 4.7.

---

## 5. Points de sécurité

### 5.1 Ce qui est correct

- **Toutes les pages et tous les layouts contrôlent le rôle.** Les trois pages sans garde apparente
  (`admin/page.tsx`, `commission/page.tsx`, `coordination/page.tsx`) sont de simples `redirect()`
  couverts par la garde de leur layout.
- **Toutes les Server Actions commencent par une garde** (`authorizeRole`, `exigerRole` ou
  `getUser()`) : 31 actions exportées, 0 sans garde.
- **Toute action qui reçoit des données les valide côté serveur avec Zod.** Les 5 actions sans
  `safeParse` (`getMyNotifications`, `getSignatureNotifications`, `markAllNotificationsAsRead`,
  `passerAccueil`, et la lecture de `discussion`) ne prennent aucun argument : il n'y a rien à
  valider.
- **Aucune page ni action n'importe `@/lib/prisma`** (la nouvelle règle `no-restricted-imports`
  passe sans erreur).
- `api/files/[id]/route.ts` vérifie la session **et** le droit d'accès à la justification.
- `api/etapes/icones/[fichier]/route.ts` est public **par choix** (icônes de badges, cache
  immuable), et le nom de fichier est contraint par `/^[a-z0-9-]+\.png$/` dans
  `EtapeIconeService.read` : pas de traversée de répertoire possible.

### 5.2 À traiter

1. **`select` Prisma non ciblé — 16 lectures** (§5 « `select` ciblé ») : `findMany` / `findUnique`
   sans `select`, ou avec `include` qui ramène toute la ligne. Les plus notables :
   `services/etape.service.ts:154` (`prisma.user.findUnique({ where: { id: chefId } })` → ligne
   `User` complète, email compris), `etape.service.ts:124`, `formation.service.ts:13`,
   `referent.service.ts:49/76/87/99`, `suivi-etape3.service.ts:23/50`,
   `justification.service.ts:59/218`, `notification.service.ts:55`, `analytics.service.ts:120`,
   `discussion.service.ts:421`, `lib/auth-guards.ts:85`.
   Pour chacune : vérifier si la donnée part vers un composant client. Dans
   `etape.service.ts:154` elle reste côté serveur (contrôle de validation), donc ce n'est pas une
   fuite — mais c'est à vérifier cas par cas, pas à supposer.
2. **La garde recopiée dans les 4 layouts** (4.3) est aussi un point de sécurité : quatre endroits
   où une erreur de copie ouvre un espace entier. Un seul appel `exigerRole` supprime le risque.
3. **`lib/auth-guards.ts` mélange deux responsabilités** (§2, §3.4) : les gardes de rôle pures
   (`authorizeRole`, `exigerRole`) et deux fonctions qui interrogent Prisma (`suitEtape`,
   `canAccessJustification`). Le contrôle d'accès qui a besoin de la base devrait vivre dans un
   service, pour que `auth-guards.ts` reste lisible d'un coup d'œil — c'est le fichier qu'on relit
   quand on doute d'un droit.
4. **`BUG_REPORT_EMAIL` (une adresse personnelle) en dur** dans `config/navigation.ts:13` : une
   adresse personnelle dans le dépôt. À passer en variable d'environnement (`.env.example` +
   `scripts/check-env.mjs`), comme le reste de la configuration (§4 « Configuration »).

---

## 6. React Compiler

**Il n'est pas activé** : `next.config.ts` ne contient pas `reactCompiler`. Rien n'a été changé.

Ce que l'activer impliquerait, d'après la doc livrée avec Next 16.3.6
(`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/reactCompiler.md`
et `turbopackRustReactCompiler.md`) :

- `npm install -D babel-plugin-react-compiler`, puis `reactCompiler: true` dans `next.config.ts`.
  Next n'applique le compilateur qu'aux fichiers concernés (JSX ou hooks) via une optimisation SWC,
  mais le build reste un peu plus lent qu'avec le seul compilateur Rust.
- Alternative plus rapide : `experimental.turbopackRustReactCompiler: true` en plus de
  `reactCompiler: true`. Le portage Rust tourne dans Turbopack, sans `babel-plugin-react-compiler`,
  mais c'est **expérimental** (introduit en 16.3.0) et Turbopack uniquement.
- Mode progressif possible : `reactCompiler: { compilationMode: 'annotation' }`, qui ne compile que
  ce qui porte la directive `"use memo"`.
- **Conséquence sur le code** : le §5 du guide dit que si le compilateur est activé, on n'écrit plus
  `useMemo` / `useCallback` / `memo()`. Le lint le vérifie déjà en partie — les 3 erreurs
  `react-hooks/use-memo` sont des `useMemo` que le compilateur ne sait pas traiter.
- **À savoir** : 3 composants ne seraient **pas** compilés en l'état
  (`react-hooks/incompatible-library` sur `admin/etapes/_components/ObjectifModal.tsx:113`,
  `admin/formations/_components/FormationModal.tsx:63`, `admin/users/_components/UserModal.tsx:77`).
  La cause est la même dans les trois cas : `watch()` de react-hook-form, que le compilateur ne sait
  pas analyser. Ce n'est pas bloquant (il saute ces composants) mais cela annule le bénéfice là où
  les formulaires sont justement les plus lourds.

**Décision prise : on l'active après le refacto, pas pendant.** Les 13 erreurs
`react-hooks/set-state-in-effect` sont exactement le genre de code que le compilateur rend
instable ; on les corrige d'abord, on active ensuite. Les règles de lint du compilateur, elles, sont
déjà actives et servent dès maintenant de garde-fou.

---

## 7. Décisions de la phase 0

| Sujet | Décision |
| --- | --- |
| `prisma/seed.ts` (1 332 lignes) | `max-lines` désactivé pour **ce seul fichier**, pas pour tout `prisma/`. C'est un jeu de données. |
| `@gltf-transform/cli` | Conservé, déclaré dans `knip.json` → `ignoreDependencies` ; raison notée dans `docs/chemise.md`. Idem `@react-types/shared` (`declare module`). |
| Travail en cours sur la chemise 3D | Déplacé sur `feature/chemise-3d` (commit `a3e8dcb`, depuis `main`) et retiré de `refacto/qualite`. Il sera terminé à part et n'entre pas dans le refacto. |
| React Compiler | Activé **après** le refacto. Rien n'est changé dans `next.config.ts`. |
| `@next/eslint-plugin-next` | Épinglé à `16.3.6`, la version exacte de Next installée. Aucune règle perdue par rapport à la dernière version. |

### Ce qui reste à arbitrer en phase 1

1. **Enum Prisma retapée en chaîne brute** : `statut: "VALIDE"` / `"SOUMISE"` apparaît dans une
   douzaine de `where` Prisma. TypeScript les vérifie contre l'enum, donc ce ne sont pas des valeurs
   magiques au sens dangereux du §3.2 — mais faut-il une constante nommée (comme
   `STATUTS_VALIDES` dans `lib/justification.ts`, qui existe déjà pour `StatutJustification`) ?
2. **`lib/auth-guards.ts`** : séparer les gardes pures des deux fonctions qui interrogent Prisma
   (`suitEtape`, `canAccessJustification`), et où mettre ces dernières (un
   `services/acces.service.ts` ?).
3. **Enveloppe de page** : un seul composant paramétré, ou une enveloppe plus un composant de titre
   plus un composant d'état vide ? À décider en zone 0, puisque toutes les pages en dépendront.

---

## 8. Après — revue finale (phase 3)

Mesuré le 13/12/2026 sur la branche `refacto/qualite` (code au commit `e416f7d`), **puis remesuré le 15/12/2026** après les
corrections M1 à M7 de la phase 3 (les chiffres ci-dessous sont ceux du 15/12/2026). **Même méthode qu'au départ**, pour que les nombres se comparent : les mêmes fichiers comptés
(`src/**/*.ts` et `*.tsx`, tests et code généré compris, puis net), `eslint .` avec la config du dépôt, les seuils de
fonction lus sur la même règle (`max-lines-per-function`, 30 lignes dans `lib/`, `services/`, `actions/` et les
`_actions/` d'`app/`, 150 dans les `.tsx`). Les chiffres de départ ont été **reproduits** au commit de la phase 0
(`13093c1`) avant la comparaison : 245 fichiers, 25 633 lignes, 5 756 de tests, 211 générées, et les sept dossiers à
l'unité près.

### 8.1 `npm run check`

| Étape | Départ (29/11/2026) | Après (13/12/2026) |
| --- | --- | --- |
| `tsc --noEmit` | ✅ 0 erreur | ✅ 0 erreur |
| `eslint .` | ❌ **19 erreurs**, 96 avertissements, 58 fichiers | ✅ **0 erreur, 20 avertissements**, 16 fichiers |
| `knip` | ❌ 7 signalements | ✅ 0 |
| `vitest run` | ✅ 378 tests, 39 fichiers | ✅ **1 527 tests, 116 fichiers**, dont les 5 d'intégration (exécutés avec la base locale démarrée, aucun `IGNORÉ`) |
| `next build` | ✅ 29 routes | ✅ 28 routes (`/unauthorized` est supprimée : aucun code ne l'atteignait, zone 7c) |

`npm run check` **passe**. Il ne reste aucun avertissement non justifié (voir 8.7).

### 8.2 Outillage, règle par règle

| Règle du guide (§6) | Départ | Après |
| --- | --- | --- |
| Typage strict, pas de `any` | 0 | **0** |
| Règles des hooks et du React Compiler | **16 erreurs** (13 `set-state-in-effect`, `use-memo`, `immutability`, `refs`) | **0 erreur** ; `incompatible-library` : 3 avertissements → **2** (`watch()` de react-hook-form : `admin/etapes/_components/ObjectifModal.tsx`, `admin/formations/_components/FormationModal.tsx`) |
| Directive sans raison | 3 | **0** |
| `@ts-expect-error` sans description | 0 | **0** (une seule, `input.tsx`, avec sa raison) |
| `TODO` / `FIXME`, `console.log`, `alert()` / `confirm()` | 0 / 0 / 0 | **0 / 0 / 0** |
| `import "server-only"` | 23 fichiers | **38 fichiers** |
| Page ou action qui importe `@/lib/prisma` | 0 | **0** |
| Signaux d'alerte (`max-lines`, `max-params`, `max-lines-per-function`) | **92** (15 + 3 + 74) | **18** (2 + 0 + 16) |
| Code mort (Knip) | 7 | **0** |
| Forme (Prettier) | 1 | **0** |
| Garde-fous ajoutés pendant le refacto | — | quatre règles `no-restricted-imports` / `no-restricted-syntax` (email hors `prevenir`, `revalidatePath` hors `revalidation`, écriture de `prisma.notification`, écriture de validation d'un `ChefEtapeStatut`), verrouillées par `lib/regles-eslint.test.ts` ; trois tests qui lisent les sources (`balise-main.test.ts`, `montage.test.ts`, `affichage-email.test.ts`) |

### 8.3 Volume de code

`src/` : **381 fichiers**, **42 208 lignes**, dont **19 493 de tests** et 211 générées (`lib/icons.generated.ts`), soit
**22 504 lignes de code applicatif** (19 666 au départ, +14 %). Les tests passent de 5 756 à 19 493 lignes (×3,4) :
c'est ce qui paie l'essentiel de la hausse.

| Dossier | Fichiers (départ → après) | Lignes (départ → après) | Dont hors tests (départ → après) |
| --- | --- | --- | --- |
| `app/` | 76 → 106 | 6 793 → 8 627 | 6 793 → 7 041 |
| `components/` | 61 → 84 | 6 355 → 6 873 | 6 355 → 6 316 |
| `services/` | 37 → 68 | 6 109 → 12 850 | 3 108 → 3 985 |
| `lib/` | 56 → 98 | 5 381 → 11 404 | 2 626 → 4 227 |
| `actions/` | 9 → 19 | 724 → 2 046 | 724 → 738 |
| `config/` | 3 → 3 | 157 → 161 | 157 → 161 |
| `types/` | 1 → 1 | 60 → 193 | 60 → 193 |

Les composants maigrissent (−39 lignes hors tests) pendant que `lib/` (+1 601) et `services/` (+877) grossissent : la
logique est sortie des composants vers des fonctions pures et des services testés.

### 8.4 Gros fichiers et longues fonctions

- **Fichiers de plus de 250 lignes** (hors tests, hors `seed.ts`) : 15 → **2**, `chemiseModel.tsx` (352) et
  `contentChemise.tsx` (316), que la branche `feature/chemise-3d` modifie (décision 8 de la zone 7).
- **Fonctions au-dessus de leur seuil** : 74 → **16** (10 Server Actions de 31 à 38 lignes, `construireCsp` 45,
  `layout` de `email-templates.ts` 48, `ContentChemise` 240, et **3 nées de l'extension du seuil le 15/12/2026** : le `GET` de
  `api/files/[id]/route.ts` 61, `useDiscussionThread` 172 et son effet de rechargement 61).
- **`max-params`** : 3 → **0**.
- **Les 15 plus gros fichiers** : 352 `chemiseModel.tsx`, 316 `contentChemise.tsx`, 250 `lib/justification.ts`, 250
  `services/justification.service.ts`, 250 `services/suivi.service.ts`, 248 `services/discussion.service.ts`, 244
  `lib/analytics.ts`, 232 `components/analyse/JournalTable.tsx`, 221 `lib/prevenir.ts`, 220
  `JustificationsPanel.tsx`, 219 `useDiscussionThread.ts`, 219 `lib/email-templates.ts`, 205
  `services/wp-progression.service.ts`, 204 `DashboardClient.tsx`, 204 `lib/suivi.ts` (au départ : 430 à 253).
- **Les 15 plus longues fonctions** : 240 `ContentChemise`, 172 `useDiscussionThread`, 148 `DashboardClient`, 148
  `AccueilModal`, 142 `JustificationModal`, 141 `ARemettre`, 135 `ReferentDashboardClient`, 135 `DiscussionThread`, 134
  `Historique`, 130 `ChemiseGLB`, 129 `ClientPage` (signaler un bug), 129 `ObjectifPanel`, 129 `MessageComposer`, 128
  `CarteJalon`, 124 `AssignationsClientPage` (au départ : de 326 à 160).
- **Seuil étendu le 15/12/2026** (décision du mainteneur) : `max-lines-per-function` ne couvrait ni un `.ts` de `components/`
  ni un Route Handler ; il les couvre maintenant, ce qui ajoute les trois avertissements ci-dessus (inscrits au guide §1, à
  découper après la mise en ligne).

### 8.5 Écarts au guide relevés au départ

| Écart (audit §4) | Départ | Après |
| --- | --- | --- |
| 4.1 `useEffect` pour autre chose qu'une synchronisation externe | 13 erreurs | **0** : `key` des modales (`useOuvertureModal`), valeurs dérivées au rendu, `useSyncExternalStore` ; les effets restants sont les cas admis du §5 |
| 4.2 `use-memo`, `immutability`, `refs` | 3 erreurs | **0** |
| 4.3 Garde de rôle recopiée dans les 4 layouts, `"role" in user` | 4 + 3 occurrences | **0** : `exigerRole` partout, `SessionUser` resserré |
| 4.4 Statut d'une justification recalculé dans un composant | 1 | **0** : `justificationALaSoumission` (`lib/`) |
| 4.5 Titres de page en `<h4>` / `<h1>` aux classes différentes | 3 `<h4>`, 7 `<h1>` | **0 `<h4>`** ; un seul titre par `PageEntete` ; seul `RevisionClient` écrit son `<h1>` (écart connu, guide §1) |
| 4.5 États vides écrits à la main | 18 fichiers | **0** hors `emptyContent` d'un tableau et replis d'un champ (règle du guide §5) |
| 4.5 Pages de liste d'admin sans enveloppe commune | 4 | **0** : `PageEnveloppe`, `PageEntete`, `EtatVide`, `FormModal` |
| 4.5 `error.tsx` / `loading.tsx` | 1 / 2 | **2 / 2** (`app/error.tsx`, `(app)/error.tsx` par `ErreurPage` ; pas de `loading.tsx` ajouté, zone 2) |
| 4.6 Actions importées par chemin relatif | 6 fichiers | **0** |
| 4.6 Deux `ObjectifModal.tsx` pour deux choses | 2 homonymes | **0** (celui du chef s'appelle `JustificationModal`) |
| 4.6 `'standalone'` (Prettier) | 1 | **0** |
| 4.8 Code mort Knip | 7 | **0** |

### 8.6 Points de sécurité

- **Actions** : 31 Server Actions exportées au départ, 31 aujourd'hui, **toutes derrière un contrôle** (`authorizeRole`,
  `exigerRole` ou `ouvrirSession`, ce dernier pour les deux soumissions du chef, par `autoriserSoumission`), toutes avec
  `safeParse` quand elles reçoivent une donnée. Aucune page ni action n'importe `@/lib/prisma` (règle ESLint).
- **`select` Prisma** (mêmes lectures `find*` comptées au départ et aujourd'hui, 77 → 76) : sans `select` ni `include` au
  premier niveau **13 → 2** (les deux lectures de `compte.service.ts`, qui restent côté serveur) ; avec `include` sans
  `select` **16 → 14**, relues une par une en zone 7b (colonnes que le lecteur a le droit d'ouvrir, jamais une donnée
  d'un tiers).
- **Gardes de rôle** : une seule fonction (`exigerRole`), 4 layouts + 15 pages ; `lib/auth-guards.ts` ne contient plus de
  requête Prisma (`services/acces.service.ts`).
- **`BUG_REPORT_EMAIL`** reste une constante de `config/navigation.ts` : décision du 02/12/2026 (fonction temporaire).
- **React Compiler** : toujours désactivé (`next.config.ts` sans `reactCompiler`), comme décidé en phase 0 : à activer
  après le refacto, donc à décider.

### 8.7 Directives et avertissements restants

**Directives** (10 commentaires en `src/`, regroupés en 6 lignes ; chacun porte sa raison, sauf `turbopackIgnore`) :

| Fichier | Directive | Raison |
| --- | --- | --- |
| `components/ui/avatar.tsx:50` | `eslint-disable-next-line @next/next/no-img-element` | URL d'avatar variable (externe ou OAuth), domaine absent de `next.config` |
| `components/ui/file-dropzone.tsx:155` | `eslint-disable-next-line @next/next/no-img-element` | aperçu d'une URL `blob:` locale ou de l'icône actuelle : `next/image` n'optimise pas un `blob:` |
| `components/discussion/FileAttachment.tsx:33` | `eslint-disable-next-line @next/next/no-img-element` | fichier servi par la route authentifiée `/api/files/[id]` (`no-store`) : `next/image` le redemanderait sans session et recevrait 403 |
| `components/ui/input.tsx:32` | `@ts-expect-error` | `HTMLHeroUIProps` est polymorphe (prop `as`) : étaler le tout dépasse la limite d'union de TS (TS2590) |
| `contentChemise/chemiseModel.tsx:3` | `eslint-disable react/no-unknown-property` | props React Three Fiber (`position`, `intensity`…) inconnues du plugin React |
| `services/storage.service.ts` (×5) | `/*turbopackIgnore: true*/` | directive de Turbopack : cette syntaxe ne peut pas porter de raison après `--` |

**20 avertissements ESLint**, tous justifiés (les 17 premiers dans les notes de la zone 7, les trois derniers au guide §1) :
`max-lines-per-function` ×16 (dix Server
Actions de 31 à 38 lignes qui suivent l'ordre du guide §3.6 : `submitCompetence`, `annulerJustification`,
`submitRealisation`, `postMessage`, `tenterValidation`, `terminerAccueil`, `marquerEcussonsRemis`, `createEtape`,
`updateEtape`, `updateEtapeEcusson` ; `construireCsp`, un tableau de directives ; `layout` de `email-templates.ts`, un
gabarit HTML ; `ContentChemise` ; le `GET` de `api/files/[id]/route.ts`, `useDiscussionThread` et son effet de rechargement,
à découper après la mise en ligne) ; `max-lines` ×2 (`chemiseModel.tsx`, `contentChemise.tsx` : la branche
`feature/chemise-3d`) ; `react-hooks/incompatible-library` ×2 (`watch()`, à revoir à l'activation du React Compiler).
