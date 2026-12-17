# Tests dans le navigateur avec Playwright MCP

Claude peut ouvrir l'app dans un vrai navigateur, se connecter avec un compte de chaque rôle et rejouer les cases de
`docs/fonctionnalites.md`. Ce document dit comment c'est monté, comment capturer les connexions, quand les renouveler et
dans quelles limites s'en servir. **Le jugement visuel final reste celui du mainteneur** : Claude constate (le menu
affiche telle entrée, le bouton a telle classe, la page répond tel texte), il ne décide pas qu'un écran « est joli ».

Les options citées ont été relues dans la doc livrée avec **`@playwright/mcp` 0.0.86** (le `README.md` du paquet et la
sortie de `--help`). La version est épinglée dans `.mcp.json` : en changer demande de relire cette doc.

## 1. Ce qui est en place

`.mcp.json` (à la racine, commité) déclare **trois instances** du même serveur. Chacune a son navigateur et sa session :

| Instance | Compte | Rôle | Fichier de connexion |
| --- | --- | --- | --- |
| `playwright-admin` | le compte administrateur | `ADMIN`, **ne change jamais** | `.auth/admin.json` |
| `playwright-chef` | le compte chef | `CHEF`, **ne change jamais** | `.auth/chef.json` |
| `playwright-encadrant` | le compte d'encadrement | **change pendant les tests** : `REFERENT`, puis `COMMISSION_FORMATION`, puis `COORDINATEUR_NATIONAL` | `.auth/encadrant.json` |

Options communes (toutes dans la doc de la version 0.0.86) :

- `--isolated` : le profil du navigateur reste **en mémoire**, rien n'est écrit sur le disque ; fermer le navigateur perd la
  session.
- `--storage-state <fichier>` : l'état de connexion (cookies, stockage local) **chargé au démarrage** dans ce contexte
  isolé. Le fichier est **lu seulement** : le serveur ne le réécrit jamais, ce qui se passe pendant une série de tests
  disparaît à la fermeture.
- `--ignore-https-errors` : accepte le certificat auto-signé du serveur de dev. **Développement local uniquement.**
- `--browser chrome` : le Chrome installé sur la machine (pas de téléchargement de navigateur).
- `--output-dir .playwright-mcp/<instance>` : où vont les captures d'écran sans nom explicite. Dossier ignoré par git.

Le chemin `.auth/<role>.json` est relatif au dossier de travail du serveur : **lancer Claude Code depuis la racine du
dépôt**. Si le fichier manque, le premier outil de navigation répond
`Error reading storage state from …\.auth\admin.json: ENOENT` (relevé en test).

> **Windows.** `.mcp.json` lance `cmd /c npx …`. Cette commande a été validée **à la main, hors de Claude Code** (client
> MCP minimal : le serveur démarre, Chrome se lance, le chemin `.auth/…` est lu depuis la racine du dépôt, les cookies de
> l'état sont chargés). La page de la doc de Claude Code consultée ne mentionne pas le wrapper `cmd /c` : si `/mcp` montre
> un serveur en échec, c'est le premier point à regarder. Sous macOS ou Linux, remplacer `"command": "cmd"` et les deux
> premiers arguments (`"/c"`, `"npx"`) par `"command": "npx"`.

## 2. Premier lancement : approuver les trois serveurs

Un serveur déclaré dans le `.mcp.json` d'un projet n'est utilisé qu'après approbation (doc de Claude Code) : `claude mcp
list` affiche `⏸ Pending approval`. Lancer `claude` à la racine du dépôt, accepter les trois serveurs, puis `/mcp` pour
voir leur état. Claude ne s'approuve pas lui-même ces serveurs.

## 3. Capturer une connexion

Prérequis : Chrome installé, l'app servie en HTTPS sur le domaine de dev (`npm run dev:https`, voir `README.md`,
« Se connecter en local » : les cookies de la plateforme ne sont envoyés qu'à un domaine en `.flambeaux.org`). Lancer les
commandes **depuis la racine du dépôt** (les chemins `.auth/…` sont relatifs).

```bash
mkdir -p .auth            # PowerShell : mkdir .auth -Force
npx playwright@1.66.0-alpha-2026-11-18 open --channel chrome --ignore-https-errors --save-storage=.auth/admin.json https://dev.flambeaux.org:3000
```

`playwright@1.66.0-alpha-2026-11-18` est la version de Playwright qu'épingle `@playwright/mcp` 0.0.86 ; `open`,
`--channel`, `--ignore-https-errors` et `--save-storage` sont dans la sortie de `npx playwright open --help` de cette
version. Une commande par compte, **en changeant seulement le nom du fichier** :

| Compte | `--save-storage=` |
| --- | --- |
| administrateur | `.auth/admin.json` |
| chef | `.auth/chef.json` |
| encadrant | `.auth/encadrant.json` |

Pas à pas :

1. La commande ouvre une fenêtre Chrome neuve (profil vierge). L'app renvoie vers la connexion WordPress.
2. Se connecter **à la main** avec le compte voulu (cocher « se souvenir de moi » si le formulaire le propose : le cookie
   dure plus longtemps). Vérifier que l'app affiche bien le compte attendu.
3. **Fermer la fenêtre** : d'après l'aide de la commande, l'état est enregistré à la fin (« save context storage state at
   the end »). La commande de contrôle ci-dessous le confirme.
4. Vérifier que le fichier existe et que les cookies de la plateforme y sont, sans afficher leurs valeurs :

```bash
node -e "for (const r of ['admin','chef','encadrant']) { try { const c = require('./.auth/' + r + '.json').cookies.filter(k => k.name.startsWith('wordpress_logged_in')); console.log(r, c.length ? c.map(k => k.expires > 0 ? 'expire le ' + new Date(k.expires * 1000).toISOString().slice(0, 10) : 'cookie de session').join(', ') : 'aucun cookie wordpress_logged_in'); } catch { console.log(r, 'fichier absent'); } }"
```

Cette commande marche telle quelle sous bash et sous PowerShell. Elle répond `fichier absent`, `aucun cookie
wordpress_logged_in` (la connexion n'a pas abouti), `expire le AAAA-MM-JJ` ou `cookie de session`.

Ces fichiers contiennent **des cookies de session valides** : qui les lit se connecte en tant que ce compte. Ils vont dans
`.auth/`, ignoré par git (`/.auth/` dans `.gitignore`) :

```bash
git check-ignore -v .auth/admin.json .auth/chef.json .auth/encadrant.json   # doit afficher la règle /.auth/ trois fois
```

## 4. Le compte encadrant : changer de rôle sans se reconnecter

**Le rôle n'est pas dans le cookie.** La session WordPress dit *qui* est la personne ; le rôle est une colonne de la ligne
`User` de l'app (ADR-0003). `ouvrirSession()` (`src/lib/auth-server.ts`) relit cette ligne **à chaque requête** (`reconcilier`),
puis en tire le menu, les espaces et les droits. Le cache de 60 secondes de `getSessionWp` ne garde que la réponse de
WordPress, pas le rôle. Donc :

- **changer le rôle de l'encadrant depuis l'instance `playwright-admin`** (`/admin/users`, bouton de modification de la
  ligne) suffit : l'instance `playwright-encadrant` voit son nouveau rôle à la requête suivante, **sans recapturer la
  connexion** ;
- l'administrateur peut changer le rôle de n'importe qui d'autre que lui, jamais le sien (ADR-0005) : c'est le compte qui
  change les rôles, son propre rôle ne bouge donc pas.

**Après chaque changement de rôle, recharger entièrement la page dans l'instance encadrant** (naviguer de nouveau vers
l'adresse, pas cliquer un lien) : `next.config.ts` garde les pages dynamiques **5 minutes** dans le routeur du navigateur
(`staleTimes.dynamic: 300`), et une navigation par clic pourrait montrer l'ancien menu. Le cookie `derniere-vue`,
lui, suit le compte dans son navigateur : ouvrir une page de l'espace voulu.

**Série type** (un seul rôle à la fois, l'instance encadrant ne se reconnecte jamais) :

1. **Avant de commencer, relever** le rôle d'origine de l'encadrant et ses étapes assignées (`/admin/users`,
   `/admin/assignations`).
2. Rôle `REFERENT` : rejouer les cases du référent.
3. Admin : changer le rôle en `COMMISSION_FORMATION`. Recharger. Rejouer les cases de la Commission.
4. Admin : changer le rôle en `COORDINATEUR_NATIONAL`. Recharger. Rejouer les cases de la Coordination.
5. **Remettre à la fin le rôle d'origine** (celui relevé à l'étape 1), même si un test a échoué en route. Vérifier dans
   `/admin/users`.

**Ne jamais passer par `CHEF` pendant la série.** Passer d'un rôle d'encadrement à un autre **conserve** les assignations
(ADR-0005, ligne 23) ; devenir `CHEF` les **supprime** dans la même transaction (ADR-0005, ligne 22) et remettre
`REFERENT` ensuite ne les rend pas. Si cela est arrivé, les réassigner à la main dans `/admin/assignations` d'après la
liste relevée à l'étape 1.

## 5. Renouveler une connexion

Les cookies de la plateforme expirent. Signes : l'instance est renvoyée vers la connexion WordPress au lieu d'afficher
l'app ; ou la commande de contrôle du §3 dit `expire le` avec une date passée, ou `fichier absent`. Pour renouveler un
compte :

1. Relancer **la commande de capture du §3 pour ce compte seulement** et se reconnecter à la main.
2. Fermer la fenêtre, relancer la commande de contrôle.
3. Relancer l'instance concernée (`/mcp`, puis Reconnect) : le fichier n'est lu qu'au démarrage du navigateur de
   l'instance.

Se déconnecter avec un de ces comptes (dans l'app ou sur la plateforme) **peut invalider la session** capturée : le
fichier ne marche alors plus et il faut le recapturer. Ne pas se déconnecter avec ces comptes dans un autre navigateur
pendant une série de tests.

## 6. Règles d'usage

- **Base de dev uniquement, jamais la production.** Avant une série, vérifier que `DATABASE_URL` de `.env` désigne
  `localhost` ou `127.0.0.1` (les tests d'intégration refusent déjà tout autre hôte). Rejouer les cases écrit en base :
  validations, messages, suppressions, changements de rôle.
- **En local, `SMTP_HOST` est vide dans `.env` : aucun courriel ne part** (vérifié le 13/12/2026 ; l'app le dit au
  démarrage : « Configuration SMTP incomplète »). Rejouer une case qui « envoie un courriel » crée les notifications dans
  l'app mais n'envoie rien : le courriel lui-même ne se constate pas en local, et une case qui le demande reste à la main
  du mainteneur (en ligne ou avec un SMTP de test). Relire `.env` avant une série : la valeur peut changer.
- **Jamais le compte réel d'un membre.** Les trois comptes sont des comptes de test, créés pour cet usage. Un fichier
  capturé avec un vrai compte donnerait à tout outil qui le lit la session de cette personne.
- **Écart connu (08/12/2026) : `playwright-admin` utilise le compte réel du mainteneur**, administrateur dans l'app.
  Accepté provisoirement par le mainteneur, en connaissance de cause. Conséquences : `.auth/admin.json` donne la session
  de cette personne à qui le lit, et les captures et les relevés montrent ses données (ses propres justifications dans
  les files de la Commission, par exemple). **Solution prévue** : demander à l'administrateur de la plateforme un compte
  de test, le passer `ADMIN` dans l'app (`/admin/users`), puis recapturer `.auth/admin.json` (§3, la commande de ce
  compte seulement) et relancer l'instance (§5). Cet écart se retire de cette liste à ce moment-là.
- **Les fichiers de `.auth/` sont des secrets** : jamais commités (vérifier avec `git check-ignore`), jamais collés dans un
  message ou une issue, jamais lus ni affichés par Claude. Les captures d'écran de `.playwright-mcp/` peuvent montrer des
  noms et des messages de la base de dev : ignorées par git aussi.
- **`--ignore-https-errors` ne sert qu'en local.** Ne jamais l'ajouter à une instance qui vise une autre adresse que le
  serveur de dev.
- **Playwright MCP n'est pas une frontière de sécurité** (le README du paquet le dit) : l'instance fait ce que Claude lui
  demande, avec les droits du compte. Un compte `ADMIN` peut modifier les rôles, les étapes et les formations de la base.
- **Une instance = un compte.** Ne pas se connecter à un autre compte dans une instance ; changer le rôle, c'est le
  rôle du compte encadrant, pas son identité.
- **Le rôle d'origine de l'encadrant est remis à la fin de chaque série**, et ses assignations vérifiées (§4).
- **Aucune case de `docs/fonctionnalites.md` ne se coche à la place du mainteneur** : le compte rendu de Claude dit ce
  qui est conforme et ce qui s'écarte, avec une capture de chaque écart ; la case se coche après le jugement visuel.

## 7. Vérifier qu'une instance marche

Dans une session `claude` lancée à la racine du dépôt, après approbation : demander à Claude d'ouvrir
`https://dev.flambeaux.org:3000` avec `playwright-admin` et de lire le texte du menu latéral. Une page de connexion
WordPress signale un fichier de connexion absent ou expiré (§5). Un message `ENOENT` signale un fichier absent (§1).

## 8. Pièges de mesure

Tirés d'une erreur de la passe manuelle de la zone 7c (08/12/2026) : une mesure fausse donne un écart qui n'existe pas,
ou cache un vrai. Avant de rapporter un écart, vérifier qu'on a mesuré la bonne chose.

- **Mesurer l'élément qui porte la classe, pas son enfant.** `sr-only` réduit l'élément à 1 × 1 px, rogné, et
  `md:not-sr-only` le rend à partir de 768 px. Le `<h1>` d'un `<header class="sr-only md:not-sr-only">` garde pourtant sa
  taille propre sous 768 px : lire sa boîte (`getBoundingClientRect`) ou son style calculé dit « visible » alors que le
  `<header>` qui le contient est masqué. Pour savoir si un titre est masqué, lire la boîte de l'élément qui porte la
  classe (le `<header>`), pas celle de son contenu. Vaut pour toute classe qui agit sur le conteneur : `hidden`,
  `invisible`, `opacity-0`, `overflow-hidden`, `clip`.
- **Couper les transitions avant de lire une couleur, une ombre ou une opacité.** Dans le Chrome automatisé, les
  transitions CSS et les animations de framer-motion (utilisé par HeroUI pour les popovers, les modales, les menus)
  **n'avancent que si une image est forcée** : sans cela, la lecture tombe sur une valeur intermédiaire, ou sur la valeur de
  départ restée figée, et on rapporte un anneau de focus, un survol ou une opacité qui ne sont pas ceux de l'écran.
  - Transitions et animations CSS : injecter, par `browser_evaluate`, une feuille `*, *::before, *::after { transition:
    none !important; animation: none !important; }`, puis lire.
  - framer-motion anime en JavaScript : la feuille ci-dessus ne l'arrête pas. Forcer une image (une capture d'écran, ou
    `browser_wait_for`) puis lire **deux fois, à quelques centaines de millisecondes d'écart** : deux valeurs
    identiques sont la valeur finale ; deux valeurs différentes disent que l'animation avance encore.
  - Le même piège vaut pour le survol et le focus : amener le curseur ou le focus sur l'élément, **puis** forcer une
    image, **puis** lire.
