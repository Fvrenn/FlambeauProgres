---
status: accepted
remplace: la ligne « Tout ce que fait ADMIN, ces deux rôles le font » de docs/etape-3-profils.md
---

# Seul l'admin change les rôles ; la Commission gère l'administration, le Coordinateur la lit

L'ADR-0003 dit que le rôle est une donnée de l'app, administrée dans `/admin/users`. Il ne dit pas
**qui** y a accès. Or `ROLES_ADMIN` contient `COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL`
(`docs/etape-3-profils.md`, « Droits Admin ») : jusqu'ici, ces deux rôles pouvaient donner n'importe
quel rôle à n'importe qui, y compris `ADMIN` — et à eux-mêmes —, assigner des référents, modifier les
étapes et **supprimer des objectifs**, ce qui efface en cascade les justifications des chefs. Un rôle
décide de tout (espaces, droit d'évaluer, droit de valider) : donner ce pouvoir à un rôle
d'encadrement revenait à lui donner tous les autres.

Nous le restreignons, **côté serveur**, à ce que chaque rôle fait réellement.

## Les rôles

| Rôle | Changer un rôle | Assigner ou retirer un référent | Autres écrans de `/admin` |
| --- | --- | --- | --- |
| `ADMIN` | **tout changement**, sauf le sien et sauf ce qui laisserait zéro `ADMIN` | oui | tout |
| `COMMISSION_FORMATION` | **uniquement** `CHEF` → `REFERENT` (nommer un référent) et `REFERENT` → `CHEF` (retirer le rôle de référent) | oui | tout |
| `COORDINATEUR_NATIONAL` | **aucun** | **non** | **tableau de bord, en lecture seule** |
| `REFERENT`, `CHEF` | aucun | non | aucun (ils n'ont pas accès à `/admin`) |

Conséquences, qui sont toutes des **refus**, jamais des silences :

- **personne ne modifie son propre rôle**, administrateur compris, et **personne ne change un rôle en
  le même** (`MESSAGE_REFUS_ROLE_INCHANGE`) ;
- **un changement qui laisserait zéro `ADMIN` est refusé**, quel que soit l'acteur ;
- la Commission ne **donne** jamais `ADMIN`, `COMMISSION_FORMATION` ni `COORDINATEUR_NATIONAL`, et ne
  **retire** jamais l'un de ces trois rôles à quelqu'un d'autre ;
- **devenir `CHEF` retire toutes ses assignations**, dans la même transaction (c'est le cas de
  `REFERENT` → `CHEF`, mais aussi d'`ADMIN` ou de `COMMISSION_FORMATION` → `CHEF`) : un `CHEF`
  n'a plus aucune ligne `EtapeReferent`, donc plus aucune notification. Passer d'un rôle
  d'encadrement à un autre (par exemple `REFERENT` → `COMMISSION_FORMATION`) conserve ses assignations
  réelles ;
- le refus se calcule sur le rôle **actuel de la cible lu en base**, et le nombre d'`ADMIN` est compté
  dans la même transaction (niveau d'isolation `Serializable`), jamais sur ce que le navigateur annonce.

## Les écrans de `/admin`

Décision du 30/11/2026, appliquée dans les **pages** (`exigerRole`) et dans les **actions**
(`authorizeRole`), avec `ROLES_GESTION_ADMIN` (`ADMIN`, `COMMISSION_FORMATION`) et
`peutGererAdministration` (`lib/roles.ts`) :

| Écran | Commission | Coordinateur |
| --- | --- | --- |
| `/admin/dashboard` | oui (lecture) | oui (lecture) ; pas d'« Accès rapide », la barre latérale n'affiche que ce tableau de bord |
| `/admin/users` | oui : lecture, nommer et retirer des référents | **non** |
| `/admin/etapes`, `/admin/etapes/[id]` | oui : créer, modifier, supprimer étapes et objectifs (voir le garde-fou) | **non** |
| `/admin/assignations` | oui | **non** |
| `/admin/formations` | oui | **non** |

Le **menu de rôle** de `/admin/users` n'affiche que les rôles que l'acteur peut donner à cette
cible : la liste est calculée côté serveur (`rolesDonnables`, jointe à chaque utilisateur par
`UserService.listForAdmin`) ; un utilisateur dont rien ne peut changer n'a pas de bouton « modifier ».
Le serveur refuse de toute façon un rôle qui ne figurerait pas dans la liste.

## La Commission peut être référente (décision du 30/11/2026)

**Un membre de la Commission peut être assigné à une Étape 2, y compris par lui-même** : être
référent d'une étape n'est pas réservé au rôle `REFERENT` (ADR-0001, lignes 4 et 5). Une fois assignée,
elle ouvre, évalue et valide les dossiers des chefs de cette étape comme un référent. Elle ne
**peut toujours pas évaluer ni valider son propre dossier** (ADR-0001, ligne 15) : la règle « personne
n'évalue ni ne valide son propre dossier, sauf l'admin » ne dépend pas de la façon dont on est devenu
référent. Un test garde chacune de ces deux moitiés.

## Garde-fou : aucune donnée de chef n'est effacée par la gestion du référentiel

**Supprimer un objectif qui a déjà des justifications est refusé, pour tous les rôles**, administrateur
compris, à **deux niveaux** :

- **l'application** refuse avec un message qui l'explique (`MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS`) ; le
  comptage et la suppression se font dans la même transaction (`Serializable`) ;
- **la base** refuse aussi : la clé étrangère `justifications.objectifId` est en `ON DELETE RESTRICT`
  (migration `20261130140000_justification_objectif_restrict`, `onDelete: Restrict` dans le schéma). Aucun
  autre chemin, présent ou futur, ne peut effacer une justification en supprimant son objectif.

Conséquence **vérifiée par un test** (ligne 42) : supprimer une **étape** qui porte un objectif avec
justification échoue aussi, la base la refuse (rien ne le fait aujourd'hui, il n'existe aucune suppression
d'étape dans l'app). Le seed, lui, vide les
justifications avant les objectifs (`prisma/seed.ts`) et fonctionne toujours, y compris sur une base
qui contient déjà des justifications.

Ces garde-fous restent **tant que l'archivage des objectifs n'existe pas** ; la suite est décrite dans
`docs/evolution-referentiel.md`.

## Où c'est appliqué

- `lib/changement-role.ts` : `refusChangementRole` (fonction pure, `null` ou le **motif**) et
  `rolesDonnables`. Cinq motifs, dans cet ordre : `MESSAGE_REFUS_ROLE_AUCUN_DROIT`, `MESSAGE_REFUS_ROLE_PROPRE`,
  `MESSAGE_REFUS_ROLE_INCHANGE`, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` (Commission seulement), puis
  `MESSAGE_REFUS_ROLE_DERNIER_ADMIN` (et `MESSAGE_UTILISATEUR_INTROUVABLE` côté service). `rolesDonnables`
  est exactement la liste des rôles que `refusChangementRole` accepte : un test le vérifie pour tous les
  acteurs, toutes les cibles et tous les rôles.
- `UserService.updateRole({ acteur, userId, role })` : une transaction qui lit la cible, compte les
  `ADMIN`, applique la règle, écrit le rôle et retire les assignations si le nouveau rôle n'est pas un
  rôle d'encadrement. L'action `updateUserRole` ne fait que passer l'acteur.
- `AssignationService.assign` / `remove` : `peutGererAdministration`, motif `MESSAGE_REFUS_ASSIGNATION`.
  `assign` refuse aussi une personne **inconnue** (`MESSAGE_UTILISATEUR_INTROUVABLE`) et une personne qui
  **n'est pas un encadrant** (`MESSAGE_ASSIGNE_NON_ENCADRANT`, rôle lu en base) : on n'assigne qu'un
  `REFERENT`, un membre de la Commission, un Coordinateur ou un `ADMIN`. **Ordre des refus** : le droit de
  l'acteur (sans toucher à la base), puis l'étape (une Étape 2), puis la personne : un acteur sans droit ne
  peut donc pas sonder les identifiants. La lecture du rôle et la création de l'assignation se font dans
  la **même transaction `Serializable`**, comme `updateRole` : un changement de rôle concurrent ne peut pas
  laisser une assignation à un `CHEF`.
- `ObjectifService.remove` : refus `MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS` ; et la contrainte de base.
- Pages et actions de `/admin` : voir le tableau des écrans.

## Cas à tester

Un test par ligne, qui vérifie le **motif** du refus et non seulement l'échec ; le titre du test commence
par « ADR-0005 ligne N : » (l'ADR-0001 a lui aussi des lignes numérotées).

| # | Acteur | Changement | Attendu |
| --- | --- | --- | --- |
| 1 | `ADMIN` | n'importe quel rôle vers n'importe quel rôle, sur un autre | autorisé |
| 2 | `COMMISSION_FORMATION` | `CHEF` → `REFERENT` | autorisé |
| 3 | `COMMISSION_FORMATION` | `REFERENT` → `CHEF` | autorisé |
| 4 | `COMMISSION_FORMATION` | nommer un `ADMIN` | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 5 | `COMMISSION_FORMATION` | nommer un `COMMISSION_FORMATION` | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 6 | `COMMISSION_FORMATION` | nommer un `COORDINATEUR_NATIONAL` | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 7 | `COMMISSION_FORMATION` | retirer le rôle `ADMIN` à un autre | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 8 | `COMMISSION_FORMATION` | retirer le rôle `COMMISSION_FORMATION` à un autre | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 9 | `COMMISSION_FORMATION` | retirer le rôle `COORDINATEUR_NATIONAL` à un autre | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 10 | `COMMISSION_FORMATION` | modifier **son propre** rôle | refusé, `MESSAGE_REFUS_ROLE_PROPRE` |
| 11 | `COMMISSION_FORMATION` | faire d'un `REFERENT` un `ADMIN` | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` |
| 12 | `COORDINATEUR_NATIONAL` | n'importe quel changement | refusé, `MESSAGE_REFUS_ROLE_AUCUN_DROIT` |
| 13 | `REFERENT` ou `CHEF` | n'importe quel changement, par requête forgée | refusé au niveau du service, `MESSAGE_REFUS_ROLE_AUCUN_DROIT` (par l'action, `authorizeRole` les arrête avant : « Non autorisé ») |
| 14 | tout acteur | cible inexistante | refusé, `MESSAGE_UTILISATEUR_INTROUVABLE`, rien n'est écrit |
| 15 | `ADMIN` | assigner ou retirer un référent | autorisé |
| 16 | `COMMISSION_FORMATION` | assigner ou retirer un référent | autorisé |
| 17 | `COORDINATEUR_NATIONAL` | assigner ou retirer un référent | refusé, `MESSAGE_REFUS_ASSIGNATION`, rien n'est écrit |
| 18 | `REFERENT` ou `CHEF` | assigner ou retirer un référent, par requête forgée | refusé au niveau du service, `MESSAGE_REFUS_ASSIGNATION` (par l'action : « Non autorisé ») |
| 19 | `ADMIN` ou `COMMISSION_FORMATION` | un changement vers le **même** rôle (`CHEF` → `CHEF`) | refusé, `MESSAGE_REFUS_ROLE_INCHANGE` |
| 20 | `ADMIN` | modifier **son propre** rôle | refusé, `MESSAGE_REFUS_ROLE_PROPRE` |
| 21 | `ADMIN` | un changement qui laisserait zéro `ADMIN` (le dernier lu en base n'est plus `ADMIN`) | refusé, `MESSAGE_REFUS_ROLE_DERNIER_ADMIN` ; le comptage se fait dans la transaction, isolée au plus haut niveau. La Commission et le Coordinateur reçoivent avant lui leur propre motif (lignes 4 à 12) |
| 22 | `ADMIN` ou `COMMISSION_FORMATION` | n'importe quel rôle vers `CHEF` (`REFERENT` → `CHEF`, `ADMIN` → `CHEF`) | autorisé, **et** ses assignations sont supprimées dans la même transaction ; un refus ne supprime rien |
| 23 | `ADMIN` | `REFERENT` → un autre rôle d'encadrement | autorisé, ses assignations sont **conservées** |
| 24 | `ADMIN`, `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL` | liste des rôles proposés pour une cible | `ADMIN` : tous sauf le rôle actuel (rien pour lui-même ni pour le dernier `ADMIN`) ; Commission : l'autre rôle de la paire chef / référent, rien pour les autres ; Coordinateur : rien |

| # | Écran ou action | Commission | Coordinateur | Référent, chef |
| --- | --- | --- | --- | --- |
| 25, 26 | barre latérale de `/admin` | toutes les entrées (25) | **tableau de bord seul** (26) | pas de navigation admin |
| 27, 28 | `/admin/users` | ouvre | redirigé vers `/` | redirigé vers `/` |
| 29, 30 | `/admin/etapes` et `/admin/etapes/[id]` | ouvre | redirigé vers `/` | redirigé vers `/` |
| 31, 32 | `/admin/assignations` | ouvre | redirigé vers `/` | redirigé vers `/` |
| 33, 34 | `/admin/formations` | ouvre | redirigé vers `/` | redirigé vers `/` |
| 35 | les 12 actions de `/admin` (étapes, objectifs, formations, assignations, rôles) | passe la garde | « Non autorisé » | « Non autorisé » |
| 36 | `deleteObjectif` sur un objectif qui a des justifications | refusé, `MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS` pour **tous les rôles** | — | — |
| 37 | `deleteObjectif` sur un objectif sans justification | autorisé | — | — |
| 38 | espace `/admin` (layout) et `/admin/dashboard` | ouvre ; accès rapides de gestion affichés | ouvre ; **aucun accès rapide**, aucun lien `/admin/…` | redirigé vers `/` |

| # | Acteur | Cas | Attendu |
| --- | --- | --- | --- |
| 39 | `ADMIN` ou `COMMISSION_FORMATION` | assigner un `CHEF` à une étape | refusé, `MESSAGE_ASSIGNE_NON_ENCADRANT`, rien n'est écrit ; le rôle est lu en base |
| 40 | `ADMIN` | assigner une personne inconnue | refusé, `MESSAGE_UTILISATEUR_INTROUVABLE`, rien n'est écrit |
| 41 | `ADMIN` | assigner un `REFERENT`, un membre de la Commission, un Coordinateur ou un `ADMIN` | autorisé |
| 42 | la base elle-même | supprimer un objectif, ou l'étape qui le porte, quand une justification en dépend, sans passer par l'application | refusé par la base (erreur de clé étrangère, `P2003`), rien n'est perdu ; test d'intégration annulé par rollback, **ignoré** si la base n'est pas locale ou injoignable |
| 43 | `COMMISSION_FORMATION` | s'assigner elle-même à une Étape 2 (ou être assignée par l'admin) | autorisé ; une Étape 3 reste refusée (`MESSAGE_ETAPE_SANS_ASSIGNATION`) |
| 44 | `COMMISSION_FORMATION` assignée à une Étape 2 | évaluer et valider le dossier **d'un autre chef** ; évaluer ou valider **son propre** dossier | autorisé pour le dossier d'un autre ; refusé pour le sien (`MESSAGE_AUTO_EVALUATION_VALIDER`, `MESSAGE_AUTO_VALIDATION`) |

Les lignes 25 et 26 sont des tests de `lib/vue.test.ts` ; les lignes 27 à 34 et 38 sont dans
`admin/droits.pages.test.ts`, la ligne 35 dans `admin/_actions/droits.actions.test.ts`, les lignes 39 à 41 et 43
dans `services/assignation.service.test.ts`, la ligne 44 dans `services/validation-justification.service.test.ts` et
`services/validation-etape.service.test.ts` et la ligne 42 dans `lib/contraintes-schema.integration.test.ts`.

## Ce que cet ADR ne tranche pas


- **Les assignations déjà en base** d'un utilisateur qui n'est plus référent, et celles qui portent sur
  une étape qui n'est pas une Étape 2 : l'app ne les supprime pas, elles sont à lister avant la mise en
  ligne (voir la note de mise en ligne de `docs/refacto-qualite.md`).
- **La modification** du texte d'un objectif, de son type ou de son code : elle ne supprime aucune
  donnée mais peut changer le sens de ce qu'un chef a déjà soumis. C'est l'objet de
  `docs/evolution-referentiel.md`.
