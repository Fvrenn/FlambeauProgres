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
| **ouvrir** | `estEncadrant` et `estReferentDe` ; **en lecture seule** (lignes 38 et 39), aussi `COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL` sans assignation | `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL` ou `ADMIN` |
| **évaluer** un objectif | `estEncadrant` et `estReferentDe` | `COMMISSION_FORMATION` ou `ADMIN` |
| **valider** l'étape | `estEncadrant` et `estReferentDe` | `COORDINATEUR_NATIONAL` ou `ADMIN` |

> **Construit le 01/12/2026** (chantier qui suit la zone 4) : une Étape 2 s'ouvre aussi en **lecture seule**
> pour `COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL`, sans assignation (voir « Lecture seule d'une Étape 2
> par la Commission et la Coordination »). Évaluer et valider ne changent pas.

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
`etapesSuivies(acteur)` (`services/acces.service.ts`), que `ouvrirSession()` appelle.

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
| 29 | `COMMISSION_FORMATION` ou `COORDINATEUR_NATIONAL` sur une **Étape 2** non assignée | ~~non~~ **oui, lecture seule : ligne 40** |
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
d'une justification, les lignes 32 à 35 sur les champs envoyés au navigateur, les lignes 38 à 45 sur la lecture seule d'une Étape 2 et les textes qui disent pourquoi on ne peut pas valider et les lignes 36 et 37 sur une
étape déjà validée.

| # | Rôle | Étape | Assigné | Ouvrir | Évaluer | Valider |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `CHEF` | Étape 2 | — | non | non | non |
| 2 | `REFERENT` | Étape 2 | oui | **oui** | **oui** | **oui** |
| 3 | `REFERENT` | Étape 2 | non | non | non | non |
| 4 | `COMMISSION_FORMATION` | Étape 2 | oui | **oui** | **oui** | **oui** |
| 5 | `COMMISSION_FORMATION` | Étape 2 | non | ~~non~~ **lecture seule : ligne 38** | non | non |
| 6 | `COORDINATEUR_NATIONAL` | Étape 2 | oui | **oui** | **oui** | **oui** |
| 7 | `COORDINATEUR_NATIONAL` | Étape 2 | non | ~~non~~ **lecture seule : ligne 39** | non | non |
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

Règle écrite le 01/12/2026, **appliquée par le service depuis la zone 4** (`validerEtape2PourChef`, `validerEtape3PourChef` et
`autoValiderJalon`, `services/validation-etape.service.ts`, et l'envoi de « Dossier prêt à valider »), prouvée par des tests écrits d'abord (`docs/refacto-qualite.md`, bugs 1
et 2). L'écran et le service refusent avec **la même fonction** (`refusDeValidation`, `lib/justification.ts`), donc
avec le même texte et la même priorité : pas le droit, puis son propre dossier, puis étape déjà validée, puis
dossier incomplet.

La ligne 21 vaut aussi pour le périmètre de `/referent/suivi`, qui lit la même liste ; ce branchement
de page n'est pas testable automatiquement (pas de rendu de page en test) et reste à vérifier à la main.

Deux cas de robustesse à couvrir au passage, aujourd'hui non testés : une étape inexistante et un
chef inexistant doivent être refusés, pas produire une erreur serveur.

## Lecture seule d'une Étape 2 par la Commission et la Coordination

> Décidé le 01/12/2026 (séance de questions de la zone 4), **construit le même jour**
> (`docs/refacto-qualite.md`, §3). Les lignes 38 à 40 remplacent les lignes 5, 7 et 29 : leurs tests portent
> le nouveau numéro, les anciens ont disparu.

La Commission et la Coordination font le point sur ce qui n'est pas encore validé : les lignes d'Étape 2 de
leur suivi « En attente » leur sont visibles (ADR-0004), mais elles ne peuvent pas regarder le travail
derrière. Elles **ouvrent** n'importe quelle Étape 2, sans assignation, **en lecture seule** : le
dossier, le fil de chaque justification et ses **fichiers joints**. Les fichiers joints sont inclus en
connaissance de cause : c'est l'effet le plus sensible de la décision, confirmé le 01/12/2026.

- **Lire n'est pas écrire.** Le prédicat de lecture du fil (`peutOuvrirJustification`) décide de lire le fil
  et de lire un fichier joint ; il laisse maintenant passer la Commission et la Coordination sur une Étape 2.
  Sur une Étape 2, **écrire** dans le fil exige le droit d'**évaluer** (ou d'être le chef propriétaire), pas
  seulement celui d'ouvrir : c'est le **second contrôle** de `postMessage` (`estEvaluateur`) qui tient cette
  règle, et la ligne 41 le verrouille. Retirer ce contrôle donnerait à la Commission le champ de message que
  cette décision lui refuse. « Qui écrit » est **un seul prédicat**, `peutEcrireDansLeFil`
  (`lib/justification.ts`), appelé par `postMessage` et par l'écran.
- **Évaluer et valider ne changent pas** : le référent assigné ou l'admin, jamais la Commission ni la
  Coordination sur une Étape 2.
- **Un droit n'est pas un destinataire.** Ouvrir ne prévient personne de plus (ADR-0004, règle 1 : pas de
  repli sur la Commission) et n'ajoute pas l'Étape 2 à leurs « Étapes suivies » (ligne 23).

| # | Rôle | Étape | Assigné | Ouvrir | Évaluer | Valider | Remplace |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 38 | `COMMISSION_FORMATION` | Étape 2 | non | **oui, lecture seule** | non | non | ligne 5 |
| 39 | `COORDINATEUR_NATIONAL` | Étape 2 | non | **oui, lecture seule** | non | non | ligne 7 |

| # | Cas | Attendu | Remplace |
| --- | --- | --- | --- |
| 40 | `COMMISSION_FORMATION` ou `COORDINATEUR_NATIONAL` non assigné lit le fil et un fichier joint d'une justification d'Étape 2 | oui | ligne 29 |
| 41 | le même écrit un message dans ce fil | refus, motif comparé à la constante du texte « pas référent » (`MESSAGE_PAS_REFERENT_ETAPE_2`, ligne 45) | |
| 42 | justification soumise sur une Étape 2 sans référent, Commission non assignée | succès pour le chef, ni notification ni email (ADR-0004, ligne 1) | |

## Dire pourquoi on ne peut pas valider

> Décidé et **construit le 01/12/2026** (même chantier que la lecture seule).

Un bouton « Valider » qui disparaît sans explication pousse à écrire « oui » dans le fil : le cas s'est
produit pour un membre de la Commission, sur sa propre réalisation. Chaque absence du bouton est expliquée
à l'écran par **le même texte que le refus du serveur** (une seule constante, comparée par les tests) :

| # | Situation | Texte, affiché et renvoyé en cas de refus |
| --- | --- | --- |
| 43 | son propre travail (fil d'une réalisation ou d'une compétence) | « Vous ne pouvez pas valider votre propre travail : un autre encadrant doit le faire à votre place. » |
| 44 | sa propre étape (page du dossier) | « Vous ne pouvez pas valider votre propre étape : un autre encadrant doit le faire à votre place. » |
| 45 | Étape 2 dont on n'est pas le référent (lecture seule) | « Vous n'êtes pas référent de cette étape : seul son référent l'évalue et la valide. » |

- Ces textes sont déjà des **refus du serveur** (`MESSAGE_AUTO_EVALUATION_VALIDER` et
  `MESSAGE_AUTO_VALIDATION` de `lib/justification.ts`, la branche Étape 2 de `messageRefusValidation` de
  `lib/roles.ts`) : la fin de phrase s'ajoute à ces refus aussi, pas seulement à l'écran.
- Le texte est **calculé côté serveur** : `refusValidation` pour la page du dossier (`refusDeValidation`),
  `refusEvaluation` pour le fil d'une justification (`refusDeEvaluation` et `buildJustificationAvecDroits`,
  `lib/justification.ts`, avec `peutEcrire` et `peutValider`). Le composant l'affiche, il ne décide d'aucun droit
  (guide, §3.4). Le serveur refuse avec la **même fonction** que celle qui prépare l'écran (`validerJustification`,
  `services/validation-justification.service.ts`, appelle `refusDeEvaluation`), donc avec le même texte et la même priorité : pas le droit, puis son propre travail.
- Le fil d'une Étape 3 lu sans pouvoir l'évaluer (le Coordinateur National, qui la valide mais ne l'évalue
  pas) montre le texte du refus du serveur, « Seuls la commission Formation et un administrateur évaluent… » :
  il remplace la phrase écrite en dur « Lecture seule : l'évaluation revient à la commission Formation ».
- Dans l'espace Coordination, le fil d'une Étape 3 suit les **droits calculés par le serveur**, sans exception
  codée en dur pour l'espace (`peutEvaluerEtape3(role)`, comme l'espace Commission) : l'admin y évalue et valide,
  comme le serveur l'accepte (ligne 14), le Coordinateur National le lit seulement (ligne 13). Avant ce chantier,
  la page passait « pas d'évaluation » à tout le monde, admin compris : l'écran cachait ce que le service
  accepte. Testé par `coordination/validations/page.test.ts`.
- Un admin ne voit jamais le texte 43 sur son propre travail : il peut le valider (ligne 16).
- Le champ de message reste disponible quand c'est son propre travail : le chef répond aux questions d'un
  évaluateur.

## Hors périmètre

`Etape.actif` n'est contrôlé qu'à deux endroits, tous deux des filtres de liste
(`suivi-etape3.service.ts`, `suivi.service.ts`), jamais à l'ouverture ni à la validation d'un
dossier — et aucun écran ne permet de le passer à `false`. Cet ADR ne tranche pas le cas d'une
étape désactivée : il n'existe pas d'état qui le produise aujourd'hui.
