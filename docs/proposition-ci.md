# Proposition : lancer `npm run check` en CI

**Statut : proposition, rien n'est appliqué.** `.github/workflows/docker.yml` n'est pas modifié (décision du mainteneur, 02/12/2026, zone 7, décision 4). Ce document donne le YAML, ce qu'il change, et la note à lire par la personne qui gère le déploiement. **Je n'ai pas pu exécuter ce YAML** (pas de dépôt distant ici) : il reste à essayer une première fois sur une branche.

## Le constat

`docker.yml` construit l'image et la pousse sur `ghcr.io` à chaque `push` sur `main` ou sur un tag `v*`. Il ne lance **aucun test** : une image avec un test rouge est publiée comme les autres. Et sans base MySQL, les tests d'intégration (`*.integration.test.ts`) sautent avec le message `IGNORÉ : …` : la contrainte `ON DELETE RESTRICT` n'est vérifiée que sur le poste du mainteneur.

`npm run check` enchaîne `tsc`, `eslint`, `knip`, `vitest` et `next build` (`GUIDE-CODE-PROPRE.md` §6). Le lancer en CI avec un MySQL de service donne, à chaque changement, la même garantie qu'en local.

## Ce qu'il faut savoir avant de l'écrire

- **`DATABASE_URL` doit désigner `127.0.0.1` ou `localhost`** : le test d'intégration refuse tout autre hôte. Avec un service MySQL du job, c'est le cas.
- **Le schéma doit exister** : `npx prisma migrate deploy` l'applique sur la base vide du service (jamais le seed, qui vide la base : `CLAUDE.md`). Le test travaille dans une transaction toujours annulée.
- **`npx prisma generate` avant `tsc`** : le `package.json` n'a pas de `postinstall`. Le `Dockerfile` le fait aussi avant `npm run build`.
- **`next build` n'a besoin d'aucune variable** : le `Dockerfile` construit sans environnement. `scripts/check-env.mjs` ne s'exécute qu'au démarrage du conteneur.
- **Version de MySQL** : la base locale est en 9.7.1, la version de production est **inconnue** (décision 3 de la zone 7). Le service de CI doit prendre celle de la production : à demander. Le YAML ci-dessous met `8.0` faute de mieux.
- **`prebuild`** (`scripts/build-icons.mjs`) lit le paquet local `@iconify-json/solar` : aucun accès réseau. **Il ne s'exécute pas dans ce job** : `npm run check` appelle `next build` directement, pas `npm run build`. `src/lib/icons.generated.ts` est versionné, la CI construit donc à partir du fichier commité ; une icône ajoutée sans relancer `npm run build:icons` ne serait détectée qu'au `docker build`.

## Option A (recommandée pour commencer) : un workflow à part

Aucun risque pour le déploiement : `docker.yml` ne bouge, le nouveau workflow ne bloque rien. Un échec se voit sur le commit ou la demande de fusion.

```yaml
# .github/workflows/check.yml
name: Check

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

jobs:
  check:
    runs-on: ubuntu-latest
    services:
      mysql:
        image: mysql:8.0
        env:
          MYSQL_ROOT_PASSWORD: root
          MYSQL_DATABASE: flambeau_progres_ci
        ports:
          - 3306:3306
        options: >-
          --health-cmd="mysqladmin ping -h 127.0.0.1 -proot"
          --health-interval=10s
          --health-timeout=5s
          --health-retries=10
    env:
      DATABASE_URL: mysql://root:root@127.0.0.1:3306/flambeau_progres_ci
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - run: npm ci
      - run: npx prisma generate
      - run: npx prisma migrate deploy
      - run: npm run check
```

`node-version: 22` est celui du `Dockerfile` (`node:22-slim`). Le mot de passe `root` n'est pas un secret : le service n'existe que le temps du job et n'écoute que sur le serveur du job.

## Option B : bloquer l'image tant que les tests sont rouges

Même job, mais dans `docker.yml`, avec `needs: check` sur le job `build`. Une image n'est alors poussée que si `npm run check` passe.

```yaml
jobs:
  check:
    # … le job de l'option A, sans le bloc `on:` …
  build:
    needs: check
    runs-on: ubuntu-latest
    # … inchangé …
```

## Note pour la personne qui gère le déploiement

1. **Option A** : rien ne change pour vous. Un nouveau workflow apparaît dans l'onglet *Actions*.
2. **Option B** : le job `build` attend `check`. **Un test rouge empêche la publication de l'image `latest`**, y compris pour un correctif urgent. Retour en arrière : retirer `needs: check`.
3. **Durée** : non mesurée. `tsc`, `eslint`, `knip`, `vitest` et `next build` s'enchaînent ; compter plusieurs minutes de plus avant la construction de l'image (option B).
4. **Aucun secret, aucune variable de dépôt** à créer.
5. **Première exécution** : la lancer à la main (`workflow_dispatch`) depuis une branche avant de fusionner, pour vérifier la version de MySQL et que `prisma migrate deploy` passe sur une base vide.
6. **MySQL** : indiquer la version de production pour remplacer `mysql:8.0`.
