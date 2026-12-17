# Évolution du référentiel — à faire avant avril

> **Statut : idée à valider avec la Commission Formation. Rien n'est décidé.** Ce document ne fait pas
> partie du refacto qualité : il décrit une fonctionnalité future, à cadrer puis à développer avant
> avril, quand la Commission réécrira les objectifs.

## Le besoin

Permettre à la Commission Formation de **modifier le référentiel** (les étapes et leurs objectifs)
**sans perdre ni invalider le travail déjà soumis par les chefs**.

Aujourd'hui, la gestion du référentiel est dans `/admin/etapes` (administrateur et Commission, ADR-0005).
Elle sait créer, modifier, et supprimer un objectif ; mais une justification est rattachée à un objectif
précis, et la supprimer avec lui effacerait le travail d'un chef. Réécrire les objectifs d'une étape
tout en gardant l'historique est donc un chantier à part entière.

## Ce qui est déjà en place : le garde-fou

Depuis l'ADR-0005, **supprimer un objectif qui a déjà des justifications est refusé, pour tous les
rôles**, avec un message qui l'explique (`ObjectifService.remove`, `MESSAGE_OBJECTIF_AVEC_JUSTIFICATIONS`).
Aucune donnée de chef ne peut être effacée par la gestion du référentiel.

Il n'existe aucune suppression d'étape dans l'app.

**La contrainte de base est faite** (30/11/2026) : la clé étrangère `justifications.objectifId` est en
`ON DELETE RESTRICT`. Même un chemin qui contournerait `ObjectifService.remove` (une requête directe, un
futur écran) ne peut pas effacer le travail d'un chef en supprimant son objectif. Un test d'intégration
le prouve contre la vraie base, pour l'objectif **et** pour l'étape qui le porte.

Ce garde-fou **reste en place tant que l'archivage décrit ci-dessous n'existe pas**. Il est volontairement
brutal : il bloque aussi un objectif qu'on voudrait légitimement retirer. L'archivage est ce qui
permettra de le lever sans rien perdre.

## Les pistes envisagées

À valider avec la Commission, une par une :

1. **Une étape validée reste validée.** Changer le référentiel ne remet pas en cause une validation
   déjà prononcée (le chef garde son écusson et sa progression).
2. **Un objectif retiré est archivé, pas effacé.** Il disparaît des écrans qui listent le référentiel
   courant, mais le chef garde ses soumissions visibles (fil, fichiers, statut).
3. **Les nouveaux objectifs s'ajoutent.** Ils apparaissent pour les chefs qui n'ont pas encore terminé
   l'étape.
4. **Modifier le texte d'un objectif ne remet pas en cause les soumissions existantes.** Le texte change,
   les justifications restent rattachées à l'objectif.
5. **Les chefs en cours de parcours sont traités au cas par cas** : un chef qui a déjà commencé une
   étape peut avoir un parcours mixte (anciens objectifs, nouveaux objectifs), à arbitrer avec la
   Commission plutôt que par une règle automatique.

## Les questions ouvertes

- **Qu'est-ce qui compte pour terminer une étape après un changement ?** Le dossier est « complet »
  quand toutes les compétences et réalisations de l'étape sont validées
  (`chefsAyantToutValide`). Si on ajoute un objectif, un chef qui avait terminé son dossier mais n'a pas
  été validé redevient-il incomplet ? Si on archive un objectif, compte-t-il encore dans le total ?
- **Une soumission en attente sur un objectif archivé peut-elle encore être validée ?** Si oui, par qui,
  et le chef est-il prévenu ? Si non, que devient-elle (retour en brouillon, refus motivé, ou
  conservation en lecture seule) ?
- Que se passe-t-il pour un objectif dont le **type** change (compétence en réalisation), alors que le
  circuit d'évaluation diffère (Étape 3) ?
- La Commission veut-elle une **version** du référentiel (« référentiel d'avril ») ou une modification
  continue ?

## Pistes techniques (non décidées)

- Un champ d'archivage sur l'objectif (date ou statut) plutôt qu'une suppression ; les requêtes qui
  listent le référentiel courant le filtrent, celles qui listent le travail d'un chef non.
- Tests : un cas par piste retenue, comme pour les ADR (« un cas = un test »).
