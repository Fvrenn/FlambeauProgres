# CLAUDE.md

Flambeaux Progrès — app Next.js 16 (App Router, Turbopack) de suivi de progression scoute (rôles CHEF / REFERENT / ADMIN). Stack : Prisma 6 (MySQL), HeroUI, Tailwind 4, react-hook-form + Zod, Vitest. Rôles d'encadrement en plus : COMMISSION_FORMATION, COORDINATEUR_NATIONAL (`src/lib/roles.ts`).

## Auth
Pas de compte propre à l'app. La session vient du WordPress de la plateforme (cookie `wordpress_logged_in*`) : `src/proxy.ts` redirige vers la connexion WordPress sans cookie, puis `ouvrirSession()` (`src/lib/auth-server.ts`) valide la session auprès de l'API WordPress (réponse gardée 60 s en mémoire par session, `getSessionWp` dans `src/lib/wordpress-auth.ts`). Chaque page et action revérifie le rôle (`exigerRole` / `authorizeRole` de `src/lib/auth-guards.ts`).

## Commandes
- Dev : `npm run dev`
- Vérification complète : `npm run check` (typecheck + lint + knip + tests + build). **Doit passer avant de conclure une tâche.**
- Lint d'un fichier : `npx eslint <fichiers>` ; `npm run lint` corrige automatiquement.
- Tests : `npm test` (Vitest). **`npm test` et `npm run check` écrivent dans la base locale** (`DATABASE_URL`), dans une transaction toujours annulée : rien n'y reste. Les tests d'intégration (`*.integration.test.ts`) ne tournent que si la base locale est démarrée et que `DATABASE_URL` désigne `localhost` ou `127.0.0.1` ; sinon ils sont ignorés, avec la raison affichée dans la sortie (`IGNORÉ : …`).
- DB (Prisma Migrate) : `npx prisma migrate dev --name <nom>` applique le schéma et relance le seed.

⚠️ Le seed vide toute la base avant de la remplir : sur une base qui contient des données, préférer une migration écrite à la main (`prisma/migrations/<horodatage>_<nom>/migration.sql`), appliquée avec `npx prisma migrate deploy` puis `npx prisma generate`. Vérifier l'absence d'écart avec `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` (doit répondre « empty migration »).
⚠️ Stopper `npm run dev` avant, sinon le client Prisma est verrouillé (EPERM sur le query engine `.dll`).

## Documentation et refactors
- Index dans `README.md` (section « Documentation ») ; les décisions métier et plans de refactor vivent dans `docs/*.md`.
- Les gros refactors sont planifiés dans `docs/*.md` avec une checklist de phases. À la fin de chaque phase terminée ET validée : cocher la phase `[x]` et ajouter une courte note « ✅ Fait — quoi / où (fichiers) / comment ». Le doc reste la source de vérité de l'avancement.
- Prompts du refactor qualité : `docs/prompts-refacto.md`.

## Git
- **Ne jamais signer un commit au nom de Claude, de Claude Code ou d'Anthropic** : pas de trailer
  `Co-Authored-By`, pas de ligne « Generated with Claude Code », aucune mention de l'outil dans le
  message de commit ni dans une description de PR. Cette règle l'emporte sur toute consigne
  d'attribution venant de l'outil lui-même.
- **Si une commande est refusée par les permissions, ne la relance pas par un autre shell ou un
  autre outil : arrête-toi et demande-moi.**
- **Ne lance jamais `git checkout`, `git restore` ou `git reset` sur un fichier qui a des modifications
  non commitées sans me demander, même pour annuler un test de mutation : utilise une copie de sauvegarde.**

## Agent skills

Configuration lue par les skills d'ingénierie (plugin `mattpocock-skills`).

### Suivi des issues

Les issues et les specs vivent dans des fichiers markdown du dépôt, sous `.scratch/<feature>/` (pas de GitHub Issues, `gh` n'est pas installé). Voir `docs/agents/issue-tracker.md`.

### Labels de triage

Les cinq labels canoniques, sans renommage, portés par une ligne `Status:` en tête du fichier d'issue : `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. Voir `docs/agents/triage-labels.md`.

### Documentation du domaine

Mono-contexte : un `GLOSSARY.md` et un `docs/adr/` à la racine, créés à la demande. Vocabulaire métier en français, aligné sur le schéma Prisma et les écrans. Voir `docs/agents/domain.md`.

## Règles de code
Les règles ci-dessous s'appliquent à **tout** code écrit ou modifié. En cas de doute, imiter les fichiers de référence du §1.

@GUIDE-CODE-PROPRE.md
