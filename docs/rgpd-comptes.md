# Comptes et RGPD — effacement et anonymisation

> **Statut : travail futur. Rien n'est décidé.** Ce document ne fait pas partie du refacto qualité. Il reprend ce que
> l'[ADR-0008](./adr/0008-identite-et-rattachement-des-comptes.md) (décision 3) reporte : aujourd'hui, une personne qui
> n'est plus membre garde tout dans l'app, et l'effacement comme l'anonymisation seront traités plus tard, avec une
> gestion plus stricte des données.

## Ce qui est vrai aujourd'hui

- **L'app n'efface jamais un compte.** Aucune suppression d'utilisateur dans `src/` : seul le seed vide la table. Il n'y a
  ni écran, ni action, ni circuit de demande d'effacement.
- Une personne qui ne peut plus entrer (plus membre, ou compte supprimé sur WordPress) **garde tout** : sa fiche (nom,
  email, avatar, groupe, celui de sa dernière connexion), ses justifications, ses messages, ses fichiers, ses
  notifications. Un effacement fait sur la plateforme ne se répercute pas dans l'app.
- Les fichiers déposés sont des lignes `Fichier` (`cheminFichier`) qui pointent vers le dossier `/app/uploads`.

## Ce que prévoit la plateforme

Réponse de l'administrateur de la plateforme (02/12/2026) : **aujourd'hui, rien n'est fait pour une personne qui n'est
plus membre.** Le projet est de limiter ses droits, puis de bloquer son compte un an après, et peut-être d'afficher un
bandeau sur la plateforme. C'est un projet de la plateforme, pas une décision de l'app.

- L'app n'a **rien à changer** : elle garde tout (ADR-0008, décision 3), et un compte bloqué sur la plateforme ne pourra
  simplement plus s'y connecter.
- **Un blocage n'efface ni n'anonymise rien dans l'app.** La question de ce document reste entière, un an après comme
  aujourd'hui.
- L'alerte « référents pas vus depuis 6 mois » (zone 6 de `docs/refacto-qualite.md`) couvre le délai avant le blocage.

## Le risque à connaître avant d'écrire quoi que ce soit : la cascade

Le schéma relie la ligne d'un utilisateur à son travail par `onDelete: Cascade`. **Supprimer la ligne ne retire pas
seulement une fiche** :

| Relation | Si la ligne de l'utilisateur est supprimée |
| --- | --- |
| `ChefEtapeStatut.chef` | la progression du chef disparaît, écussons à remettre compris |
| `Justification.chef` | ses justifications disparaissent, avec leurs `Message` et leurs `Fichier` |
| `Message.auteur` | **les messages qu'il a écrits disparaissent, y compris dans les dossiers des autres chefs** (et le `Fichier` qui leur est attaché) |
| `EtapeReferent.referent` | ses assignations disparaissent |
| `Notification.destinataire`, `Notification.chefConcerne` | les notifications qui le concernent disparaissent |
| `ChefEtapeStatut.valideePar`, `Justification.valideePar`, `RemiseEcussons.creePar` | `SetNull` : la validation ou la remise reste, **sans nom** |

Deux conséquences :
- supprimer un **référent** troue les discussions de dossiers qui ne sont pas les siens ;
- une cascade ne supprime que des **lignes** : les fichiers du dossier `/app/uploads` resteraient sur le disque.

## Questions à trancher, le moment venu

1. **Effacer ou anonymiser ?** Anonymiser la ligne (vider nom, email, avatar, groupe en gardant le travail) évite la
   cascade ; c'est une piste à comparer, pas une décision. Elle heurte la décision 4 de l'ADR-0008 : sans email, la
   personne qui revient ne retrouve plus sa ligne.
2. **Qui demande, et qui exécute ?** Aucun circuit n'existe. `/admin/users` est l'écran d'administration des comptes
   (ADR-0005 dit déjà qui peut y changer un rôle).
3. **Que deviennent les dossiers évalués par d'autres, les écussons déjà remis, ceux à remettre ?**
4. **Les fichiers sur disque** : qui les retire, et quand.
5. **Combien de temps garder le travail d'un ancien membre ?** Aucune durée n'est fixée ; le cadre juridique est à établir
   avec le mouvement.
6. **Faut-il répercuter un effacement fait sur la plateforme ?** Aujourd'hui l'app ne le voit pas : elle ne lit
   WordPress que pour la personne connectée.

## Voir aussi

- [ADR-0008](./adr/0008-identite-et-rattachement-des-comptes.md), décisions 3 et 4.
- [ADR-0005](./adr/0005-qui-change-les-roles-et-les-assignations.md) : repasser un utilisateur `CHEF` retire ses assignations.
- `prisma/schema.prisma` : les `onDelete` de `User`.
