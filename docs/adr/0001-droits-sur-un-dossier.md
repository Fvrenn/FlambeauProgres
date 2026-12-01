---
status: accepted
remplace: la ligne « Admins : accès aux deux espaces en lecture seule » de docs/espaces-commission-coordination.md
---

# Les droits sur un dossier se lisent sur l'assignation, pas sur le rôle

Le droit d'ouvrir, d'évaluer et de valider un dossier était recomposé à la main dans cinq
appelants (`lib/auth-guards.ts`, `discussion.service.ts`, `etape.service.ts`,
`referent.service.ts` ×2), chacun relisant l'assignation puis un prédicat de `lib/roles.ts`, et
le droit d'ouvrir un dossier existait sous quatre formes différentes selon la page.
Nous le ramenons à **un seul prédicat composable**, parce que `User.role` est un enum scalaire :
une personne qui est à la fois membre de la Commission Formation et référente d'une Étape 2 n'a
qu'un rôle, et seule la ligne d'assignation peut exprimer la seconde moitié de ce qu'elle est.

## La règle

```
estEncadrant(role)        = role ∈ { REFERENT, COMMISSION_FORMATION, COORDINATEUR_NATIONAL, ADMIN }
estReferentDe(user, etape) = user.role === "ADMIN"  ou  il existe EtapeReferent(user.id, etape.id)
```

L'admin est **référent de toutes les étapes d'office** : il n'a jamais besoin d'assignation. Ce
n'est pas un droit d'exception éparpillé dans le code, c'est le premier terme de `estReferentDe`.

| Action sur un dossier | Étape 2 | Étape 3 |
| --- | --- | --- |
| **ouvrir** | `estEncadrant` et `estReferentDe` | `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL` ou `ADMIN` |
| **évaluer** un objectif | `estEncadrant` et `estReferentDe` | `COMMISSION_FORMATION` ou `ADMIN` |
| **valider** l'étape | `estEncadrant` et `estReferentDe` | `COORDINATEUR_NATIONAL` ou `ADMIN` |

Deux règles transversales, qui ne dépendent pas du niveau de l'étape :

- **Personne n'évalue ni ne valide son propre dossier** (`user.id === chefId` ⇒ évaluation et
  validation refusées : valider ou annuler la validation d'une réalisation, valider l'étape), **sauf un
  admin** : il doit pouvoir essayer une fonctionnalité de bout en bout — déposer, évaluer, valider —
  sans ouvrir un deuxième compte. **Ouvrir** son propre dossier reste soumis aux lignes 1 à 14. La
  validation finale exige en plus un dossier complet et **non déjà validé** : une étape validée ne peut pas
  être revalidée (lignes 36 et 37). Le prédicat est unique :
  `peutTraiterDossierDe` (`lib/roles.ts`).
- **Un Jalon n'a pas de dossier** : ni ouverture, ni évaluation, ni validation. Allume-feu,
  Découvrir et Servir sont des Jalons.

Le dossier est cadré par l'**étape**, pas par le chef : il n'existe aucun lien entre un chef et un
référent dans le schéma, donc un encadrant qui peut ouvrir une étape peut ouvrir le dossier de
n'importe quel chef sur cette étape.

## Droits et destinataires sont deux questions séparées

Les droits de l'admin sont universels, **sa boîte de réception n'existe pas** — même s'il *suit* toutes
les Étapes 2 (voir « Étapes suivies » plus bas). La liste des
destinataires d'une notification se construit depuis les **assignations réelles** (plus la
Commission Formation sur l'Étape 3), jamais depuis le rôle : c'est la ligne `EtapeReferent` qui
fait le destinataire. **Sur une Étape 3, personne n'est assigné** : la Commission est destinataire
d'office d'un dépôt à évaluer (ligne 20), le Coordinateur National d'un dossier prêt à valider, et une ligne
d'assignation héritée (ligne 10) n'est pas lue (ADR-0006). Un admin sans assignation ne reçoit donc **ni cloche ni mail**, même s'il
peut tout ouvrir ; un admin qui possède une assignation réelle est prévenu pour cette étape-là,
comme n'importe qui.

Aujourd'hui `NotificationService.getEvaluateursEtape` construit une seule liste qui alimente à la
fois `notification.createMany` et l'envoi d'email : la séparation ci-dessus doit survivre au
découpage de ce module.

## Étapes suivies

« Étapes suivies » est la liste qui s'ouvre quand on clique sur son nom dans la barre latérale
(`ContextSwitcher`), et le périmètre de `/referent/suivi`. Elle se lit sur l'assignation, sauf pour
l'admin : référent de toutes les étapes d'office, il suit **toutes les Étapes 2**, sans assignation.
Elle ne contient jamais l'Étape 3 (ligne 10 : l'espace Référent ne l'ouvre pas ; elle se suit dans
`/commission` et `/coordination`) ni un Jalon.

C'est une liste d'**affichage**, pas de destinataires : l'admin suit toutes les étapes mais ne reçoit
toujours ni cloche ni mail sans assignation réelle (ligne 18). Une seule fonction la calcule,
`etapesSuivies(acteur)` (`services/acces.service.ts`), que `getUser()` appelle.

## Qui peut lire le fil d'une justification

> Section ajoutée et **validée le 30/11/2026** : elle reprend ce que les tests vérifient.

Un seul prédicat, `peutOuvrirJustification(acteur, justificationId)` (`services/acces.service.ts`),
décide de trois choses : **lire le fil** d'une justification, **y écrire** (avec la règle d'évaluation
des lignes 1 à 14 en plus) et **lire un fichier joint** (`/api/files/[id]`).

| # | Qui, sur quelle justification | Peut lire le fil et les fichiers |
| --- | --- | --- |
| 24 | le **chef propriétaire**, quel que soit son rôle | oui |
| 25 | un **autre chef** (rôle `CHEF`, pas propriétaire) | non |
| 26 | une justification **inexistante** | non, sans erreur serveur |
| 27 | un `REFERENT` sur une **Étape 2** | oui s'il y est assigné, non sinon |
| 28 | un `ADMIN` sur une **Étape 2** | oui, sans assignation |
| 29 | `COMMISSION_FORMATION` ou `COORDINATEUR_NATIONAL` sur une **Étape 2** non assignée | non |
| 30 | `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL` ou `ADMIN` sur une **Étape 3** | oui, sans assignation |
| 31 | un `REFERENT` sur une **Étape 3**, même assigné | non |

Pour une Étape 2 ou une Étape 3, c'est exactement le droit « ouvrir » des lignes 1 à 14 appliqué à la
justification ; seule la **ligne 24** ajoute une exception, le propriétaire, que le tableau des dossiers
ne prévoit pas (un chef n'ouvre pas un dossier, mais il lit le fil de ses propres justifications).

## Quels champs sont masqués, et pour qui

> Section ajoutée et **validée le 30/11/2026** : elle reprend ce que les tests vérifient.

Le navigateur ne reçoit que ce qu'il affiche. Le contenu est le même pour **tous ceux qui ont le droit
d'ouvrir** la ressource : aucun rôle ne voit plus de champs qu'un autre.

| # | Ressource | Champs envoyés | Champs masqués |
| --- | --- | --- | --- |
| 32 | **Fil d'une justification** (`getThread`, message posté) | de chaque message : l'auteur (`id`, `name`, `image`) et le fichier (`id`, `nomOriginal`, `mimeType`) | de l'auteur : email, groupe, rôle, identifiant plateforme, dates ; du fichier : chemin et nom de stockage, type, taille, dates |
| 33 | **Dossier** (`chargerDossier`) | le chef (`id`, `name`, `email`, `image`, `role`) et l'étape (`id`, `name`) | du chef : groupe, identifiant plateforme, dates ; de l'étape : tout le reste de la ligne |
| 34 | **Liste des utilisateurs** de `/admin/users` (administrateur et commission, ADR-0005) | `id`, `name`, `email`, `image`, `role`, `groupe`, et `rolesDonnables` (les rôles que l'acteur peut donner à cette personne) | identifiant plateforme, dates de synchronisation, état d'accueil |
| 35 | **Étapes suivies** (menu, périmètre du Suivi) | `id`, `name`, `image_src` | tout le reste de la ligne de l'étape |

Le dossier montre à l'encadrant l'**email** du chef : ce n'est pas masqué, c'est **voulu** (décision du
30/11/2026), pour que le référent puisse contacter le chef qu'il accompagne.

## Conséquence assumée

L'admin peut évaluer **et** valider une Étape 3, ce qui supprime le double regard que le livret
organise (la Commission vérifie, le Coordinateur valide) : un admin seul peut conduire un profil
d'Expert de bout en bout. C'est un choix, pas un effet de bord — l'admin a de toute façon accès à
la base, et l'objectif est qu'il puisse corriger un problème sans changer de rôle. Il n'est pas
attendu qu'il s'en serve en fonctionnement normal.

Cela **remplace** la décision « Admins : accès aux deux espaces en lecture seule (ils ne peuvent
ni évaluer ni valider l'Étape 3) » de `docs/espaces-commission-coordination.md`.

## Cas à tester

Un test par ligne ; son titre commence par « ADR-0001 ligne N : » (l'ADR-0005 a lui aussi des lignes
numérotées). Les lignes 1 à 17 portent sur les droits, les lignes 18 à 20 sur les
destinataires, les lignes 21 à 23 sur les étapes suivies, les lignes 24 à 31 sur la lecture du fil
d'une justification, les lignes 32 à 35 sur les champs envoyés au navigateur et les lignes 36 et 37 sur une
étape déjà validée.

| # | Rôle | Étape | Assigné | Ouvrir | Évaluer | Valider |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `CHEF` | Étape 2 | — | non | non | non |
| 2 | `REFERENT` | Étape 2 | oui | **oui** | **oui** | **oui** |
| 3 | `REFERENT` | Étape 2 | non | non | non | non |
| 4 | `COMMISSION_FORMATION` | Étape 2 | oui | **oui** | **oui** | **oui** |
| 5 | `COMMISSION_FORMATION` | Étape 2 | non | non | non | non |
| 6 | `COORDINATEUR_NATIONAL` | Étape 2 | oui | **oui** | **oui** | **oui** |
| 7 | `COORDINATEUR_NATIONAL` | Étape 2 | non | non | non | non |
| 8 | `ADMIN` | Étape 2 | **non** | **oui** | **oui** | **oui** |
| 9 | `CHEF` | Étape 3 | — | non | non | non |
| 10 | `REFERENT` | Étape 3 | oui (ligne en base) | non | non | non |
| 11 | `REFERENT` | Étape 3 | non | non | non | non |
| 12 | `COMMISSION_FORMATION` | Étape 3 | — | **oui** | **oui** | non |
| 13 | `COORDINATEUR_NATIONAL` | Étape 3 | — | **oui** | non | **oui** |
| 14 | `ADMIN` | Étape 3 | — | **oui** | **oui** | **oui** |
| 15 | tout rôle **sauf `ADMIN`**, **son propre** dossier | Étape 2 et Étape 3 | — | selon lignes 1-14 | **non** | **non** |
| 16 | `ADMIN`, **son propre** dossier | Étape 2 et Étape 3 | — | **oui** | **oui** | **oui** |
| 17 | tout rôle | Jalon | — | non | non | non |

| # | Cas de destinataire | Attendu |
| --- | --- | --- |
| 18 | `ADMIN` sans assignation, justification soumise sur une Étape 2 | ni notification ni email |
| 19 | `ADMIN` avec une assignation réelle sur cette Étape 2 | notification **et** email, comme un référent |
| 20 | `COMMISSION_FORMATION` sans assignation, justification soumise sur une Étape 3 | notification **et** email |

| # | Cas d'« Étapes suivies » | Attendu |
| --- | --- | --- |
| 21 | `ADMIN` sans aucune assignation | toutes les Étapes 2, dans l'ordre du parcours, sans assignation lue ; ni Étape 3 ni Jalon |
| 22 | `REFERENT` assigné à une seule Étape 2 | cette seule étape ; une ligne d'assignation sur une autre étape que l'Étape 2 est ignorée (la requête filtre le type), dans l'ordre du parcours |
| 23 | `COMMISSION_FORMATION` sans assignation | liste vide (aucune étape par le rôle) |

| # | Cas d'une étape **déjà validée** pour ce chef | Attendu |
| --- | --- | --- |
| 36 | `validerEtape2` ou `validerEtape3` (deux encadrants sur la même page de validation, ou appel direct) | refus ; `valideeParId`, `valideeAt` et `origine` intacts ; aucune notification ni email au chef |
| 37 | dernière pièce d'un dossier évaluée alors que l'étape est déjà validée pour ce chef (étape auto-déclarée sur la plateforme, objectif ajouté après coup) | « Dossier prêt à valider » n'est **pas** envoyé au Coordinateur National (ADR-0006, évènement 2) |

Règle écrite le 01/12/2026 : l'écran l'applique déjà (`chargerDossier` bloque la validation), **le service ne
l'applique pas encore** (`validerEtape2/3` et l'envoi de « Dossier prêt à valider »). Elle est à prouver par un
test qui échoue puis à corriger en zone 4 (`docs/refacto-qualite.md`, bugs 1 et 2).

La ligne 21 vaut aussi pour le périmètre de `/referent/suivi`, qui lit la même liste ; ce branchement
de page n'est pas testable automatiquement (pas de rendu de page en test) et reste à vérifier à la main.

Deux cas de robustesse à couvrir au passage, aujourd'hui non testés : une étape inexistante et un
chef inexistant doivent être refusés, pas produire une erreur serveur.

## Hors périmètre

`Etape.actif` n'est contrôlé qu'à deux endroits, tous deux des filtres de liste
(`suivi-etape3.service.ts`, `suivi.service.ts`), jamais à l'ouverture ni à la validation d'un
dossier — et aucun écran ne permet de le passer à `false`. Cet ADR ne tranche pas le cas d'une
étape désactivée : il n'existe pas d'état qui le produise aujourd'hui.
