---
status: accepted
---

# WordPress possède l'identité d'une personne ; l'app garde son travail, même quand elle n'est plus membre

À chaque requête authentifiée, `getUser` (`lib/auth-server.ts`) appelle `reconcilier` (`services/compte.service.ts`), qui rattache le compte,
le crée ou le met à jour, puis synchronise la progression. L'ADR-0003 a tranché le rôle : il appartient à l'app. Restait à
dire **qui possède le reste de la fiche**, ce que retire une case décochée sur la plateforme, ce que devient une personne
qui ne peut plus entrer, et sur quoi repose le rattachement par email. Les décisions du 01/12/2026 (séance de la zone 6 de
`docs/refacto-qualite.md`) **figent le comportement actuel** et donnent aux tests de `reconcilier` une règle à prouver.
Trois changent le code : le repli par email ne garde que `wpUserId` (décisions 1 et 4), sans effet visible puisque le
bloc de mise à jour écrit ensuite le nom ; un email refusé ne fait plus échouer la connexion (décision 5, ajoutée
le même jour, à la demande du mainteneur) ; et **la ligne d'un encadrant déjà liée à un autre compte ne se rattache plus
jamais par l'email** (décision 4, amendée le 02/12/2026 après la relecture de la zone, à la demande du mainteneur).

## Les cinq décisions

**1. WordPress est propriétaire du nom, de l'email, de l'avatar et du groupe ; l'app l'est du rôle (ADR-0003).** L'app
recopie ces quatre champs dès que l'un diffère. Aucun écran de l'app ne permet de les modifier ; le seul geste qui touche au
groupe, la modale d'accueil, l'envoie d'abord à WordPress puis l'enregistre. Un renommage sur la plateforme se voit donc
**partout et rétroactivement** : les messages d'un dossier (`MessageBubble`), « Traité par … » et « validée par … » lisent le
nom actuel de la personne, et ses validations passent au groupe qu'elle a maintenant (Suivi, Historique « Étapes validées par
groupe »). Alternative écartée : garder le nom du premier jour, qu'aucun écran ne permettrait de corriger.
Le repli par email écrit aussi `name`, ce qui laisse croire à un écrasement qui lui serait propre : c'est le bloc de mise
à jour qui l'écrit à chaque requête où le nom diffère. Le repli **ne gardera que le rattachement du `wpUserId`**.

**2. Décocher une étape sur la plateforme retire ce que la plateforme avait déclaré, jamais ce que l'app a validé.**

| Situation | Effet |
| --- | --- |
| Case décochée, ligne `PLATEFORME` (déclarée avant l'app ou dans `/profil`) | la ligne est supprimée, au plus 5 minutes après |
| Case décochée, ligne `APP` (validée par un référent) | **rien** : l'étape reste validée, et la synchronisation suivante la recoche sur la plateforme si l'écriture est active (`WORDPRESS_PROGRESSION_WRITE=true`) |
| Étape sans équivalent sur la plateforme (`wpValue` vide, hors Jalon), ligne `PLATEFORME` | rien : « Déclarée » ne s'efface que par un décochage dans `/profil` |

Un **écusson ne se perd donc jamais** parce qu'une case a bougé : la liste « à remettre » et les remises ne comptent que les
lignes `APP` (`ECUSSON_A_REMETTRE`, `suivi.service.ts`). Tout décocher sur la plateforme retire toutes les lignes
`PLATEFORME`, par la même règle. C'est la règle de `docs/sync-progression-plateforme.md`, qui fait de l'app la source de
vérité de ses propres validations.

**3. Une personne qui n'est plus membre, ou dont le compte WordPress est supprimé, ne perd rien dans l'app, pour le moment.**
Sa progression, ses justifications, ses messages et son nom (celui de sa dernière connexion : la plateforme ne se lit que
pour la personne connectée) restent, et ses dossiers restent visibles des encadrants. L'app n'efface jamais un compte : seul
le seed le fait. Un non-membre est redirigé vers `/non-membre` **avant tout accès à la base** : rien n'est écrit pour lui.
**L'effacement et l'anonymisation (RGPD) sont reportés, pas refusés** : le propriétaire du projet les traitera plus tard,
avec une gestion plus stricte des données ; cette décision se rouvre alors.
Conséquence assumée, la même que celle de l'ADR-0003 : **un référent qui n'est plus membre garde son rôle et ses
assignations**, donc continue de recevoir les emails de ses étapes. L'app **ne peut pas savoir** qu'il a quitté la
plateforme (elle ne lit WordPress que pour la personne connectée) : elle ne voit que ceux qu'on ne voit plus. Une alerte de
`/admin/dashboard` liste les référents assignés **pas vus depuis 6 mois** (`DELAI_ABSENCE_REFERENT_MOIS`, d'après
`User.derniereConnexionAt`) ; son texte dit « pas vu depuis », jamais « n'est plus membre ». **Cette colonne est celle de
l'app** : `getUser` y note la connexion, **au plus une fois par 24 h** par personne (`noterConnexion`). Elle ne s'appuie
pas sur `wpProgressionSyncAt`, qui dépend de la plateforme (il n'est écrit que si elle renvoie `progression` et que la
synchronisation réussit), si bien qu'un référent actif ne peut pas y passer pour absent (décision du mainteneur,
02/12/2026). **La colonne naît vide, sans reprise de données** (choix du mainteneur) : **le jour de la mise en ligne, tous
les référents assignés y figurent « aucune connexion enregistrée »**, jusqu'à leur première connexion (au plus un jour pour
un référent actif). Ne repasser personne `CHEF` sur la foi de cette alerte avant cela. Un admin repasse ensuite la personne
`CHEF` dans `/admin/users`, ce qui retire ses assignations (ADR-0005, ligne 22).
**Ce que prévoit la plateforme** (son administrateur, 02/12/2026) : aujourd'hui, **rien n'est fait** pour une personne qui
n'est plus membre. Le projet est de limiter ses droits, puis de bloquer son compte un an après, et peut-être d'afficher un
bandeau sur la plateforme. Cela ne change rien pour l'app, qui garde tout : un compte bloqué sur la plateforme ne pourra
simplement plus se connecter, et sa ligne reste ici comme aujourd'hui. Le blocage n'efface ni n'anonymise rien dans l'app
(`docs/rgpd-comptes.md`).

**4. L'email identifie la personne : le compte WordPress qui se connecte reprend la ligne qui porte son email, sauf celle
d'un encadrant déjà liée à un autre compte.** La plateforme refuse deux comptes avec le même email (**confirmé par son
administrateur le 02/12/2026** : les adresses email y sont uniques ; WordPress le fait déjà à la création,
`existing_user_email`). Le repli par email, introduit avec l'authentification WordPress (`0598e1d`, 05/08/2026),
rattache donc :
- une ligne qui existait avant l'authentification, sans `wpUserId`, **quel que soit son rôle** ;
- la ligne d'un **chef** liée à un autre `wpUserId` (ancien compte supprimé puis recréé, même email) : avec la décision 3,
  la personne qui revient **retrouve sa progression, ses justifications et son écusson**.
La ligne garde son identifiant : progression et dossiers suivent. **Le compte le plus récent gagne.** Alternative écartée :
ne rattacher que les lignes sans `wpUserId`. Une personne revenue avec un nouveau compte ne pourrait plus se connecter,
puisque son email est déjà pris par sa propre ancienne ligne.

**Une ligne d'encadrant** (`REFERENT`, `COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL`, `ADMIN`) **déjà liée à un autre
`wpUserId` n'est jamais rattachée par l'email.** *Raison (relecture de la zone 6, 02/12/2026).* L'unicité de l'email tient
**à un instant** sur la plateforme, pas **dans le temps** face à la copie de l'app, puisqu'un compte peut changer lui-même
son adresse : Q change la sienne sans se reconnecter dans l'app, une autre personne R reçoit l'ancienne, et, rattachée, R
hériterait du rôle, des assignations, des dossiers et des messages de Q, `ADMIN` compris. Les comptes ne se créent pas
librement sur la plateforme (ils le sont automatiquement au paiement de la cotisation) : le risque est faible, mais un cas
plausible existe, **une adresse email familiale réutilisée**. Pour un chef le pire est plus limité (la ligne n'a ni droit ni
assignation) : le compromis garde la décision d'origine pour les chefs, et le **risque résiduel** (une personne qui reprend
la progression et les messages d'un chef) est accepté.
Ce que devient la personne : elle se connecte avec **une ligne neuve**, `CHEF`, dont l'email est provisoire
(`attente-<wpUserId>@email-provisoire.invalid`, domaine réservé, jamais joignable) et dont `emailPlateformeEnConflit` porte
l'adresse annoncée. Elle ne voit rien de l'encadrant. Une alerte de `/admin/dashboard` (« Une personne porte l'adresse
d'un encadrant déjà lié à un autre compte ») prévient l'admin : **si c'est bien la même personne, il la rattache lui-même**
(`docs/conflit-email-compte.md`, « Rattacher à la main ») ; sinon rien à faire, la ligne provisoire prend l'adresse dès que
l'encadrant ne la porte plus (décision 5). Alternatives écartées : refuser la connexion (la personne n'a rien à corriger et
voit une page d'erreur), rattacher puis alerter après coup (l'élévation de droits a alors déjà eu lieu).
Conséquences assumées : tant que dure l'attente, les emails de l'app pour cette personne partent à une adresse injoignable
(`prevenir` journalise et continue, ADR-0006) et l'email affiché dans l'app est le provisoire. **Une ligne d'encadrant sans
`wpUserId`** (créée avant l'authentification, ou par le jeu de données de départ) **reste rattachable par l'adresse** à
n'importe quel compte de la plateforme qui la porte : c'est un risque résiduel, au même titre que pour un chef, à contrôler
par la requête de `docs/conflit-email-compte.md` (« Contrôle »). **Une ligne provisoire n'est jamais rattachable** (ligne 27) :
sinon quelqu'un qui saisirait l'adresse inventée d'une autre personne reprendrait sa ligne.

**5. Un email qui ne peut pas être mis à jour ne fait jamais échouer la connexion.** Si l'adresse annoncée par WordPress
est déjà portée par une autre ligne (celle d'un ancien compte conservé, décision 3, ou d'une personne qui a changé
d'adresse sans s'être reconnectée depuis), la mise à jour viole
l'unicité de `users.email` : aujourd'hui `getUser()` lève à chaque requête de la personne, qui ne voit plus que la page
d'erreur. **Le cas est réel, pas théorique** : l'administrateur de la plateforme confirme (02/12/2026) qu'un compte peut
changer lui-même son adresse email. À la place, l'app **garde l'ancien email**, **journalise** l'évènement avec les identifiants des deux lignes, et
**l'admin le voit** sur `/admin/dashboard`. Tant que le conflit dure, les emails de l'app partent à l'ancienne adresse
(`prevenir` écrit à l'email enregistré). Le plantage est d'abord **prouvé par un test qui échoue** (ligne 13), puis corrigé.
**Les autres champs suivent** : le nom, l'avatar et le groupe sont enregistrés même quand l'email est refusé (ligne 14), pour
que la personne ne perde pas ce que WordPress lui a changé d'autre.
**L'alerte** (forme validée le 01/12/2026, zone 6 de `docs/refacto-qualite.md`) s'appuie sur une colonne
`User.emailPlateformeEnConflit`, posée au conflit et effacée dès que l'adresse est libre (migration écrite à la main).
L'alerte ne liste que les conflits **encore vivants** (une autre ligne porte toujours l'adresse annoncée) ; la base compare
les adresses sans tenir compte de la casse, et une ligne qui porte la même adresse à la casse près **est la personne
elle-même**, jamais un conflit.
**Il n'y a aucun écran pour changer un email** (décision 1) : la résolution est une procédure,
`docs/conflit-email-compte.md`, que l'alerte nomme. L'admin demande à la personne de reprendre une autre adresse sur la
plateforme ; si l'ancien compte en conflit est clairement obsolète, un administrateur technique libère son adresse en base
par une requête documentée (jamais en supprimant la ligne : la cascade effacerait son travail).

## Ce que cet ADR ne tranche pas

- **L'effacement et l'anonymisation (RGPD).** Une chose à savoir le jour venu : `onDelete: Cascade` relie la ligne d'un
  utilisateur à ses statuts, justifications, messages et notifications. Supprimer la ligne d'un **référent** efface donc aussi
  les messages qu'il a écrits dans les dossiers des chefs. Le travail futur est cadré dans `docs/rgpd-comptes.md`.
- **La condition de la décision 4.** Si la plateforme autorisait un jour deux comptes avec le même email, deux personnes se
  partageraient une ligne (pour un encadrant, le rattachement automatique est désormais refusé : seule la ligne d'un chef
  serait concernée), chaque connexion la rendant à l'une puis à l'autre. La décision tombe alors.
  L'administrateur de la plateforme **confirme le 02/12/2026 que les adresses y sont uniques** : la condition est tenue
  aujourd'hui, et se surveille si cette règle changeait.
- **Une liste vide venue de la plateforme** est lue comme « tout décoché » (décision 2). La règle ne distingue pas ce cas d'un
  incident côté plateforme.

## Cas à tester (zone 6)

Un test par ligne, qui vérifie la **requête** envoyée à Prisma (le `data` de l'`update`, les identifiants du `deleteMany`) ;
le titre commence par « ADR-0008 ligne N : ». Les quatre cas de l'ADR-0003 s'écrivent avec eux. Les lignes 1 à 4 et 6 à 12
**passent sur le code actuel** ; les lignes 5 et 13 à 27 s'écrivent avant le changement (ou avant l'alerte), échouent, puis
passent avec lui. **La ligne 19 est le scénario d'élévation de droits** : sur l'ancien code, la personne recevait la ligne
de l'administrateur.

| # | Cas | Attendu |
| --- | --- | --- |
| 1 | compte reconnu par `wpUserId`, dont le nom, l'email, l'avatar et le groupe diffèrent de WordPress | un `update` qui porte ces quatre champs, **sans `role`** |
| 2 | compte reconnu, rien ne diffère | aucune écriture sur `users` |
| 3 | ni `wpUserId` ni email connus | un `create` avec ces quatre champs et le `wpUserId`, sans `role` (le défaut `CHEF` est prouvé par l'ADR-0003, ligne 2) |
| 4 | email connu, ligne sans `wpUserId` | la ligne existante est rattachée (même identifiant), l'`update` de rattachement ne porte jamais `role`, et la ligne porte ensuite le nom, l'avatar et le groupe de WordPress |
| 5 | email connu, ligne sans `wpUserId`, **après** le changement du repli | le `data` du rattachement est exactement `{ wpUserId }` ; le nom vient du bloc de mise à jour |
| 6 | email connu, ligne **`CHEF`** liée à un **autre** `wpUserId` (compte recréé) | la ligne est rattachée au nouveau `wpUserId`, avec le même identifiant de ligne |
| 7 | session « non-membre » | redirection vers `/non-membre` ; ni `create`, ni `update`, ni synchronisation de progression |
| 8 | aucune session | pas d'utilisateur ; aucune écriture |
| 9 | étape décochée sur la plateforme, ligne `PLATEFORME` | la ligne est supprimée |
| 10 | étape décochée sur la plateforme, ligne `APP`, avec ou sans remise | le `deleteMany` ne reçoit **aucun** identifiant de ligne `APP` |
| 11 | ligne `PLATEFORME` d'une étape sans `wpValue`, hors Jalon | la ligne est conservée |
| 12 | ligne `APP` absente de la plateforme, écriture active | elle est renvoyée à la plateforme (test existant d'`envoyerValidationsManquantes`, renommé) |
| 13 | l'email annoncé par WordPress est déjà porté par une autre ligne (`prisma.user.update` rejette une vraie `PrismaClientKnownRequestError` P2002) | la connexion **aboutit** sans lever, l'email enregistré reste l'ancien, l'évènement est journalisé avec les deux identifiants |
| 14 | email refusé (même cas que la ligne 13) | le nom, l'avatar et le groupe sont quand même enregistrés (un `update` sans `email`) ; la ligne garde son ancien email |
| 15 | email refusé, puis l'adresse se libère | `emailPlateformeEnConflit` est posée avec l'adresse refusée, puis effacée quand la mise à jour de l'email réussit |
| 16 | `/admin/dashboard`, une ligne porte `emailPlateformeEnConflit` ; puis aucune ne la porte | l'alerte liste la personne, l'adresse gardée, l'adresse annoncée et le porteur de l'adresse, et nomme `docs/conflit-email-compte.md` ; puis aucune alerte. Les adresses ne s'affichent qu'à qui gère l'administration (`peutGererAdministration`), les autres voient les noms |
| 17 | un référent qui a des assignations, dont `derniereConnexionAt` est vide ou date de plus de 6 mois (`DELAI_ABSENCE_REFERENT_MOIS`) | il apparaît dans l'alerte « pas vu depuis », avec ses étapes ; le délai affiché est la constante nommée, comparée par le test, et le texte ne dit jamais « n'est plus membre » |
| 18 | un référent vu depuis moins de 6 mois, une personne sans assignation, ou personne | aucune ligne pour eux ; aucune alerte quand la liste est vide |
| 19 | email connu, ligne d'un encadrant (chacun des quatre rôles) liée à un **autre** `wpUserId` | la ligne n'est jamais modifiée (aucun `update` sur elle) ; la personne reçoit une ligne qui n'est pas la sienne, sans son rôle ; de bout en bout par `getUser`, elle reste `CHEF` |
| 20 | même cas | un seul `create` : `wpUserId`, email provisoire, nom, avatar, groupe et `emailPlateformeEnConflit` = l'adresse annoncée, **sans `role`** ; l'évènement est journalisé avec les deux identifiants |
| 21 | email connu, ligne d'un encadrant **sans** `wpUserId` (créée avant l'authentification), chacun des quatre rôles | rattachée comme avant (ligne 4) : l'`update` ne porte que le `wpUserId` |
| 22 | ligne provisoire, l'encadrant ne porte plus l'adresse | l'`update` porte l'email annoncé et efface `emailPlateformeEnConflit` |
| 23 | ligne provisoire, l'encadrant tient toujours l'adresse | aucune écriture et aucun nouveau journal, à chaque requête |
| 24 | `/admin/dashboard`, une ligne provisoire porte `emailPlateformeEnConflit` ; puis aucune | l'alerte « Une personne porte l'adresse d'un encadrant déjà lié à un autre compte » liste la personne, l'adresse annoncée, l'encadrant et son rôle, et nomme `docs/conflit-email-compte.md` ; puis aucune alerte, et une adresse libérée n'y figure plus. L'adresse et le lien ne s'affichent qu'à qui gère l'administration (`peutGererAdministration`) |
| 25 | `/admin/dashboard`, une ligne à email provisoire | l'alerte de la ligne 16 ne la liste pas : son `where` exclut le domaine provisoire |
| 26 | une personne se connecte, `derniereConnexionAt` vide ou datant d'au moins 24 h | un `update` qui ne porte que `derniereConnexionAt` (la date de la requête) ; **aucune écriture** tant que la dernière connexion notée date de moins de 24 h ; une panne de cette écriture est journalisée et ne fait pas échouer la requête |
| 27 | email connu d'une **ligne provisoire** (`attente-<wpUserId>@email-provisoire.invalid`) pour un autre `wpUserId`, même `CHEF` | la ligne n'est jamais rattachée : la personne reçoit sa propre ligne provisoire, et aucun `update` ne touche l'autre |
