---
status: accepted
remplace: la ligne « Tout ce que fait ADMIN, ces deux rôles le font » de docs/etape-3-profils.md, pour les rôles et les assignations seulement
---

# Seul l'admin change les rôles ; la Commission nomme les référents

L'ADR-0003 dit que le rôle est une donnée de l'app, administrée dans `/admin/users`. Il ne dit pas
**qui** y a accès. Or `ROLES_ADMIN` contient `COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL`
(`docs/etape-3-profils.md`, « Droits Admin ») : jusqu'ici, ces deux rôles pouvaient donner n'importe
quel rôle à n'importe qui, y compris `ADMIN` — et à eux-mêmes — et assigner des référents. Un rôle
décide de tout (espaces, droit d'évaluer, droit de valider) : donner ce pouvoir à un rôle d'encadrement
revenait à lui donner tous les autres.

Nous le restreignons, **côté serveur**, à ce que chaque rôle fait réellement.

## La règle

| Rôle | Changer un rôle | Assigner ou retirer un référent sur une étape |
| --- | --- | --- |
| `ADMIN` | **tout changement**, sur n'importe qui | oui |
| `COMMISSION_FORMATION` | **uniquement** `CHEF` → `REFERENT` (nommer un référent) et `REFERENT` → `CHEF` (retirer le rôle de référent) | oui |
| `COORDINATEUR_NATIONAL` | **aucun** | **non** |
| `REFERENT`, `CHEF` | aucun (ils n'ont pas accès à `/admin`) | non |

Conséquences pour la Commission, qui sont toutes des **refus**, jamais des silences :

- elle ne **donne** jamais `ADMIN`, `COMMISSION_FORMATION` ni `COORDINATEUR_NATIONAL` ;
- elle ne **retire** jamais l'un de ces trois rôles à quelqu'un d'autre ;
- elle ne modifie **jamais son propre rôle**, même vers un rôle qu'elle aurait le droit de donner.

Le refus se calcule sur le rôle **actuel de la cible lu en base**, jamais sur celui que le navigateur
annonce.

## Où c'est appliqué

- `refusChangementRole({ acteur, cible, nouveauRole })` (`lib/roles.ts`) : fonction pure, qui renvoie
  `null` ou le **motif** du refus. Trois motifs distincts : `MESSAGE_REFUS_ROLE_PROPRE`,
  `MESSAGE_REFUS_ROLE_RESERVE_ADMIN`, `MESSAGE_REFUS_ROLE_AUCUN_DROIT`.
- `UserService.updateRole({ acteur, userId, role })` : lit la cible, applique la règle, n'écrit
  qu'après. L'action `updateUserRole` ne fait que passer l'acteur.
- `peutGererAssignations(role)` (`lib/roles.ts`) et `AssignationService.assign` / `remove` : même
  principe, motif `MESSAGE_REFUS_ASSIGNATION`.

Le garde-fou d'accès aux pages reste `ROLES_ADMIN` : la règle ci-dessus s'applique **à l'intérieur**
des écrans que ces rôles voient encore.

## Cas à tester

Un test par ligne, qui vérifie le **motif** du refus et non seulement l'échec.

| # | Acteur | Changement | Attendu |
| --- | --- | --- | --- |
| 1 | `ADMIN` | n'importe quel rôle vers n'importe quel rôle | autorisé |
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
| 14 | tout acteur | cible inexistante | refusé, « Utilisateur introuvable », rien n'est écrit |
| 15 | `ADMIN` | assigner ou retirer un référent | autorisé |
| 16 | `COMMISSION_FORMATION` | assigner ou retirer un référent | autorisé |
| 17 | `COORDINATEUR_NATIONAL` | assigner ou retirer un référent | refusé, `MESSAGE_REFUS_ASSIGNATION`, rien n'est écrit |
| 18 | `REFERENT` ou `CHEF` | assigner ou retirer un référent, par requête forgée | refusé au niveau du service, `MESSAGE_REFUS_ASSIGNATION` (par l'action : « Non autorisé ») |
| 19 | `COMMISSION_FORMATION` | un changement vers le **même** rôle (`CHEF` → `CHEF`) | refusé, `MESSAGE_REFUS_ROLE_RESERVE_ADMIN` : seuls `CHEF` → `REFERENT` et `REFERENT` → `CHEF` sont permis |

## Ce que cet ADR ne tranche pas

- **L'admin peut modifier son propre rôle**, y compris se retirer `ADMIN` en étant le dernier : la règle
  ne l'interdit pas. À décider si on veut un garde-fou « au moins un admin ».
- **Retirer le rôle de référent ne retire pas ses assignations.** Un `REFERENT` redevenu `CHEF` garde ses
  lignes `EtapeReferent` : il n'a plus aucun droit (`droitsSelonRole` exige `estEncadrant`), mais
  `getEvaluateursEtape` le compte encore parmi les destinataires d'une justification. À traiter avec
  la zone 3 (destinataires).
- **Une course entre deux changements de rôle.** `updateRole` lit la cible puis écrit sans condition :
  si un admin change la cible entre les deux, la Commission peut écraser ce changement. Atténuation
  possible : écrire avec `updateMany({ where: { id, role: roleLu } })` et refuser si rien n'a changé.
- **Assigner n'importe quel utilisateur.** `AssignationService.assign` ne vérifie pas que la personne
  est un encadrant ni que la Commission ne s'assigne pas elle-même : une requête forgée peut assigner
  un `CHEF`, qui devient alors destinataire des notifications. Pas d'escalade de droits (la Commission
  peut nommer un référent de toute façon), mais un destinataire indu, à traiter en zone 3.
- **Les autres écrans de `/admin`** que la Commission et le Coordinateur voient encore. Liste des écrans
  et de leurs effets en annexe : chacun doit recevoir sa propre décision, page par page, avant de
  rester ouvert.

## Annexe — ce que `/admin` permet aujourd'hui à ces deux rôles (décision en attente)

| Écran | Ce qu'il permet (hors règle ci-dessus) |
| --- | --- |
| `/admin/dashboard` | Lecture : effectifs par rôle, nombre d'étapes et d'objectifs, étapes sans référent. |
| `/admin/users` | Lecture de **tous les membres** (nom, email, groupe, rôle) ; changement de rôle selon la règle ci-dessus. |
| `/admin/etapes` | Créer une étape (numéro, nom, description, ordre, valeur plateforme, icône, objectifs), la modifier, changer la couleur de son écusson. |
| `/admin/etapes/[id]` | Créer, modifier et **supprimer des objectifs**. Supprimer un objectif supprime en cascade les justifications des chefs, leurs messages et leurs fichiers. |
| `/admin/assignations` | Assigner / retirer un référent : autorisé à la Commission, refusé au Coordinateur par la règle ci-dessus (l'écran s'affiche mais l'action échoue). |
| `/admin/formations` | Créer, modifier et supprimer les cartes de formation affichées aux chefs. |
