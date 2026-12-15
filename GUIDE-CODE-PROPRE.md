# Guide de code propre — Flambeaux Progrès

Objectif : un code **facile à maintenir, à faire évoluer et à compléter**, y compris par quelqu'un qui n'est pas expert en développement web, et quel que soit l'auteur (humain ou IA). Ce document fixe les règles ; l'avancement des refactors et les décisions métier sont dans `docs/*.md`, les commandes et procédures (migrations, déploiement) dans `README.md` et `CLAUDE.md`.

Une règle qu'un outil peut vérifier **doit** être vérifiée par un outil (§6). Le reste est contrôlé en relecture (§3.8, sous-agent `relecteur-qualite`).

---

## 1. Sources de vérité et code de référence

### Next.js 16 / React 19
- **La doc livrée avec le paquet fait foi, jamais la mémoire** : `node_modules/next/dist/docs/` (version exacte installée, 16.3.x), puis les typings de `node_modules/next` et `node_modules/react`. Une API, une option ou un comportement Next / React se vérifie avant d'être utilisé : Next change beaucoup entre versions majeures (ex. en v16, `middleware` est déprécié et renommé `proxy` : `01-app/03-api-reference/03-file-conventions/proxy.md`). Pour Prisma, HeroUI, Zod, react-hook-form : leur doc officielle à la version du `package.json`.

### Le code à imiter
| Sujet | Fichiers (sous `src/`) |
|---|---|
| Server Action | `actions/profil/progression.actions.ts`, `actions/etape/etape.actions.ts` (`validerJalon`) |
| Service (logique métier + Prisma) | `services/etape.service.ts` (+ `.test.ts`), `services/formation.service.ts` (CRUD simple) ; **module de fonctions, modèle de tout nouveau service** : `services/acces.service.ts`, `services/destinataires.service.ts` (+ `.test.ts`) |
| Revalidation après une écriture | `lib/revalidation.ts` (+ `.test.ts`), appelé par `actions/discussion/discussion.actions.ts` (+ `.test.ts`) |
| Prévenir quelqu'un après un commit (notification, email) | `services/prevenir.service.ts` (+ `.test.ts`), texte dans `lib/prevenir.ts` (+ `.test.ts`) |
| État d'un dossier (complet, validé, à valider) | `services/dossier.service.ts` (`getEtatDossier`, `getDossiersAValider`, + `.test.ts`) |
| Contrôle d'accès | `lib/auth-guards.ts` (+ `.test.ts`), `lib/roles.ts` (+ `.test.ts`), `services/acces.service.ts` (+ `.test.ts`) ; texte d'un refus : `lib/justification.ts` (`refusDeValidation`, `refusDeEvaluation`, + `.test.ts`) |
| Fonctions pures métier | `lib/parcours.ts` (+ `.test.ts`), `lib/wp-redirect.ts` (+ `.test.ts`) |
| Page serveur → composant client | `app/(app)/(compte)/profil/page.tsx` → `ClientPage.tsx` |
| Action côté client (transition + message) | `app/(app)/(compte)/profil/_components/ProgressionPlateforme.tsx` |
| Confirmation d'une action | `components/ui/confirm-popover.tsx` (`ConfirmPopover`, jamais `confirm()`) |
| Erreur d'une action dans un formulaire admin | `components/admin/FormModal.tsx` (prop `erreur`) + `components/admin/useSoumissionModal.ts`, utilisés par `admin/formations/_components/FormationModal.tsx` |
| Page (enveloppe, titre, état vide) | `app/(app)/(dashboard)/progression/page.tsx` (page serveur : `PageEnveloppe` + `PageEntete`), `app/(app)/admin/formations/ClientPage.tsx` (liste : titre + action, `EtatVide`) ; briques : `components/ui/{page-enveloppe, page-entete, etat-vide}.tsx` |
| Modale (ouverture, valeurs initiales, remise à zéro par `key`) | `components/ui/useOuvertureModal.ts` + `lib/ouverture-modal.ts` (+ `.test.ts`), branchés par `admin/formations/ClientPage.tsx` (`key={modale.cle}`) sur `admin/formations/_components/FormationModal.tsx` (`useForm({ defaultValues })`, aucun effet) |
| Page d'erreur, écran plein de message | `components/ui/erreur-page.tsx` (`ErreurPage`, bouton `retry`), posée par `app/(app)/error.tsx` et `app/error.tsx` ; elle s'appuie sur `components/ui/ecran-message.tsx` (`EcranMessage`, `gabarit` `page` ou `ecran`), que `app/not-found.tsx` et `app/non-membre/page.tsx` utilisent aussi |
| Test d'un composant d'affichage | `components/ui/page-entete.test.ts` (`renderToStaticMarkup` + `createElement`) |
| Test d'une règle ESLint | `lib/regles-eslint.test.ts` (l'API ESLint sur un extrait de code, contre la vraie config) |
| Valeur sentinelle écrite dans une colonne métier | `lib/email-provisoire.ts` (+ `.test.ts`) : le domaine, `emailProvisoire`, `estEmailProvisoire`, `libelleEmail` ; `lib/affichage-email.test.ts` lit les sources |
| Composants partagés | `components/ui/*` (via `@/components/ui`, dont `StatCard`), `components/admin/{FormModal, AdminDataTable, CelluleUtilisateur, BoutonOuvrirLigne}.tsx` |

**Écarts connus dans le code, à ne pas imiter** :

| Écart | Où | Qui le corrige |
|---|---|---|
| « barette » employé pour trois objets différents, alors que le mot est **passant** (de progression, de fonction, de branche — voir `GLOSSARY.md`) : `evaluerAvancementBarettes`, `BarettesApercu`, `getBaretteVisibility`, et les symboles ajoutés par la branche (`CelebrationBarette`, `celebration-barettes.ts`, `EclatBarette`, `FremissementBarette`, `useCelebrationBarette`) | `lib/chemise-parts.ts`, `lib/apercu-chemise.ts`, `contentChemise/*` | la branche `feature/chemise-3d`, qui modifie déjà ces fichiers (décision de la séance de questions du 29/11/2026, `docs/refacto-qualite.md`) |
| « badge » resté dans des noms qui ne désignent ni un type d'étape ni l'objet remis : `selectedBadge`, `badgeActive` et `badgeInactive` de `chemiseModel.tsx` (liés aux nœuds Blender `badge_*`) | `(dashboard)/_component/contentChemise/` | la branche `feature/chemise-3d` |
| Contrôles icône sans nom accessible (un lecteur d'écran n'annonce rien) : le bouton du sélecteur d'espace réduit à l'avatar (sur une étape à écusson, l'`alt` de l'écusson le nomme sans dire ce qu'il fait), le lien « Remonter un bug » réduit à l'icône (colonne d'icônes), la croix du tiroir mobile ; relevés par la revue finale : les boutons « joindre » et « envoyer » et le champ de message de `MessageComposer`, les boutons icône des tableaux d'admin (`admin/users`, `admin/etapes`, `OngletObjectifsEtape`), quatre champs de recherche sans `label` (`JournalTable`, `ARemettre`, `EnAttente`, `AdminDataTable`). Le titre d'une entrée du menu latéral, lui, est porté en texte masqué (`sidebar.tsx`, `sidebar.test.ts`) | `ContextSwitcher.tsx`, `BugReportNavLink.tsx`, `SidebarDrawer.tsx`, `MessageComposer.tsx`, `admin/*/ClientPage.tsx` | à décider ; non introduits par la 7c (même rendu avant) |
| `clickable()` (`lib/a11y.ts`) fabrique un `div` ou un `li` cliquable (`role="button"`) qui contient lui-même un `Button` ou une `Checkbox` : contrôle interactif imbriqué dans un bouton (§5, « Accessibilité ») | `NotificationPanel.tsx`, `admin/assignations/_components/AssignationModal.tsx` | à décider, après la mise en ligne |
| Adresses de destination d'un menu retapées dans `lib/` (`"/commission/evaluations"`, `"/coordination/validations"`, `"/admin/dashboard"`…) au lieu des constantes de `config/navigation.ts` (§4, « Constante de navigation ») | `lib/navigation-par-role.ts`, `lib/espaces-suivi.ts` | à décider, après la mise en ligne |
| `RevisionClient` écrit son `<h1>` à la main (`CLASSES_TITRE_PAGE`) au lieu de passer par `PageEntete` (§5, « Pages ») : la pastille « Dossier complet » est posée à côté du titre, alors que `PageEntete` ne prend qu'un titre en texte, et la page est un écran de hauteur fixe avec sa barre du bas, pas une `PageEnveloppe` | `components/application/referent/RevisionClient.tsx` | à décider, après la mise en ligne : corrigé si un second écran a besoin d'une pastille à côté du titre (une abstraction à un seul usage est écartée, §2), sinon il reste |
| Le vert d'action (`bg-nav-active text-white`, survol `nav-hover`) écrit à la main sur sept boutons de HeroUI, au lieu de `Button color="accent"` de `@/components/ui` (§5, « UI » : un ensemble de classes répété trois fois devient un composant). Les passer au bouton partagé change leur forme (pilule, 40 px, 14 px), leur effet d'appui et leurs props (`onPress`, `isDisabled`, `startContent` deviennent `onClick`, `disabled`, `startIcon`) : sept changements d'écran à faire valider | `components/discussion/ValiderRealisation.tsx` (2), `components/discussion/MessageComposer.tsx`, `components/application/referent/ValidationFinaleButton.tsx` (2), `(dashboard)/_component/contentAction/panels/PiedJustification.tsx`, `(dashboard)/_component/contentAction/NotificationDrawer.tsx` (la cloche ronde, icône seule : le bouton partagé a une variante `isIconOnly`) | à décider, après la mise en ligne, avec l'accord du mainteneur |
| Fonctions au-dessus du seuil de 30 lignes depuis l'extension du seuil aux hooks de `components/` et aux Route Handlers (§6) : `useDiscussionThread` (172 lignes, dont un effet de 61) et le `GET` de `api/files/[id]/route.ts` (61 lignes : session, fichier, droit, lecture, chacun répond par un refus, tests à compléter avant de le découper) | `components/discussion/useDiscussionThread.ts`, `app/api/files/[id]/route.ts` | à découper après la mise en ligne (décision du mainteneur, 15/12/2026) |
| `etatSaisieJustification` recopie la règle « annulable » du service d'annulation : le navigateur décide d'un droit (§3.4, le serveur a de toute façon le dernier mot) ; `DiscussionThread` la recopie aussi (`peutRetirer`) | `lib/saisie-justification.ts` (`peutAnnulerCompetence`), `components/discussion/DiscussionThread.tsx`, `services/annulation-justification.service.ts` | à décider, après la mise en ligne |

⚠️ Les chaînes `"Etape 1"`, `"Etape 2"` et le préfixe `"badge_"` de `lib/chemise-parts.ts` sont des **noms de nœuds de la scène Blender** du `chemise.glb`, pas du vocabulaire métier : les renommer casse l'affichage de la chemise sans qu'aucun test ne le signale.

En relever un ici quand on en repère un qu'on ne corrige pas tout de suite. Si un fichier de référence change de nom ou de place, ces deux tableaux sont mis à jour dans la même modification.

---

## 2. Les principes

### Un fichier = une responsabilité
Un fichier fait **une seule chose**. Si on doit utiliser « et » pour décrire ce qu'il fait, il faut le découper.
- ✅ `lib/parcours.ts` calcule les règles de déblocage du parcours (fonctions pures, testées).
- ✅ `lib/auth-guards.ts` dit qui a le droit de faire quoi.
- ❌ une Server Action qui vérifie les droits **et** écrit en base **et** calcule le déblocage **et** envoie un email.

### Une règle métier = un seul endroit
Une même logique (rôles autorisés, déblocage d'une étape, statut validé d'une justification…) n'est **jamais copiée** : on crée une fonction et on l'appelle. Une copie finit toujours par diverger. La mécanique (session utilisateur, contrôle de rôle, client Prisma, URL publique) est écrite **une seule fois** elle aussi : `ouvrirSession()`, `authorizeRole()`, `prisma`, `urlPublique()` ; une nouvelle action tient alors en quelques lignes lisibles et typées.

**Nuance : même règle métier ≠ ressemblance par hasard.** On factorise une *même règle* (`estEncadrant`, `STATUTS_VALIDES`). Deux codes qui se ressemblent mais représentent des choses différentes restent séparés, sinon l'abstraction devra se tordre dès que l'un des deux évolue.

### Simple avant « malin », et le moins de code possible
Pas d'abstraction sans **au moins deux usages réels**. Pas de classe là où une fonction suffit, pas de hook custom pour un seul composant, pas de contexte React pour passer une prop sur deux niveaux. À lisibilité égale, on supprime la duplication, le boilerplate et le code mort ; jamais la clarté : un nom long et explicite vaut mieux qu'une ligne astucieuse.

### Pas de mécanisme automatique pour ce que l'association règle par un contact humain
L'association désigne elle-même ses référents, les connaît et leur parle. Une alerte, un calcul ou une colonne qui
devine ce qu'un coup de téléphone règle en une minute est du code en plus, à tester, à documenter et à garder juste.
Avant d'automatiser, se demander **qui le sait déjà** et **quel geste humain existe déjà** ; si les deux ont une
réponse, on n'écrit rien.

---

## 3. Règles Clean Code appliquées à Next / React

Tirées de *Clean Code* (R. C. Martin), traduites pour TypeScript / Next.

### 3.1 Commentaires
**Pas de commentaire explicatif dans le code.** Un commentaire n'est pas vérifié par le compilateur : quand le code bouge, il ment. Avant d'en vouloir un : renommer, extraire une fonction, nommer une variable ou une constante, écrire un test qui porte le cas. Le *pourquoi* d'une décision non évidente (contrainte WordPress, règle du livret…) vit dans le nom (`suitEtapeSansAssignation`), dans un test (`it("ne débloque pas l'étape 3 sans spécialité validée")`), ou dans `docs/*.md` quand il faut un paragraphe.

**✅ Seules exceptions : les directives fonctionnelles**
- `eslint-disable*`, `@ts-expect-error`, `prettier-ignore`, `turbopackIgnore`.
- Toujours avec leur **raison après `--`**, c'est le seul endroit où un *pourquoi* vit dans le code (imposé par ESLint, §6) :
  `// eslint-disable-next-line @next/next/no-img-element -- file served by the authenticated /api/files/[id] route (no-store); next/image would refetch it without the session and get a 403`

**❌ À supprimer** :
- le commentaire redondant ou qui paraphrase le JSX (`// Récupère l'utilisateur`, `// Handle submit`, `{/* Header */}`) : supprimer, ou extraire un sous-composant bien nommé ;
- la bannière (`// ===== Filtres =====`) : si le fichier en a besoin, il est trop gros → le découper ;
- le code commenté, TS ou JSX (`{/* <OldPanel /> */}`) : git le garde ;
- le journal, l'auteur, la date (`// modifié par X le …`) : c'est le rôle de git ;
- le `TODO` (`// TODO: gérer l'erreur`) : le faire, ou le noter dans `docs/*.md` (interdit par ESLint, §6).

### 3.2 Nommage
- **Le vocabulaire métier est en français et ne se traduit jamais**, tel que `GLOSSARY.md` le définit : `etape`, `jalon`, `objectif`, `justification`, `chef`, `referent`, `niveau`, `parcours` (pas `step`, `milestone`). Le mot du code = le mot du schéma Prisma = le mot de l'écran.
- **Une langue par fichier pour le reste** : suivre les voisins (`lib/` et composants métier en français, services en anglais pour les verbes CRUD : `list`, `create`, `update`, `remove`). On ne mélange pas `estValide` et `isValid` dans le même fichier.
- **Le nom dit l'intention et l'unité** : `dureeMs`, `niveauMax`, `tailleMaxOctets` ; pas `d`, `tmp`, `data2`. **Sa longueur suit la portée** : `i` dans une boucle de 3 lignes, un nom complet pour une fonction exportée. Une prop `default…` est une valeur initiale ; une valeur resynchronisée à chaque changement s'appelle `cle…` ou `courant…`.
- **Un mot par concept, partout** :
  | Préfixe / suffixe | Sens | Exemple |
  |---|---|---|
  | `get…` | renvoie une valeur, **sans effet de bord** ; une fonction qui change un état et renvoie une valeur prend un verbe d'action, jamais `get…` | `getProgressForChef`, `getStats` ; `ouvrirSession`, `reconcilier` |
  | `est… / a… / peut…` (ou `is… / has… / can…` dans un fichier anglais) | booléen, formulé **au positif** | `estEncadrant`, `peutTraiterDossierDe`, `aChange`, `isPending` |
  | `handle…` | gestionnaire d'événement défini dans un composant | `handleCreate`, `handleDelete` |
  | `on…` | prop qui reçoit un gestionnaire | `onClose`, `onValidate` |
  | `to… / build…` | convertit / construit une forme (fonction pure) | `buildWpLoginUrl` |
  | `…Schema` | schéma Zod | `validerJalonSchema`, `formationSchema` |
  | `…Input` / `…FormData` | données entrantes d'un service / d'un formulaire | `FormationInput`, `FormationFormData` |
  | `…Props` | props d'un composant | `FormationModalProps` |
  | `…Service` | classe de `src/services/` pour un domaine déjà existant ; un nouveau module exporte des **fonctions**, sans suffixe dans leur nom (§2 : pas de classe là où une fonction suffit) | `EtapeService`, `droitsSurEtape`, `prevenir` |
- **Pas de mots vides** (`Data` seul, `Info`, `Manager`, `Helper`), **pas d'encodage** (`_champ`, `IInterface`) ; un chargement ou un envoi se dit `isPending` (issu de `useTransition` ou d'un state), pas `loading`.
- **Pas de valeur magique** : une constante nommée déclarée une fois (`NIVEAU_ETAPE_3`, `ROLES_ADMIN`) ; un ensemble fixe de valeurs → l'`enum` Prisma (`UserRole`, `TypeEtape`), jamais la chaîne brute retapée. **Un message de refus partagé par plusieurs services est une constante exportée de `lib/`** (`MESSAGE_ACCES_REFUSE`, `lib/justification.ts`), que le test de refus compare (§5, « Tests »).
- **Le nom du composant = le nom du fichier** : `FormationModal.tsx` → `FormationModal`. Fichiers de `lib/`, `services/`, `actions/` en `kebab-case`.

### 3.3 Fonctions
- **Petites et une seule chose** ; si on peut en extraire une fonction au nom qui ne soit pas une reformulation, elle en fait plusieurs.
- **Un seul niveau d'abstraction** : une Server Action ou une page **orchestre** (auth → validation → service → revalidation) et appelle des fonctions nommées.
- **Lecture de haut en bas** : la fonction exportée, puis juste en dessous les fonctions internes qu'elle appelle.
- **0 à 3 arguments** ; au-delà, un objet typé (`{ chefId, referentId, etapeId }`). **Pas de booléen qui change le comportement** : deux fonctions bien nommées.
- **Faire OU renvoyer** : une fonction modifie un état ou renvoie une information, pas les deux.
- **Conditions lisibles** : une condition complexe devient une fonction ou une variable nommée (`modifiable(etape)`, `aChange`).
- **Calculs en fonctions pures** (sans Prisma, sans React, sans `fetch`) dans `src/lib/`, testées en une ligne (`niveauMaxDebloque`, `jalonsImplicites`). Le filtre, le tri et la pagination d'une liste en font partie (`filtrerParTexte`, `trierParColonne`, `extrairePage`) : jamais un `useMemo` dans le composant.

### 3.4 Composants, actions, services
- **Une seule raison de changer** :
  - une **page serveur** (`page.tsx`) vérifie l'accès, charge les données via un service et les passe au composant client ;
  - un **composant client** (`"use client"`) affiche et réagit aux actions de l'utilisateur ;
  - une **Server Action** (`src/actions/`, `_actions/`) : auth + validation Zod + appel d'un service + `revaliderApres(écriture)` ;
  - un **service** (`src/services/`) porte la logique métier et parle à Prisma ;
  - une **lib** (`src/lib/`) calcule (fonctions pures) ou fournit une mécanique partagée.
- **Signaux d'alerte** (warnings ESLint, seuils au §6 : fichier, fonction, paramètres, composant) : plus de ~5 `useState` dans un composant (non outillé) est un signal aussi. Invitation à découper.
- **Exposer le minimum** : n'exporter que ce qui est utilisé ailleurs ; les sous-composants propres à un fichier restent non exportés (`ProfilIdentity` dans `ProfilForm.tsx`). Knip signale les exports inutilisés (§6).
- **Ne parler qu'à ses voisins** : un composant client appelle une Server Action, jamais un service ni `prisma` (bloqué au build par `server-only`, §6) ; un composant parle à un autre par ses props.
- **Un composant client ne décide jamais d'un droit et n'écrit jamais un refus** : il reçoit un booléen calculé côté serveur (`peutValider`, `peutEcrire`), jamais un rôle à interpréter (ni `estEncadrant(role)`, ni `role === "ADMIN"`), et **le texte qui dit pourquoi c'est refusé** (`refusValidation`, `refusEvaluation`, vide quand rien n'est refusé). Ce texte est calculé par **la fonction qui refuse** (`refusDeValidation`, `refusDeEvaluation` de `lib/justification.ts`) : le service l'appelle pour répondre, la page l'appelle pour préparer l'écran, le composant l'affiche sans le réécrire ni le déduire. Une phrase ou une règle métier recopiée (« pas son propre dossier ») dans un `.tsx` finit par diverger du serveur (le bouton caché à l'admin alors que le service l'accepte). Une page ne code pas non plus de droit en dur pour son espace (`aLeDroit: false`) : elle passe le droit que le serveur calcule (`peutEvaluerEtape3(role)`). Le serveur a de toute façon le dernier mot (§5, « Server Actions »).
- **Ouvrir n'implique jamais agir** : `DroitsSurEtape` sépare `peutOuvrir`, `peutEvaluer` et `peutValider`. Un code qui écrit (message, évaluation, validation) teste le droit d'agir, jamais `peutOuvrir`, qui ne sert qu'à lire (page, fil, fichier joint). Élargir qui peut lire ne doit donc pas ouvrir une écriture : le contrôle d'écriture est un second contrôle, verrouillé par un test de refus (modèle : la lecture seule d'une Étape 2 par la Commission, ADR-0001 lignes 38 à 45).
- **Pas de code mort** : fonction jamais appelée, page jamais atteinte, variable inutilisée, `console.log` de test → supprimé.

### 3.5 Erreurs
- **Un service ne connaît pas l'écran** : il renvoie un `ServiceResult` (`src/types`, `{ success: true }` ou `{ success: false, error }`) pour une erreur métier attendue, ou laisse remonter l'exception.
- **Une Server Action ne lève jamais vers le client** : elle attrape, fait `console.error` avec contexte, et renvoie `{ success: false, error: "message pour l'utilisateur" }`. Exception : `redirect()` / `notFound()`, appelés **hors** du `try` (ils fonctionnent en levant une exception).
- **Erreur de chargement (page serveur) → dans la page** : `error.tsx` du segment pour l'inattendu, un état vide explicite pour l'absence de données ; `notFound()` / `redirectToLogin()` pour les cas prévus.
- **Erreur d'action → affichée à l'utilisateur, à côté de l'action** : le composant appelle l'action dans `useTransition` (`isPending`, `startTransition(async () => …)`), lit `result.success` et affiche `result.error` (message dans le composant, comme `ProgressionPlateforme.tsx`, ou `addToast` de `@heroui/toast`, déjà monté dans `providers.tsx`). **Jamais** un `console.error` seul (sauf l'effet secondaire après le commit, ci-dessous), **jamais** `alert()` ni `confirm()` (confirmation : `ConfirmPopover`).
- **Un effet après le commit ne fait jamais échouer l'action** (exception à la puce précédente : l'utilisateur n'a rien à corriger, donc rien à lui afficher) : notification, email, marquage « traitée » ou suppression « retirée » passent par une interface qui **attrape et journalise** avec l'évènement et l'identifiant concernés (`prevenir`, `prevenirSi`, `marquerTraiteePourEvaluateurs`, `supprimerPourEvaluateurs` de `services/prevenir.service.ts`) ; le service appelant ne met aucun `try/catch` autour, et l'action renvoie `{ success: true }`. Le résultat d'une action dit ce qui a été **enregistré**, pas ce qui a été notifié (ADR-0006).
- **Ne pas avaler une erreur en silence** : un `catch` qui renvoie une valeur vide n'est acceptable que pour une donnée **secondaire** qui ne doit pas bloquer la page, et le nom le dit (`getProgressionOuVide`). La session n'en est pas une : la panne de WordPress est journalisée avant de répondre « anonyme » (`lireSessionWp`), sinon elle ressemble à une session absente.
- **Préférer une valeur vide à `null`** : `[]`, `''`.
- **Typer au lieu de `any`** ; `unknown` pour ce qui n'est pas encore connu (une erreur attrapée est `unknown`). Types Prisma dérivés avec `Prisma.XGetPayload<…>` (`src/types/index.ts`), pas recopiés à la main.

### 3.6 Mise en forme et cohérence
- **Ordre dans un composant** : hooks de lib (`useRouter`…) → `useState` / `useTransition` → valeurs dérivées (calculées directement pendant le rendu, voir §5 « Mémoïsation ») → effets → `handle…` → `return` JSX. Les sous-composants et fonctions pures locales vont **sous** le composant exporté ou dans leur propre fichier.
- **Ordre dans une Server Action** : `authorizeRole` → `schema.safeParse` → service → `revaliderApres(écriture)` → `return { success: true }`.
- **Ce qui va ensemble est proche** : un schéma Zod juste au-dessus de l'action qui l'utilise ; une fonction interne juste sous celle qui l'appelle.
- **La forme est outillée** (`.prettierrc.json`, `eslint.config.mjs` ; `npm run lint` corrige) : ordre des imports, tri des props JSX, lignes vides avant `return`.
- **Cohérence avant préférence** : un nouveau code s'écrit comme les fichiers de référence (§1). Si une convention change, elle change partout, et dans ce guide.

### 3.7 La règle du boy-scout
Laisser un fichier un peu plus propre qu'on ne l'a trouvé : renommer une variable obscure, supprimer un commentaire inutile, extraire une fonction trop longue. Petites améliorations, dans le fichier touché, sans refonte hors sujet dans la même modification.

### 3.8 Checklist de relecture
- [ ] Chaque nom dit ce que fait la chose, sans commentaire ; le vocabulaire métier est en français (§3.2).
- [ ] Aucun commentaire hors directives ; chaque directive a sa raison après `--` (§3.1).
- [ ] Chaque fonction fait une chose, en peu de lignes, avec ≤ 3 arguments et sans booléen de sélection ; aucune logique copiée : elle existe déjà (`lib/`, `services/`) ou a été extraite (§2, §3.3).
- [ ] Chaque Server Action commence par `authorizeRole` + `safeParse`, délègue à un service, ne lève pas vers le client ; son erreur est affichée à l'utilisateur (`result.error`), pas de `alert` / `confirm` / `console.error` seul (§3.5, §3.6).
- [ ] Aucun composant client n'importe `prisma` ni un service **par valeur** (un `import type` d'un service est autorisé : il disparaît à la compilation) ; aucune page n'appelle `prisma` directement (§3.4).
- [ ] Aucun composant client ne lit un rôle pour décider d'un droit : il reçoit un booléen calculé côté serveur, et le texte d'un refus affiché est celui que renvoie la fonction qui refuse ; aucune écriture ne repose sur `peutOuvrir` : elle exige `peutEvaluer` ou `peutValider` (ou d'être propriétaire), avec un test de refus pour un rôle qui ouvre sans agir (§3.4).
- [ ] Pas de `useEffect` pour une valeur dérivée, pour réagir à un clic ou pour charger des données (§5, « Effets »).
- [ ] Une page passe par `PageEnveloppe`, `PageEntete` (un seul `<h1>`) et `EtatVide` ; une modale de formulaire (admin ou chef) par `useOuvertureModal` et `key={modale.cle}`, sans `useEffect` de réinitialisation (§5).
- [ ] Pas de valeur magique, pas de code mort, pas de `console.log`, pas de `any` (§3.2, §3.4, §3.5).
- [ ] Rien n'est automatisé que l'association règle déjà par un contact humain (§2).
- [ ] Un effet après le commit (notification, email, marquage) passe par `prevenir` et ses voisines : aucun `try/catch` de notification dans l'appelant, aucune écriture dans `prisma.notification` ni appel à `envoyerParSmtp` en direct (§3.5, §6).
- [ ] Une valeur sentinelle écrite dans une colonne a son module et son prédicat `est…` uniques, et ce qui l'affiche passe par la fonction d'affichage, avec un test qui lit les sources (§4).
- [ ] Tests (§5) : les fonctions pures et les services ajoutés ont leur `.test.ts` ; un test nommé d'après un cas d'ADR (« ADR-0007 ligne 5 : … ») prouve **ce** cas, un test qui vérifie autre chose porte un autre nom ; un invariant d'ADR est posé dans la requête (`where`, `select`) et verrouillé par un test.
- [ ] Tests de refus et de panne (§5) : un test de refus vérifie le **motif** (le message ou le code renvoyé, comparé à une constante nommée), pas seulement `success === false` ; un test d'échec simule la panne **chez l'appelant, avec la vraie interface** (`vi.importActual`), pas avec un mock qui ne lève jamais ; aucune fixture de mock ne contient une valeur qu'un vrai appel ne renvoie pas pour faire passer une assertion.
- [ ] Le code ressemble aux fichiers de référence (§1) et aux pages voisines.
- [ ] `npm run check` passe.

---

## 4. Où ranger quoi

```
src/
├── app/                                   ← routes (App Router)
│   ├── (app)/                             ← zone authentifiée
│   │   ├── (dashboard)/  (referent)/      ← groupes de routes par rôle
│   │   ├── admin/
│   │   │   ├── _actions/                  ← Server Actions propres à l'admin
│   │   │   └── <page>/
│   │   │       ├── page.tsx               ← serveur : accès + chargement via service
│   │   │       ├── ClientPage.tsx         ← client : affichage + interactions
│   │   │       └── _components/           ← composants propres à la page
│   │   └── layout.tsx
│   ├── api/                               ← Route Handlers (fichiers, pas d'API interne)
│   ├── error.tsx  not-found.tsx  layout.tsx  providers.tsx
├── actions/<domaine>/<domaine>.actions.ts ← Server Actions partagées
├── services/<domaine>.service.ts          ← logique métier + Prisma (+ .test.ts)
├── lib/                                   ← fonctions pures, auth, prisma, roles (+ .test.ts)
├── components/
│   ├── ui/                                ← briques d'affichage (Button, Card, Input…)
│   ├── admin/                             ← briques partagées de l'admin
│   └── <domaine>/                         ← composants partagés d'un domaine (discussion…)
├── config/                                ← navigation, site, fonts
├── types/                                 ← types partagés (dérivés de Prisma)
└── styles/
prisma/                                    ← schema.prisma, migrations, seed.ts
docs/                                      ← plans de refactor par phases, décisions métier
```

| Besoin | Emplacement | Exemple |
|---|---|---|
| Écriture déclenchée par l'utilisateur | `actions/<domaine>/<domaine>.actions.ts` ou `<segment>/_actions/` | `declarerProgressionPlateforme` |
| Logique métier, accès base | `services/<domaine>.service.ts` | `EtapeService.getProgressForChef` |
| Calcul pur partagé | `lib/` ; une logique pure propre à un seul écran vit à côté de lui, en `kebab-case`, et passe dans `lib/` dès que deux écrans la lisent | `niveauMaxDebloque`, `estEncadrant` ; `etape-formulaire.ts` |
| Contrôle d'accès | `lib/auth-guards.ts`, `lib/roles.ts`, `services/acces.service.ts` | `authorizeRole`, `droitsSurEtape` |
| Revalider les écrans après une écriture | `lib/revalidation.ts` : `revaliderApres("justification-soumise")` ; la liste d'une écriture est un test (`.test.ts`, une ligne de l'ADR-0007 = un test). Une action n'écrit ni `revalidatePath` (règle ESLint, §6) ni liste de routes | `revaliderApres("etape-validee")` |
| Prévenir quelqu'un (notification, email) | `services/prevenir.service.ts` : `prevenir(evenement)`, appelé **après** le commit (§3.5) ; texte et gabarits dans `lib/prevenir.ts` et `lib/email-templates.ts`, destinataires dans `services/destinataires.service.ts`. Jamais d'écriture dans `prisma.notification` ni d'`envoyerParSmtp` en direct (règles ESLint, §6) | `prevenir({ nom: "ETAPE_VALIDEE", … })` |
| Composant réutilisé partout | `components/ui/` (exporté par `index.ts`) | `Button`, `Card` |
| Composant propre à une page | `<page>/_components/` | `ProfilForm` |
| Type partagé | `types/index.ts` | `SessionUser`, `AdminEtapeListItem` |
| Constante de navigation | `config/navigation.ts` ; les adresses de destination d'un menu y sont des constantes, jamais des chaînes retapées dans `lib/` | `ROUTE_DECONNEXION` |
| Explication d'une décision | `docs/<sujet>.md` | `etape-3-profils.md` |

Règles associées :
- **Lire des données** : dans une page / un layout serveur, via un service. Pas de `useEffect` + `fetch` pour charger, pas de Route Handler interne appelé par l'app elle-même.
- **Écrire des données** : Server Action, puis `revaliderApres("<écriture>")` de `lib/revalidation.ts`, qui nomme **une fois** les écrans que l'écriture change (ADR-0007). Une écriture nouvelle = une entrée du module, un test de sa liste. `router.refresh()` seulement si l'action ne peut pas revalider elle-même.
- **Un composant client ne reçoit jamais plus que ce qu'il affiche** : la page serveur fait un `select` Prisma ciblé (pas d'objet `user` complet avec des champs sensibles).
- **Toute écriture de validation d'un `ChefEtapeStatut`** (`statut`, `origine`, `valideeAt`, `valideeParId`) **passe par `services/chef-etape-statut.service.ts`** : `enregistrerSiPasDejaValidee` pour une validation faite dans l'app (elle met à jour les lignes pas encore `VALIDE`, puis crée, et lit la P2002 comme « déjà validée »), `ecrirePlanDeclaration` pour la déclaration de la plateforme. Une écriture qui la contourne rouvre le bug de la zone 4 (deux encadrants ou un double-clic valident deux fois : valideur écrasé, deux « Félicitations », ADR-0001 lignes 36 et 37). Verrouillé par ESLint (§6) ; l'écriture de `remiseId` seul (remise des écussons, `services/suivi.service.ts`) reste libre.
- **Configuration** : variables d'environnement lues côté serveur, listées dans `.env.example` et vérifiées par `scripts/check-env.mjs`. `NEXT_PUBLIC_…` seulement pour ce qui peut être public.
- **Une valeur sentinelle écrite dans une colonne métier** (l'email provisoire `attente-<id>@email-provisoire.invalid`) **a un
  module et un prédicat `est…` uniques**, lus par tous ceux qui lisent la colonne : celui qui envoie (`prevenir`), celui qui
  rattache (`peutRattacherParEmail`), celui qui filtre (l'alerte), celui qui affiche (`libelleEmail`). Aucun ne retape le
  motif ni ne compare une chaîne. Quand la valeur s'**affiche**, un test lit les sources et échoue si un composant l'affiche
  sans passer par la fonction (modèle : `lib/affichage-email.test.ts`) ; une donnée de recherche d'un tableau reste telle
  quelle.

---

## 5. Conventions Next.js 16 / React 19

- **App Router uniquement.** `params` et `searchParams` d'une page sont des `Promise` : `const { id } = await params`.
- **Server Components par défaut** ; `"use client"` en tête d'un fichier seulement s'il utilise état, effet, événement ou API navigateur, et le plus bas possible dans l'arbre.
- **Server Actions** : fichier `"use server"`, fonctions `async` exportées ; toujours `authorizeRole(...)` (ou `ouvrirSession()` + garde de `lib/roles.ts`) **puis** `schema.safeParse(...)` en tête, dans l'ordre du §3.6 ; retour `{ success, error? }` ; `redirect()` hors `try`.
- **Auth** : session WordPress (cookie `wordpress_logged_in*`) contrôlée par `src/proxy.ts` puis `ouvrirSession()` (`lib/auth-server.ts`, mis en cache par requête avec `cache` de React). Une action ou une page ne se fie **jamais** au seul `proxy` : elle revérifie le rôle.
- **Rôles** : `UserRole` (Prisma) + listes et prédicats de `lib/roles.ts` (`ROLES_ADMIN`, `ROLES_ENCADRANT`, `estEncadrant`…) ; jamais une comparaison de chaîne recopiée.
- **Prisma** : un seul client (`lib/prisma.ts`), utilisé seulement dans `services/` et `lib/` côté serveur. `select` ciblé, lectures indépendantes en `Promise.all`. Schéma modifié → migration (`npx prisma migrate dev --name <nom>`), jamais `db push` sur une base partagée.
- **Code serveur uniquement** : `lib/prisma.ts`, `lib/auth-server.ts`, `lib/wordpress-auth.ts` et chaque fichier de `services/` commencent par `import "server-only"` (l'import par un composant client fait échouer le build, §6). Les fonctions pures de `lib/` n'en ont pas besoin.
- **Formulaires** : `react-hook-form` + `zodResolver` + schéma Zod ; la même contrainte est **revalidée côté serveur** dans l'action (le client n'est jamais cru). Enveloppe de modal : `components/admin/FormModal.tsx`. Ouverture et remise à zéro : `components/ui/useOuvertureModal.ts` (aussi utilisé hors admin, par la modale d'une justification du chef) donne une `key` neuve (`modale.cle`) à chaque ouverture, les valeurs initiales viennent de `useForm({ defaultValues })`, et fermer ne vide pas la cible (le titre reste le même pendant l'animation de sortie). Pas de deuxième approche (`useActionState`, `<form action>`) en parallèle.
- **Effets** : `useEffect` sert **uniquement** à se synchroniser avec un système externe (API du navigateur, widget non-React, abonnement), avec une fonction de cleanup quand il y a quelque chose à nettoyer. Jamais pour :
  - calculer une valeur dérivée de props ou d'un state → la calculer pendant le rendu ;
  - réagir à un clic ou un envoi → le code va dans le `handle…` ;
  - réinitialiser un state quand une prop change → une `key` sur le composant (modèle : `useOuvertureModal`) ;
  - consommer **une seule fois** une valeur arrivée par les props (un lien profond qui ouvre une fenêtre) → un état drapeau et un `setState` gardé par ce drapeau pendant le rendu, ni effet ni ref ; une `key` rouvrirait la fenêtre à chaque lien (modèle : `ReferentDashboardClient`, `lienProfondConsomme`) ;
  - lire une valeur du navigateur qui change (`matchMedia`) → `React.useSyncExternalStore`, avec un `getServerSnapshot` égal à la valeur du premier rendu (modèle : `GrilleEcussons`) ;
  - charger des données → la page serveur (§4).
  Un **rechargement périodique** reste un effet légitime pour un écran de messagerie (le fil de discussion, ADR-0007 décision 3, modèle : `useDiscussionThread`) : `setState` seulement dans un callback asynchrone (jamais dans le corps de l'effet), résultat ignoré au démontage, intervalle et écouteur nettoyés. Un autre **rechargement périodique de données** (intervalle qui rafraîchit ou appelle une action) est interdit (`montage.test.ts`) ; un intervalle d'animation reste permis.
  Test rapide : si un effet ne fait qu'un `setState` à partir d'autres props ou states, on le supprime. (Référence : react.dev, « You Might Not Need an Effect ».)
  Exceptions admises, **sans `setState`** et sans rien à nettoyer :
  - journaliser l'erreur dans un `error.tsx` (`ErreurPage`), motif donné par la doc de Next (`error.md`) ;
  - un effet joué **parce que le composant s'affiche**, pas à cause d'une action de l'utilisateur : nettoyer l'adresse après un lien profond (`window.history.replaceState`, API History que Next intègre à son routeur) et marquer « lu » ce que l'arrivée par ce lien a montré (`markNotificationsAsReadForJustification`). Modèle : les deux effets de `DashboardClient`. Aucun clic ne les porte, donc il n'y a pas de `handle…` où les mettre ; l'échec du marquage ne se montre pas (l'utilisateur n'a rien à corriger, comme un effet après le commit, §3.5). Même motif : `RafraichirALaNavigation` (`router.refresh()` à **chaque changement d'adresse**, chemin ou paramètres, sauf à la première charge), monté **une seule fois** dans `AppClientLayout` : **aucun écran ne le monte lui-même** (un test échoue sinon, ADR-0007). Un layout partagé n'est pas re-rendu par une navigation : sans ce rafraîchissement, ses compteurs sont périmés à la première visite d'une page.
- **State** : au plus près de là où il sert ; une valeur calculable à partir d'un autre state n'est pas un state ; un filtre ou un onglet qui doit survivre au rechargement va dans les `searchParams`.
- **Mémoïsation** : si le React Compiler est activé (`next.config`), pas de `useMemo`, `useCallback` ni `memo()` par défaut ; sinon, seulement pour un calcul réellement coûteux. Dans les deux cas, une exception porte sa raison dans le nom ou dans `docs/`.
- **React 19** : `ref` est une prop normale (plus de `forwardRef`) ; un contexte se fournit avec `<MonContexte value={…}>` (plus de `.Provider`).
- **Pages** : toutes se ressemblent, une page qui fait la même chose qu'une autre d'une autre manière est un écart à corriger. Elle s'écrit avec `PageEnveloppe` (colonne et espacement ; un `div`, jamais un `<main>` : `AppClientLayout` en pose déjà un), `PageEntete` (le seul `<h1>` de la page, avec description et action ; taille unique dans `CLASSES_TITRE_PAGE`) et `EtatVide` pour une liste ou une section vide. Jamais un `<h4>` en guise de titre ni un « Aucun… » écrit à la main (les `emptyContent` d'un tableau HeroUI et les replis d'un champ restent tels quels). Un titre masqué sur téléphone prend `CLASSES_MASQUE_SUR_MOBILE` (`sr-only md:not-sr-only` : un lecteur d'écran le lit encore) et **ne porte aucune marge** : `md:not-sr-only` fait `margin: 0`, la marge va sur un conteneur (`md:mb-6`). Un `error.tsx` passe par `ErreurPage` et son `retry` (la doc de Next le recommande à `reset()`, qui ne re-récupère pas les données du serveur) ; le seul `error.tsx` de `(app)/` couvre toutes les pages de l'app, barre latérale conservée. **Une page n'a qu'une balise `<main>`** : `AppClientLayout` pose celle de l'app, le layout racine n'en pose pas, et un écran plein hors de l'app (404, non-membre, erreur du layout) passe par `EcranMessage` avec `gabarit="ecran"`, qui est son `<main>` ; `ErreurPage` dans `(app)/` garde le gabarit `page` (un `div`). `app/balise-main.test.ts` lit les sources et échoue si une autre balise `<main>` apparaît.
- **UI** : HeroUI + composants de `@/components/ui` ; Tailwind 4 pour la mise en page ; couleurs via les tokens du thème (`bg-dashboard-panel`, `text-default-500`), pas de couleur en dur. `clsx` / `tailwind-variants` pour les classes conditionnelles. Un ensemble de classes répété trois fois devient un composant.
- **Icônes** : `Icon` de `@/lib/icons` (set Solar, généré par `npm run build:icons`), pas d'import direct d'Iconify.
- **Images** : `next/image` ; `<img>` seulement avec `eslint-disable-next-line @next/next/no-img-element -- <raison>`.
- **Textes** : en français, en dur dans les composants ; métadonnées de page via `export const metadata`.
- **Accessibilité** : un bouton est un `<button>` (ou `Button` HeroUI), un lien un `Link` ; jamais de `div` cliquable ; chaque champ a un label.
- **Fichiers** : composants React en `PascalCase.tsx` ; `lib/`, `services/`, `actions/` en `kebab-case` avec suffixe de rôle (`.service.ts`, `.actions.ts`) ; fichiers de routes selon les conventions Next (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `route.ts`) ; dossiers privés préfixés `_` (`_components`, `_actions`).
- **Tests (Vitest, environnement `node`)** :
  - chaque fonction pure de `lib/`, chaque service a son `.test.ts` à côté du fichier, et chaque Server Action est couverte par un test de refus (rôle refusé, données invalides, « ni service ni revalidation »), puis par la revalidation **de son écriture** en cas de succès (`verifierRevalidation`, `test/ecrans-revalides.ts` : compare aux écrans de l'écriture attendue, pas un simple « a été appelée » ; modèle : `actions/etape/etape.actions.test.ts` ; pour l'admin, `_actions/droits.actions.test.ts`) ; Prisma est mocké dans les tests de service (modèle : `services/etape.service.test.ts`) ; `server-only` est neutralisé dans la config Vitest (§6). **Un module issu d'un éclatement emporte tous ses tests dans son propre `.test.ts`** ; seul un scénario d'ADR qui traverse plusieurs modules reste dans le fichier du point d'entrée, et son `describe` le dit.
  - **Seule exception** : un test de contrainte du schéma, nommé `*.integration.test.ts` (`lib/contraintes-schema.integration.test.ts`), qui touche la vraie base : il ne tourne que si `DATABASE_URL` désigne `localhost` ou `127.0.0.1`, travaille dans une transaction toujours annulée et saute (sans échouer) si la base est injoignable ou n'est pas locale, **en affichant la raison** (`IGNORÉ : …`) : `vitest.config.ts` fixe le reporter `default`, car le reporter automatique des environnements d'agent masque les messages des tests qui réussissent ou sont ignorés.
  - Un bug se prouve d'abord par un test qui échoue, puis se corrige.
  - **Un composant d'affichage sans état** se teste dans ce même environnement : `renderToStaticMarkup(createElement(Composant, props))` dans un `.test.ts` (modèle : `components/ui/page-entete.test.ts`). **Un test de composant qui affiche une valeur reçue en prop en essaie au moins deux**, sinon une valeur écrite en dur le fait passer. Il n'y a ni jsdom ni testing-library, donc ce qui dépend d'un effet, d'un clic ou d'un état ne se teste pas ainsi (`docs/refacto-qualite.md`, règle 9 et zone 7 ; `docs/outils-de-test-ecran.md`).
  - **Un test de refus vérifie le motif** : le message (ou le code) est exporté sous un nom (`MESSAGE_REFUS_ROLE_PROPRE`) et le test le compare à cette constante, sinon n'importe quel autre refus le fait passer.
  - Un cas d'ADR = un test, nommé d'après la ligne qu'il prouve. **Un invariant d'ADR se vérifie dans la requête et dans un test** : « jamais l'Étape 3 dans cette liste » se pose dans le `where` de la requête (et un test verrouille ce `where`), pas dans l'espoir que les écritures le respectent. De même, une écriture qui change le statut d'une justification vérifie le **statut de départ** attendu (`refusDeStatutDeDepart`, `lib/statut-de-depart.ts`), pas seulement l'état d'arrivée, avec un test de refus par statut.
  - **Un test d'échec simule la panne chez l'appelant, avec la vraie interface** (`vi.importActual` de `prevenir.service`, `notification.createMany` qui rejette) : un mock qui ne lève jamais prouve l'ordre des appels, pas la tenue en cas de panne (modèle : le bloc « une panne de notification ne fait pas échouer l'action » de `services/discussion.service.test.ts`).
  - **Une fixture de mock ne contient jamais une valeur qu'un vrai appel ne renvoie pas, pour faire passer une assertion** : si le test ne tient qu'avec elle, c'est le test ou le code qui est faux, pas la fixture.
  - **Un test de concurrence ne simule une P2002 que pour une collision que la base peut réellement produire** : une **autre** ligne détient la clé, pas la même ligne qui reçoit deux fois la même valeur (modèle : le bloc « deux requêtes de la première connexion en même temps » de `services/compte.service.test.ts`).

---

## 6. Ce que l'outillage vérifie

Mis en place par la phase 0 du refacto qualité (`docs/prompts-refacto.md`). Si une ligne de ce tableau ne correspond pas à la config réelle, c'est la config qui est corrigée.

| Règle du guide | Outil | Effet |
|---|---|---|
| Typage strict, pas de `any` | `tsc --noEmit` (`strict`) + `@typescript-eslint/no-explicit-any` | erreur |
| Règles des hooks, règles du React Compiler | `eslint-plugin-react-hooks` (preset recommandé) | erreur |
| Directive sans raison après `--` ; `@ts-expect-error` sans description (10 caractères au moins), `@ts-ignore` et `@ts-nocheck` | `@eslint-community/eslint-plugin-eslint-comments` (`require-description`) ; `@typescript-eslint/ban-ts-comment` | erreur |
| `TODO` / `FIXME` dans le code | `no-warning-comments` | erreur |
| `console.log` | `no-console` (autorise `warn`, `error`) | erreur |
| `alert()` / `confirm()` | `no-alert` | erreur |
| Composant client qui importe un service ou Prisma | `import "server-only"` (§5) | build en échec |
| Page ou action qui importe `@/lib/prisma` directement | `no-restricted-imports` sur `src/app/**` et `src/actions/**` | erreur |
| `envoyerParSmtp` (`@/services/email.service`) importé ailleurs que dans `services/prevenir.service.ts` | `no-restricted-imports` | erreur |
| `revalidatePath` importé de `next/cache` ailleurs que dans `lib/revalidation.ts` (les `.test.ts` peuvent l'importer pour vérifier ses appels) | `no-restricted-imports` | erreur |
| Écriture dans `prisma.notification` (`create`, `update`, `upsert`, `delete`, leurs variantes `…Many`) hors de `services/prevenir.service.ts` et `services/notification.service.ts` | `no-restricted-syntax` | erreur |
| Écriture de validation d'un `ChefEtapeStatut` (`statut`, `origine`, `valideeAt`, `valideeParId` ou `valideePar` dans `data`, `create` ou `update`) hors de `services/chef-etape-statut.service.ts`. Fermée aussi : un argument, un `data`, un `create` ou un `update` qui n'est pas un objet littéral, un `...`, un élément de tableau qui n'est pas un objet littéral (la règle ne verrait pas ce qu'ils contiennent). **Limites connues** : la règle lit les appels écrits `….chefEtapeStatut.<méthode>(` ; un alias (`const t = prisma.chefEtapeStatut`), un client déstructuré (`const { chefEtapeStatut } = prisma`), un accès par crochets, une écriture imbriquée depuis un autre modèle (`user.update({ data: { statutsEtapes: … } })`), `delete`, `deleteMany` et le SQL brut lui échappent | `no-restricted-syntax` ; verrouillée par `lib/regles-eslint.test.ts` | erreur |
| Signaux d'alerte (§3.4) | `max-lines` 250, `max-params` 3, `max-lines-per-function` 30 dans `lib/`, `services/`, `actions/`, les `_actions/` d'`app/`, les Route Handlers (`route.ts`) et les `.ts` de `components/` (hooks), ~150 dans les `.tsx`. **Limite connue** : les autres `.ts` (`proxy.ts`, `instrumentation.ts`, `config/`, `types/`, les fichiers de logique d'une page) n'ont aucun seuil de fonction | warning |
| Code mort : fichiers, exports, dépendances inutilisés | Knip (`knip.json`) | erreur |
| Forme du code | Prettier + ESLint (`npm run lint` corrige) | auto |

**`npm run check`** enchaîne : `tsc --noEmit` → `eslint .` (sans `--fix`) → `knip` → `vitest run` → `next build`. Une tâche n'est terminée que s'il passe.

Quand l'outillage évolue (nouvelle règle, seuil modifié), ce tableau est mis à jour dans la même modification. Une règle désactivée localement porte sa raison après `--`. Une règle `no-restricted-syntax` liste ses limites connues dans sa ligne : une règle syntaxique ne voit ni alias, ni déstructuration, ni écriture imbriquée par une relation.

### Exceptions déclarées

Toute exception à une règle d'outillage (`ignores` d'ESLint, `ignoreDependencies` ou `entry` de Knip, alias de Vitest) est justifiée dans `docs/exceptions-outillage.md`, parce qu'un fichier de configuration JSON ne peut pas porter de commentaire : la ligne de config comme sa justification se retirent dans la même modification que ce qui la rendait nécessaire.

---

## 7. Travailler avec Claude Code

- **Avant d'écrire** : relire les fichiers de référence (§1) du sujet traité et une page voisine.
- **Plus d'un fichier touché** : mode plan d'abord, puis exécution.
- **Après avoir écrit** : `npm run check`, puis, pour un changement qui touche plusieurs fichiers, le sous-agent `relecteur-qualite` sur le diff.
- **Toujours comprendre ce qui est livré** : chaque modification importante est expliquée (problème, choix, pourquoi c'est mieux) avant d'être commitée. Un code qu'on ne sait pas expliquer n'est pas terminé.
