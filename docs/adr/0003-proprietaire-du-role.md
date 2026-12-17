---
status: accepted
---

# Le rôle appartient à l'app ; WordPress ne dit que l'appartenance

Le rôle décide de tout : les espaces accessibles, le droit d'évaluer, le droit de valider. Il faut
donc savoir qui l'écrit. Nous décidons que **c'est l'app, et seulement l'app**.

## L'état réel du code, qui fonde la décision

`getCurrentUser` (alors dans `lib/wordpress-auth.ts:184-253`, aujourd'hui `reconcilier` de `services/compte.service.ts`) réconcilie le compte à chaque requête et écrit
`email`, `name`, `image` et `groupe` depuis le profil WordPress. Il **n'écrit jamais `role`** : ni à
la création (le champ prend le défaut Prisma `CHEF`), ni à la mise à jour. Le seul écrivain de `role`
dans tout le dépôt est `UserService.updateRole`, appelé par l'écran `/admin/users`. Le profil
WordPress ne porte d'ailleurs aucun rôle : il ne dit que membre ou `flbx_not_member`.

Il n'y a donc **pas de conflit** entre deux sources, contrairement à ce que la formulation initiale
de la question laissait croire. La décision consiste à figer cet état et à le rendre vérifiable.

## La règle

- Le rôle est une donnée de l'app, administrée dans `/admin/users`.
- WordPress ne répond qu'à une question : cette personne est-elle membre ?
- **Invariant à tester** : `reconcilier(profilWp)` ne modifie jamais `role`. Aujourd'hui c'est vrai
  par rédaction ; après la zone 6, ce sera vrai par test.

## Conséquence assumée

**Devenir référent est un geste d'administration dans l'app**, jamais un effet de bord de la
plateforme. Personne n'est promu parce qu'il a rejoint un groupe WordPress : quelqu'un doit le dire
dans `/admin/users`. L'oubli est donc possible, et rien ne le signalera — c'est le prix de la
simplicité, et il se paie dans un écran prévu pour ça.

## Pourquoi pas l'inverse

Faire venir le rôle de WordPress demanderait un champ ou une capacité côté plateforme, une table de
correspondance « capacité WP → `UserRole` », et transformerait `/admin/users` en lecture seule : sans
cela, l'admin modifierait un rôle que la requête suivante écraserait. C'est un chantier à part, qui
n'entre pas dans le refacto qualité.

## Cas à tester (zone 6)

| # | Cas | Attendu |
| --- | --- | --- |
| 1 | `reconcilier()` sur un compte dont le rôle en base est `REFERENT` | le rôle reste `REFERENT` |
| 2 | `reconcilier()` crée un compte | rôle `CHEF` (défaut Prisma) |
| 3 | `reconcilier()` met à jour email, nom, avatar ou groupe | `role` absent du `data` de l'`update` |
| 4 | un rôle changé dans `/admin/users` | effectif dès la requête suivante (`ouvrirSession` relit la ligne) |
