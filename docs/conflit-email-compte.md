# Conflit d'email : procédure de l'administrateur

> Elle accompagne l'alerte de `/admin/dashboard` (zone 6 de `docs/refacto-qualite.md`,
> [ADR-0008](./adr/0008-identite-et-rattachement-des-comptes.md) décision 5). La colonne `users.emailPlateformeEnConflit`
> qu'elle interroge existe depuis la migration `20261202120000_email_en_conflit_et_derniere_connexion`.

## Quand l'ouvrir

- L'alerte **« L'email de N personnes n'a pas pu être mis à jour »** s'affiche sur `/admin/dashboard` : suivre les
  étapes 1 à 4 ci-dessous.
- L'alerte **« N personnes portent l'adresse d'un encadrant déjà lié à un autre compte »** s'affiche : aller à
  « Rattacher à la main » en fin de page.

Les deux nomment cette procédure.

## Ce qui s'est passé

WordPress annonce une nouvelle adresse pour une personne, mais **une autre ligne de l'app porte déjà cette adresse**
(l'email est unique dans `users`). La personne se connecte normalement. L'app garde son **ancienne** adresse, et c'est là
que partent ses emails, jusqu'à la résolution. Son nom, son avatar et son groupe, eux, sont à jour.

**Il n'existe aucun écran pour modifier un email** : WordPress en est propriétaire (ADR-0008, décision 1). Le conflit se
résout donc en libérant l'adresse, par l'une des deux voies ci-dessous.

## Étape 1 : savoir qui porte l'adresse

L'alerte donne la personne, l'adresse que l'app garde, l'adresse annoncée par la plateforme et la personne qui la porte.
Une requête, pour qui a la base sous la main, donne le même état avec les repères utiles :

```sql
SELECT p.id AS id_personne, p.name AS personne, p.email AS email_gardee,
       p.emailPlateformeEnConflit AS email_annoncee,
       q.id AS id_porteur, q.name AS porteur, q.wpUserId AS wp_porteur,
       q.wpProgressionSyncAt AS porteur_vu_le
FROM users p
JOIN users q ON q.email = p.emailPlateformeEnConflit
WHERE p.emailPlateformeEnConflit IS NOT NULL;
```

## Étape 2 : le porteur est-il encore là ?

- **Le porteur est actif** (vu récemment dans `porteur_vu_le`, ou connu de l'admin). Son email a sans doute changé sur la
  plateforme : l'app ne le saura qu'à sa prochaine connexion, qui libérera l'adresse. **Attendre.** À la requête suivante
  de la personne, l'app enregistre sa nouvelle adresse et l'alerte disparaît seule.
- **Le porteur est un ancien compte clairement obsolète** (personne partie, compte supprimé sur la plateforme, plus vu
  depuis longtemps) : étape 4.
- **Dans le doute** : étape 3. Elle ne modifie rien dans la base.

## Étape 3 : demander à la personne de reprendre une autre adresse (voie par défaut)

L'admin contacte la personne **par une autre voie que l'adresse en conflit** (les emails de l'app partent à l'ancienne) et
lui demande de changer l'adresse de son profil sur la plateforme. À sa requête suivante, l'app enregistre la nouvelle
adresse, efface `emailPlateformeEnConflit`, et l'alerte disparaît seule.

## Étape 4 : libérer l'adresse de l'ancien compte (administrateur technique)

Seulement si le porteur est **clairement obsolète** (étape 2). À faire par la personne qui a accès à la base.

Précautions :

- Faire une **sauvegarde** de la table `users` avant.
- **Ne jamais supprimer la ligne** (`DELETE FROM users …`) : `onDelete: Cascade` effacerait ses statuts, ses justifications
  et ses messages, y compris ceux qu'il a écrits dans les dossiers d'autres chefs (`docs/rgpd-comptes.md`).
- Ne toucher ni au `role` ni au `wpUserId`.

Requête : on rend l'adresse **inutilisable** en la remplaçant par une adresse du domaine réservé `.invalid`. La ligne, son
travail et son identifiant restent intacts.

```sql
START TRANSACTION;

UPDATE users
SET email = CONCAT('libre-', id, '@email-libere.invalid'),
    updatedAt = UTC_TIMESTAMP(3)
WHERE id = '<id_porteur>'
  AND email = '<adresse en conflit>';

-- Attendu : « 1 row affected ». Sinon : ROLLBACK;
COMMIT;
```

Si cette ligne porte encore des assignations, la repasser `CHEF` dans `/admin/users` (ADR-0005, ligne 22) ; les emails que
l'app lui enverrait encore échoueraient sans bloquer personne (ADR-0006, `prevenir` journalise et continue).

## Vérifier

L'alerte ne liste que les conflits **encore vivants** : elle disparaît dès qu'aucune ligne ne porte plus l'adresse
annoncée, donc dès l'étape 4 faite. À la requête suivante de la personne, l'app enregistre sa nouvelle adresse et
efface `emailPlateformeEnConflit`. Relancer la requête de l'étape 1 : la personne n'y figure plus. Si l'alerte persiste,
lire le journal du serveur : l'évènement y est inscrit, une seule fois, avec les identifiants des deux lignes
(`compteId` et `porteurId`).

## Ce que cette procédure ne fait pas

Elle **ne fusionne pas deux lignes**. Si le porteur est une ancienne ligne de la **même** personne et qu'on veut récupérer
son travail, ce n'est pas cette procédure.

## Rattacher à la main (un encadrant déjà lié à un autre compte)

**Quand.** L'alerte « une personne porte l'adresse d'un encadrant déjà lié à un autre compte » apparaît
(ADR-0008, décision 4). La personne s'est connectée avec un compte de la plateforme dont l'adresse est celle d'un
**encadrant** (référent, Commission, Coordinateur ou administrateur) que l'app a déjà lié à un autre compte de la
plateforme. L'app ne les rattache **jamais** toute seule : sinon une adresse reprise (famille, ancienne adresse d'un
autre) donnerait à la nouvelle personne le rôle et le travail de l'encadrant.

**Ce que voit la personne en attendant.** Une ligne neuve, `CHEF`, sans aucun droit, dont l'email est provisoire
(`attente-<wpUserId>@email-provisoire.invalid`) : **aucun email ne lui est envoyé**, et son adresse s'affiche « Adresse en
attente de vérification » dans l'app.

### Décider : est-ce la même personne ?

Seul l'admin peut le savoir (l'app ne lit la plateforme que pour la personne connectée). Le demander à la personne par une
autre voie que cette adresse, ou à un responsable qui connaît les deux.

- **Ce n'est pas la même personne** (autre personne de la famille, adresse reprise) : **ne rien faire**. La ligne
  provisoire prend l'adresse dès que l'encadrant ne la porte plus, c'est-à-dire à la prochaine connexion de l'encadrant
  s'il a changé d'adresse sur la plateforme, ou après l'étape 4 de cette procédure si son compte est obsolète. L'alerte
  disparaît alors seule.
- **C'est la même personne** (elle a un nouveau compte sur la plateforme) : rattacher ci-dessous.

### Étape A : relever les identifiants

```sql
SELECT id, name, email, wpUserId, role, emailPlateformeEnConflit
FROM users
WHERE email = '<adresse annoncée>'
   OR emailPlateformeEnConflit = '<adresse annoncée>';
```

Attendu : **deux lignes**. La ligne **neuve** (`email` = `attente-…@email-provisoire.invalid`, rôle `CHEF`, c'est
`<id_neuve>` et `<nouveau_wpUserId>`) et la ligne de **l'encadrant** (rôle autre que `CHEF`, c'est `<id_encadrant>` et
`<ancien_wpUserId>`). Tout autre résultat : s'arrêter.

### Étape B : la ligne neuve ne doit porter aucun travail

```sql
SELECT
  (SELECT COUNT(*) FROM chef_etape_statuts
     WHERE chefId = '<id_neuve>' AND origine = 'APP') AS validations_de_l_app,
  (SELECT COUNT(*) FROM justifications WHERE chefId = '<id_neuve>') AS justifications,
  (SELECT COUNT(*) FROM messages WHERE auteurId = '<id_neuve>') AS messages,
  (SELECT COUNT(*) FROM notifications
     WHERE destinataireId = '<id_neuve>' OR chefConcerneId = '<id_neuve>') AS notifications,
  (SELECT COUNT(*) FROM etape_referents WHERE referentId = '<id_neuve>') AS assignations,
  (SELECT COUNT(*) FROM chef_etape_statuts
     WHERE chefId = '<id_neuve>' AND origine = 'PLATEFORME') AS declarees_par_la_plateforme;
```

Attendu : **0 dans les cinq premières colonnes**. Sinon la personne a déjà travaillé avec le compte neuf : cette procédure
**ne fusionne pas deux lignes**, ne pas la lancer.

La dernière colonne **peut être supérieure à 0** : dès sa première requête, l'app a importé sur la ligne neuve ce que la
plateforme déclare (ses étapes cochées, jalons implicites compris, `origine = 'PLATEFORME'`). Ce n'est pas du travail de
la personne dans l'app : l'étape C les supprime, la synchronisation suivante les réimporte sur la ligne de l'encadrant.

### Étape C : rattacher (administrateur technique)

Précautions : faire une **sauvegarde** de la table `users` avant. **Ne jamais supprimer** une ligne (`DELETE FROM users …` :
`onDelete: Cascade` efface le travail, `docs/rgpd-comptes.md`).

```sql
START TRANSACTION;

DELETE FROM chef_etape_statuts
WHERE chefId = '<id_neuve>' AND origine = 'PLATEFORME';

UPDATE users
SET wpUserId = NULL,
    email = CONCAT('libre-', id, '@email-libere.invalid'),
    emailPlateformeEnConflit = NULL,
    updatedAt = UTC_TIMESTAMP(3)
WHERE id = '<id_neuve>' AND wpUserId = <nouveau_wpUserId>;

UPDATE users
SET wpUserId = <nouveau_wpUserId>,
    updatedAt = UTC_TIMESTAMP(3)
WHERE id = '<id_encadrant>' AND wpUserId = <ancien_wpUserId>;

-- Attendu : « 1 row affected » pour chacun des deux UPDATE. Sinon : ROLLBACK;
COMMIT;
```

Le `DELETE` retire les seules lignes que la plateforme avait déclarées sur la ligne neuve (jamais une validation de
l'app). Le premier `UPDATE` libère le `wpUserId` de la ligne neuve (il est unique) et la range sous une adresse
inutilisable ; le second donne ce `wpUserId` à la ligne de l'encadrant, qui garde son identifiant, son rôle, ses
assignations et son travail.

### Vérifier

À la requête suivante de la personne, l'app la reconnaît par son `wpUserId` : elle retrouve son rôle et son travail, son
nom, son avatar et son groupe sont repris de la plateforme, et l'alerte disparaît. Relire les deux lignes, par leurs
identifiants (la requête de l'étape A ne retrouve plus la ligne neuve, qui n'a plus l'adresse) :

```sql
SELECT id, name, email, wpUserId, role, emailPlateformeEnConflit
FROM users
WHERE id IN ('<id_neuve>', '<id_encadrant>');
```

La ligne neuve porte désormais une adresse `libre-…@email-libere.invalid` et aucun `wpUserId` ; la ligne de l'encadrant
porte le nouveau `wpUserId`.

Si **l'ancien compte de la plateforme** (`<ancien_wpUserId>`) sert encore à quelqu'un, sa prochaine connexion créera une
ligne neuve pour lui : c'est le signe que ce n'était pas la même personne, reprendre alors l'étape C à l'envers (remettre
l'ancien `wpUserId` sur la ligne de l'encadrant).

## Contrôle : les lignes d'encadrant qui n'ont aucun compte lié

Une ligne d'encadrant **sans `wpUserId`** (créée avant l'authentification WordPress, ou par le jeu de données de départ) est
la seule que l'app rattache encore par l'adresse (ADR-0008, décision 4) : le premier compte de la plateforme qui porte son
adresse la reprend, rôle compris. Pour les connaître :

```sql
SELECT id, name, email, role
FROM users
WHERE wpUserId IS NULL AND role <> 'CHEF';
```

Une ligne qui figure ici et dont la personne a un compte sur la plateforme se liera à sa première connexion. Une ligne
obsolète (personne n'a plus ce rôle) se repasse `CHEF` dans `/admin/users` ; ne pas la laisser traîner.
