# Conflit d'email : procédure de l'administrateur

> **Écrite avant le code.** Elle vaut quand l'alerte de la zone 6 (`docs/refacto-qualite.md`,
> [ADR-0008](./adr/0008-identite-et-rattachement-des-comptes.md) décision 5) est en service : la colonne
> `emailPlateformeEnConflit` qu'elle interroge n'existe pas encore dans la base.

## Quand l'ouvrir

L'alerte **« L'email de N personnes n'a pas pu être mis à jour »** s'affiche sur `/admin/dashboard`. Elle nomme cette
procédure.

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
    updatedAt = NOW(3)
WHERE id = '<id_porteur>'
  AND email = '<adresse en conflit>';

-- Attendu : « 1 row affected ». Sinon : ROLLBACK;
COMMIT;
```

Si cette ligne porte encore des assignations, la repasser `CHEF` dans `/admin/users` (ADR-0005, ligne 22) ; les emails que
l'app lui enverrait encore échoueraient sans bloquer personne (ADR-0006, `prevenir` journalise et continue).

## Vérifier

À la requête suivante de la personne, l'app trouve l'adresse libre, l'enregistre et efface `emailPlateformeEnConflit`.
Relancer la requête de l'étape 1 : la personne n'y figure plus, et l'alerte a disparu du tableau de bord. Si elle
persiste, lire le journal du serveur : l'évènement y est inscrit avec les identifiants des deux lignes.

## Ce que cette procédure ne fait pas

Elle **ne fusionne pas deux lignes**. Si le porteur est une ancienne ligne de la **même** personne et qu'on veut récupérer
son travail, ce n'est pas cette procédure.
