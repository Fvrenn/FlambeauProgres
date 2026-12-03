---
status: accepted
---

# Prévenir ne fait jamais échouer le travail enregistré ; les six évènements partent par notification et par email

`NotificationService` décidait seul, évènement par évènement, qui est prévenu, par quel canal et ce
qui arrive quand l'envoi échoue : deux méthodes attrapaient l'erreur, trois la laissaient remonter.
Quand la notification échouait, l'utilisateur lisait « Erreur serveur » alors que son travail était
déjà enregistré : il réécrivait, et son message était posté deux fois. Les décisions du 01/12/2026
fixent ces règles **avant** que le module soit découpé (zone 3 de `docs/refacto-qualite.md`) : elles
valent pour l'interface qui sortira du découpage, pas pour un fichier.

**Qui** est prévenu reste réglé par l'[ADR-0001](./0001-droits-sur-un-dossier.md) (les assignations
réelles, jamais le rôle) et l'[ADR-0004](./0004-etape-sans-destinataire.md) (aucun destinataire de
repli), à une précision près que cet ADR ajoute (« Qui est prévenu sur une Étape 3 »). Cet ADR règle
surtout **par quel canal**, **combien de fois**, et **ce qui se passe quand ça échoue**.

## Six évènements, pas cinq

L'énoncé de la zone en comptait cinq. Le code en a six : l'étape validée (`ETAPE_COMPLETE`) ne passe
pas par `EmailService`, donc elle ne figurait pas parmi les méthodes d'envoi.

| # | Évènement | Prévenus | Notification | Email |
| --- | --- | --- | --- | --- |
| 1 | Justification soumise | les évaluateurs de l'étape | oui | oui |
| 2 | Dossier prêt à valider (dernière pièce de l'Étape 3 évaluée) | le Coordinateur National | oui | oui |
| 3 | Message du chef | les évaluateurs de l'étape | oui | oui |
| 4 | Message d'un évaluateur (demande de précision) | le chef | oui | oui |
| 5 | Objectif validé | le chef | oui | oui |
| 6 | Étape validée | le chef | oui | **oui, nouveau** (notification seule jusqu'ici) |

- **Évènements 1 à 3** : notification **et** email. Sans email, un référent ou un membre de la
  Commission qui n'ouvre pas l'app ne sait pas qu'un chef l'attend.
- **Évènements 4 à 6** : notification **et** email. Le 4 est indispensable, le chef doit répondre. Le 5
  reste comme aujourd'hui. Le 6 gagne son email : une étape obtenue mérite d'atteindre le chef même
  s'il n'ouvre pas l'app. Alternative écartée : notification seule pour le 5 (une information qui
  n'appelle aucune action et peut se répéter) ; le tableau n'a plus d'exception.
- **Un email par évènement et par destinataire, sans résumé.** Un résumé casserait le fil que la boîte
  mail construit par justification (`Message-ID` posé par l'email de justification soumise,
  `In-Reply-To` sur les suivants) et demanderait un mécanisme que l'app n'a pas : l'envoi part dans
  `after()` juste après l'action, sans tâche planifiée ni file d'attente. Aucun retour d'utilisateur ne
  signale un excès d'emails. Si le volume devient un problème, ce sera une décision à part, avec son
  mécanisme.

## Le texte de l'étape validée

La notification **et** l'email de l'évènement 6 disent, mot pour mot :

> Félicitations ! Votre étape "X" a été validée. Votre écusson vous sera remis lors de la prochaine
> remise au weekend partAGe.

Le texte **ne dit pas qui a validé** (décision du 01/12/2026, après la première version, qui nommait
« votre référent » ou « le Coordinateur National ») : un admin peut valider à la place de l'un comme de
l'autre (ADR-0001, lignes 14 et 16), et le texte doit rester juste quel que soit le valideur. Le texte
d'avant ajoutait « Vous pouvez coudre son écusson sur votre chemise ! », ce qui est faux : la
Remise a lieu une fois par an, au weekend partAGe, pour tous les chefs en même temps (`GLOSSARY.md`).
Valider une étape ne donne pas son écusson tout de suite. Le texte ne cite aucune date : à la
validation, l'étape n'est rattachée à aucune remise (`remiseId` vide).

## Qui est prévenu sur une Étape 3

**Personne n'est assigné à une Étape 3** : `AssignationService.assign` refuse toute étape qui n'est pas une
Étape 2, et la Commission et le Coordinateur National y sont **d'office** (ADR-0001 ligne 30). Les destinataires
ne se lisent donc pas dans les assignations, ils se distinguent **selon l'évènement** :

- **Un dépôt à évaluer** (évènements 1 et 3 : justification soumise, message du chef) : ceux qui évaluent,
  c'est-à-dire la **Commission** (`COMMISSION_FORMATION`, d'office, ADR-0001 ligne 20).
- **Un dossier prêt à valider** (évènement 2) : le **Coordinateur National**, qui valide.

Le mot « évaluateurs » des évènements 1 et 3 désigne donc, sur une Étape 2, les référents assignés et, sur une
Étape 3, la Commission. Une ligne d'assignation qui subsisterait en base sur une Étape 3 (ADR-0001 ligne 10,
héritage) **n'est pas lue** : ni un `REFERENT`, qui n'a aucun droit sur cette étape (ligne 31), ni un
Coordinateur National, qui ne l'évalue pas, n'est prévenu d'un dépôt. Si la Commission est vide, l'étape n'a
plus de destinataire et apparaît dans l'alerte de l'ADR-0004. Une Étape 2 garde ses assignations telles quelles
(le nettoyage des assignations d'un non-référent reste celui de l'ADR-0005). Un admin n'a pas de boîte de
réception, même sur une Étape 3 (ADR-0001 ligne 18).

## Un échec de notification ne fait jamais échouer l'action

Le résultat d'une action dit **ce qui a été enregistré**, pas ce qui a été notifié. Toute l'écriture
de notification et l'envoi d'email viennent **après** le commit, donc ils ne peuvent plus l'annuler : ils
ne peuvent que mentir à l'utilisateur.

- L'interface de notification **attrape l'erreur et la journalise** avec son contexte (l'évènement et
  l'identifiant concerné), `console.error`. Elle ne la laisse jamais remonter ; l'action renvoie
  `{ success: true }`. Un seul comportement pour les six évènements, au lieu de « deux qui attrapent,
  trois qui laissent remonter ».
- La règle vaut aussi pour les deux gestes qui ne créent pas de notification mais en modifient : le
  marquage « traitée » et la suppression « retirée » (ci-dessous). Ils s'exécutent eux aussi après le
  commit (`discussion.service.ts`, `validation-justification.service.ts`,
  `annulation-justification.service.ts`) et peuvent lever de la même façon.
- Un échec d'**email** n'a jamais atteint l'action : l'envoi est dans `after()` avec son propre `catch`.
  Ce qui pouvait échouer, c'est l'écriture de la notification en base et la recherche des destinataires.

Alternative écartée : écrire la notification **dans la même transaction** que l'action, pour qu'elles
réussissent ou échouent ensemble. Une panne de notification empêcherait alors un chef de déposer son
travail.

Le prix : la personne à prévenir peut ne pas l'être. L'ADR-0004 le limite déjà (le travail reste visible
dans « En attente » et « Validations »), et l'erreur reste dans les journaux.

## « Traitée » et « retirée » sont deux comportements

Ils restent distincts, chacun avec son nom et son test, pour qu'on ne les fusionne pas par erreur :

- **Traitée** : un évaluateur répond ou valide l'objectif. Les notifications **non lues** de cette
  justification passent à **lue** chez tous les destinataires sauf le chef. Le compteur baisse tout de
  suite et la ligne reste dans la liste 3 jours, comme toute notification lue : le compteur dit ce qui
  reste à faire, la trace permet de comprendre ce qui s'est passé.
- **Retirée** : le chef retire sa soumission. Les notifications des évaluateurs sur cette justification
  sont **supprimées**, lues ou non : ce qu'elles annonçaient n'existe plus (la justification repasse en
  brouillon).

## Qui a traité, et où mène un clic

> Décidé le 01/12/2026, **livré à part** (voir « Livraison »).

Avant la zone 3 bis, cliquer sur une notification d'évaluateur ne menait nulle part. Le panneau n'existe
que sur le tableau de bord du chef (`/`) ; le clic (`DashboardClient.tsx`, `handleNotificationClick`)
marquait la notification lue puis cherchait la justification parmi **les étapes du lecteur lui-même**, alors
qu'elle porte sur le travail d'un autre chef. Les évènements 2 et 6 n'avaient pas de `justificationId` : leur
clic ne faisait rien non plus. Seuls les liens des emails menaient à la bonne page (`evaluateurThreadUrl`,
`dossierAValiderUrl`). Constat lu dans le code, vérifié à la main le 01/12/2026 en tant que référent.

La règle : **une notification ne mène jamais à rien, et elle dit qui l'a traitée.**

- **Évènements 1 et 3.** Le clic ouvre la même page que le lien de l'email (le fil de la justification),
  traitée ou non : la page montre l'historique. Une fois traitée, la notification affiche
  « Traité par X », où X est le premier évaluateur (auteur non chef) à avoir répondu ou validé depuis la
  notification. L'information existe déjà (auteur et date de chaque `Message`, `Justification.valideeParId`) :
  pas de nouvelle colonne.
- **Évènement 2.** Le clic ouvre le dossier. Si l'étape est validée, la notification affiche
  « Validé par X » (`ChefEtapeStatut.valideeParId`). **Pas de marquage croisé** : les notifications des
  autres Coordinateurs ne sont pas modifiées, car il n'y a qu'un Coordinateur National (ci-dessous). Mais le
  clic et « Validé par X » ont besoin du dossier, c'est-à-dire du chef **et** de l'étape, et une notification
  `DOSSIER_A_VALIDER` n'a ni `justificationId` ni chef (son destinataire est le Coordinateur). Elle porte donc
  `etapeId` et `chefConcerneId` (décision du 01/12/2026, qui lève la première version de cet ADR : « rattacher
  la notification à son dossier ne servirait à rien » vaut pour le marquage croisé, pas pour la destination).
- **Évènement 6 (côté chef).** Le clic ouvre la fiche de l'étape validée, celle que le clic d'une
  notification de justification ouvre déjà. La notification d'étape validée ne portait aucun lien vers
  l'étape (`Notification` n'avait que `justificationId`) : elle porte maintenant `etapeId`, et
  `chefConcerneId` reste vide, puisque son destinataire est le chef.
- **Deux colonnes, optionnelles, `ON DELETE CASCADE`** (migration `20261201120000_notification_dossier`) :
  `Notification.etapeId` et `Notification.chefConcerneId`. Le second porte ce nom pour ne pas être confondu avec
  `destinataireId` : c'est le chef **dont le dossier** est concerné, pas la personne prévenue. Une notification
  qui porte sur une étape ou un chef supprimé n'a plus d'objet, comme pour `justificationId`.
- **Les notifications déjà en base n'ont pas ces colonnes** (aucune source fiable pour les remplir : le texte
  seul ne dit pas quel chef ni quelle étape). Leur clic mène à l'accueil de l'espace concerné (« Validations »
  de la Coordination pour l'évènement 2 ; pour l'évènement 6, l'accueil du chef : le clic reste sur le tableau
  de bord, où le lecteur se trouve déjà), sans rien casser.
- Une soumission **retirée** n'affiche rien : sa notification est supprimée.

## Limite connue : un seul Coordinateur National

Il n'y a qu'un Coordinateur National pour toute la France, et il y en a toujours un. L'évènement 2
cherche ses destinataires **par rôle** : s'il n'existe aucun compte avec ce rôle (passation où l'ancien le
perd avant que le nouveau le reçoive), personne n'est prévenu, `console.warn` seulement. L'alerte de
`/admin/dashboard` de l'ADR-0004 **ne couvre pas ce cas, et ne change pas**.

Ce n'est pas la même anomalie qu'une étape sans référent : celle-là est un oubli silencieux (on crée une
étape sans l'assigner) ; l'absence de Coordinateur ne vient que d'un geste explicite de l'admin sur les
rôles, qu'il fait en le sachant. Le dossier reste visible dans « Validations » de la Coordination.
La limite est écrite ici pour que personne ne la prenne pour un oubli.

## Livraison

- **Zone 3** : l'alerte de l'ADR-0004 (et la disparition de la tuile « Étapes sans référent » qu'elle
  remplace), l'échec de notification qui ne fait plus échouer l'action, l'email de l'évènement 6, le nouveau
  texte de l'évènement 6, et le filtre des destinataires d'une Étape 3. Ce sont les changements visibles
  voulus de la zone (règle 1), à vérifier à la main.
- **Carte à part (« zone 3 bis » de `docs/refacto-qualite.md`), livrée juste après la zone 3** : « traité par X »
  et la destination des clics des évènements 1, 2, 3 et 6, avec la migration `20261201120000_notification_dossier`
  (`etapeId` et `chefConcerneId`). Elle touche l'écran du chef (`DashboardClient`, `NotificationPanel`) et le
  chemin de lecture `getForUser`, que la zone 3 redécoupe : le faire ensuite donnait une coupure propre sur
  laquelle s'appuyer.

## Cas à tester

Un test par ligne ; son titre commence par « ADR-0006 ligne N : ». Les lignes 18 à 20 de l'ADR-0001 et
les cas 1 à 6 de l'ADR-0004 doivent rester verts à la fin de la zone.

| # | Cas | Attendu |
| --- | --- | --- |
| 1 | Justification soumise sur une Étape 2 avec un référent assigné | une notification **et** un email à ce référent |
| 2 | Dernière pièce d'un dossier d'Étape 3 évaluée | une notification **et** un email à chaque Coordinateur National |
| 3 | Message du chef | une notification **et** un email à chaque évaluateur de l'étape |
| 4 | Message d'un évaluateur | une notification **et** un email au chef |
| 5 | Objectif validé | une notification **et** un email au chef |
| 6 | Étape validée | une notification **et** un email au chef, avec le texte de « Le texte de l'étape validée », sans « coudre » et sans nommer le valideur |
| 7 | Un chef soumet trois justifications d'affilée, deux évaluateurs | six emails (un par évènement et par destinataire), aucun résumé |

| # | Cas d'échec | Attendu |
| --- | --- | --- |
| 8 | La notification échoue après un message du chef enregistré | `{ success: true }`, le message est présent **une seule fois** |
| 9 | La notification échoue après un message d'évaluateur | `{ success: true }` |
| 10 | La notification échoue après un objectif validé | `{ success: true }`, l'objectif est validé |
| 11 | La notification échoue après une étape validée | `{ success: true }`, l'étape est validée |
| 12 | La notification échoue après une justification soumise | `{ success: true }` |
| 13 | Le marquage « traitée » échoue après une réponse ou une validation | `{ success: true }` |
| 14 | La suppression « retirée » échoue après le retrait d'une soumission | `{ success: true }` |
| 15 | Chacun des échecs ci-dessus | journalisé avec l'évènement et l'identifiant concerné |

| # | Cas « traitée » et « retirée » | Attendu |
| --- | --- | --- |
| 16 | Un évaluateur répond | les notifications non lues de cette justification passent à lue chez tous sauf le chef ; celles du chef sont intactes |
| 17 | Un évaluateur valide l'objectif | idem |
| 18 | Le chef retire sa soumission | les notifications des évaluateurs sur cette justification sont supprimées, lues ou non ; celles du chef sont intactes |

Cas de la **carte à part** (« Qui a traité, et où mène un clic ») :

| # | Cas | Attendu |
| --- | --- | --- |
| 19 | Évènement 1 ou 3, un évaluateur a répondu après la notification | « Traité par » et le nom de cet évaluateur |
| 20 | Évènement 1 ou 3, un évaluateur a validé | « Traité par » et le nom du validateur |
| 21 | Évènement 1 ou 3, personne n'a agi | pas de « Traité par » |
| 22 | Clic sur une notification des évènements 1 ou 3, traitée ou non | ouvre la page du fil, la même que le lien de l'email |
| 23 | Évènement 2, l'étape est validée | « Validé par » et le nom du validateur ; le clic ouvre le dossier |
| 24 | Évènement 2, un Coordinateur valide | les notifications des autres Coordinateurs ne sont pas modifiées |
| 25 | Évènement 6, clic sur la notification d'étape validée | ouvre la fiche de **cette** étape |
| 25 bis | Évènements 2 ou 6 enregistrés avant la migration (sans `etapeId` ni `chefConcerneId`) | le clic mène à l'accueil de l'espace concerné (« Validations » de la Coordination, ou le tableau de bord du chef) |

Cas des **destinataires d'une Étape 3** (ajouté le 01/12/2026) :

| # | Cas | Attendu |
| --- | --- | --- |
| 26 | Justification soumise ou message du chef sur une Étape 3 qui garde une ligne d'assignation héritée (un `REFERENT`, un Coordinateur National), Commission vide | ni notification ni email : la ligne n'est pas lue ; l'étape apparaît dans l'alerte de `/admin/dashboard` |
