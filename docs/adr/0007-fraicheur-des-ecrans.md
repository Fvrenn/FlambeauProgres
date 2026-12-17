---
status: accepted
---

# Après une écriture, les écrans de celui qui agit sont justes tout de suite ; ceux des autres le sont à leur prochaine navigation, sauf le fil de discussion

Trois mécanismes de fraîcheur cohabitent sans source de vérité : `RafraichirSiDejaAffiche` (monté à la main sur 16
sites), une sonde de 30 s sur les notifications (`RafraichissementSurNotification`, quatre écrans) et un rechargement
de 7 s du fil (`useDiscussionThread`). Les `revalidatePath` des actions se contredisent, et le mécanisme de
rafraîchissement masque ce qui manque. Les décisions du 01/12/2026 fixent **ce qui doit être à jour, pour qui, et
après quel délai**, avant que la carte G de `docs/refacto-qualite.md` (zone 5) n'écrive le module qui traduit une
écriture en routes.

## Ce que fait Next ici (lu dans la doc livrée avec le paquet, pas observé à l'écran)

- Toutes les pages sont dynamiques, et le navigateur en garde la copie **5 minutes** : `experimental.staleTimes.dynamic: 300`
  (`next.config.ts`), choix voulu par le commit `e5c8b1b` du 28/09/2026 (« affichage instantané des pages en cache avec
  rafraîchissement en arrière-plan »). Revenir sur un écran visité depuis moins de 5 minutes l'affiche d'abord tel qu'il
  était.
- `revalidatePath`, appelé dans une action, ne vide que le cache **du navigateur de celui qui a lancé l'action**
  (`revalidatePath.md` : « Updates the UI immediately (if viewing the affected path) »). Il ne dit rien aux navigateurs des
  autres. Aujourd'hui, la même doc précise qu'il fait aussi rafraîchir **toutes les pages déjà visitées** de l'acteur,
  « temporairement » : la liste de routes d'une écriture doit donc être exacte dès maintenant, pour le jour où Next la
  limite à la route nommée.
- Un layout partagé n'est pas rechargé à chaque navigation, seulement le segment de page qui change
  (`staleTimes.md`).

## Les cinq décisions

**1. Les écrans de celui qui agit sont justes dès qu'il les ouvre, sans passer par une version périmée, même une
seconde.** Exemple : un référent valide la réalisation B2 depuis `/referent/dashboard`, puis ouvre « Suivi » qu'il avait
visité deux minutes plus tôt : « En attente » ne doit plus contenir B2, pas même le temps d'un rafraîchissement.
La liste de ces écrans est écrite **une fois par écriture** (tableau ci-dessous). Alternative écartée : tolérer un
instant de vieux pour celui qui vient d'agir (le rafraîchissement de la décision 5 le corrigerait en une seconde) :
quelqu'un qui vient de valider s'attend à voir sa validation partout.

**2. Pour les écrans des *autres*, le délai acceptable va jusqu'à leur prochaine navigation.** La sonde de 30 s est
retirée. Un encadrant dont l'écran est ouvert ne voit **pas** arriver seule une nouvelle justification : l'email part
tout de suite (ADR-0006), et une justification attend des jours (la Remise a lieu une fois par an). Le retour sur
l'onglet est un moment où un rafraîchissement est **permis**, pas **exigé**. La règle vaut dans les deux sens
(chef vers encadrant, encadrant vers chef), le fil de discussion mis à part (décision 3). Alternative écartée : garder la
sonde comme exigence ; elle guette les notifications, pas la donnée, ne tourne que sur quatre écrans et ne voit jamais
rien pour un admin sans assignation (glossaire, « Étapes suivies »), donc le comportement changeait d'un écran à l'autre.
**Conséquence** : deux promesses de `docs/fonctionnalites.md` disparaissent quand la sonde part, §1.2 (« quand une
nouvelle notification arrive, la page se rafraîchit d'elle-même », ligne 100) et §3.1 (« la page se rafraîchit à
l'arrivée d'une notification », ligne 291). Le fichier est modifié **avec** la suppression, pas avant.

**3. Le fil de discussion se comporte comme une messagerie.** Tant que la modale est ouverte et l'onglet visible, le
message de l'autre et la clôture du fil apparaissent seuls en quelques secondes (7 s aujourd'hui, valeur gardée). Le
rechargement de `useDiscussionThread` est donc **une exigence**, qu'on répare (ses deux erreurs ESLint,
`react-hooks/refs` et `set-state-in-effect`) et qu'on ne retire pas. Exemple : un chef a la modale de B2 ouverte, le
référent clique « Valider » : le pied de la modale du chef passe à « Réalisation validée, fil clôturé » sans qu'il touche
à rien. Sans cela, il écrit dans un fil déjà clôturé : le serveur refuse (« le fil est clôturé »), sa bulle provisoire
disparaît, l'erreur s'affiche, et son texte reste dans le champ. Alternative écartée : un fil rechargé à l'ouverture, à
l'envoi et au retour sur l'onglet, avec un rechargement quand l'envoi est refusé. C'est le seul endroit où un écran
périmé fait écrire dans le vide ; une modale de conversation fait attendre une réponse.

**4. Le compteur et la liste d'un écran viennent du même instant à chaque navigation.** Les compteurs « Évaluations »
et « Validations » de la barre latérale sont calculés dans `(app)/layout.tsx`, que Next ne recharge pas à chaque
navigation : sur un écran, le compteur peut dire 3 pendant que la liste, rechargée, en montre 4. **Exigence** ; l'effet, lu dans la doc, a été
constaté à l'écran le 01/12/2026 (constat ci-dessous). Le mécanisme de la décision 5, dans sa première forme, ne la
garantissait pas (il ne rafraîchissait que le retour sur une page en cache, pas une navigation neuve).
Alternative écartée : laisser le compteur périmé jusqu'au rechargement complet, ce qui fait se contredire deux chiffres
côte à côte.

**Constat du 01/12/2026 (zone 5) : l'effet est réel.** Compte Commission sur l'accueil, un chef soumet une réalisation
d'Étape 3, puis la Commission ouvre « Évaluations » depuis la barre latérale : la liste affiche 11 (à jour) et le
compteur 10, jusqu'à un aller-retour par une autre page. Un premier constat, fait après un retour sur une page déjà
visitée, était conforme et ne permettait pas de conclure. **Correction** : la décision 5 est étendue, le mécanisme
rafraîchit à **chaque changement d'adresse**, première visite comprise (voir « Précisions de la zone 5 »). Coût accepté :
une requête de plus par navigation. **Revérifié à l'écran le 01/12/2026** (cas 25) : conforme.

**5. Un écran qui montre d'abord la copie en cache se corrige seul, en environ une seconde, sans bandeau, et aucun
écran ne choisit ce rafraîchissement.** Le cache de 5 minutes est gardé. La garantie vient du socle, pas de montages à la
main : un test échoue si un écran sort de la règle. Le **mécanisme est conservé**, donc son identifiant ne doit plus
être régénéré à chaque rendu serveur (`crypto.randomUUID()` dans `RafraichissementArrierePlan`, qui fait grossir sans
borne le `Set` de `RafraichirSiDejaAffiche`), et son montage passe dans le socle. Alternatives écartées : retirer le cache
(chaque navigation attendrait le serveur, et seuls `(dashboard)` et `(referent)` ont un écran de chargement) ; un
bandeau « données du 14:01, actualiser » (du bruit pour une seconde de vieux). Ce qu'un autre a changé reste donc vu
périmé au plus une seconde à l'arrivée sur un écran (retour ou première visite) ; ce que l'acteur change lui-même est couvert par la décision 1.

## Les seize écritures

Le mot est **écriture** : une action qui enregistre quelque chose. « Évènement » reste réservé à ce qui envoie une
notification et un email (`GLOSSARY.md`) ; le glossaire ne change pas.

La liste d'une écriture **ne dépend pas du rôle** : elle nomme tous les écrans qui affichent la donnée modifiée. Seuls
ceux que l'acteur a visités sont dans son cache (un chef : `/` et `/progression` ; un admin qui essaie l'app de bout en
bout : tout), et revalider une route qu'il n'a jamais ouverte est sans effet.

Les groupes d'écrans :

| Groupe | Routes |
| --- | --- |
| **chef** | `/`, `/progression` |
| **traitement** | `/referent/dashboard`, `/referent/revision`, `/commission/evaluations`, `/commission/dossier`, `/coordination/validations`, `/coordination/dossier` |
| **suivi** | `/referent/suivi`, `/commission/suivi`, `/coordination/suivi` |
| **compteurs** | la barre latérale (layout) : « Évaluations » et « Validations » |

| # | Écriture | Écrans à jour tout de suite | Écart avec le code d'avant la zone 5 |
| --- | --- | --- | --- |
| 1 | Justification soumise (compétence ou réalisation) | `/`, traitement, suivi, compteurs, `/admin/dashboard` (le nombre « en attente ») | seulement `/` |
| 2 | Justification annulée par le chef | comme 1 | seulement `/` |
| 3 | Message du chef (la justification repasse `SOUMISE`) | comme 1 | rien |
| 4 | Message d'un évaluateur (`DEMANDE_PRECISION`) | comme 1 | rien |
| 5 | Objectif validé, ou validation annulée | comme 1, plus `/progression` (elle ne compte que les justifications validées) | rien |
| 6 | Étape validée (2 ou 3) | chef, traitement, suivi (« À remettre »), compteurs | `revalidatePath("/", "layout")`, donc tout le cache |
| 7 | Jalon franchi | `/`, `/progression` | déjà juste |
| 8 | Écusson remis, retiré d'une remise, remise supprimée | suivi | déjà juste |
| 9 | Progression déclarée depuis la plateforme | `/profil`, `/`, `/progression` | déjà juste |
| 10 | Accueil terminé ou passé | `/`, `/profil`, `/progression` (lu dans le code en zone 5, voir « Précisions ») | `revalidatePath("/", "layout")` ; « passé » ne revalidait rien |
| 11 | Notification lue (une, toutes, ou pour une justification) | `/` seulement | trois routes en trop (`/referent/dashboard`, `/commission/evaluations`, `/coordination/validations`), que seule la sonde justifiait : aucun de ces écrans n'affiche de notification |
| 12 | Rôle d'un utilisateur changé (admin) | `/admin/users`, `/admin/assignations`, `/admin/dashboard` | déjà juste |
| 13 | Assignation créée ou supprimée | `/admin/assignations`, `/admin/dashboard` (« étapes sans destinataire », ADR-0004) | `/admin/dashboard` manque |
| 14 | Étape créée, modifiée ou supprimée (admin) | `/admin/etapes`, `/admin/etapes/[id]`, `/admin/dashboard` (compteur d'étapes), chef, **la barre latérale** (menu des étapes suivies de l'admin, lu dans le code en zone 5) | `/admin/dashboard`, chef et barre latérale manquent |
| 15 | Objectif créé, modifié, supprimé ou réordonné (admin) | `/admin/etapes/[id]`, `/admin/dashboard` (compteur d'objectifs), chef, traitement | `/admin/dashboard`, chef et traitement manquent |
| 16 | Formation créée, modifiée ou supprimée (admin) | `/admin/formations`, `/formation`, `/admin/dashboard` (compteur de formations) | `/admin/dashboard` manque |

Les deux points laissés à vérifier (`/profil` pour la ligne 10, la barre latérale pour la ligne 14) sont tranchés par la
zone 5 en lisant le code : voir « Précisions de la zone 5 ».

## Ce que cet ADR corrige dans la zone

- **« Bug 1 » de la zone, réécrit.** « Une justification soumise n'est revalidée que sur `/` alors qu'elle s'affiche
  sur 5 écrans de suivi » confondait deux choses. Ces cinq écrans sont ceux **d'autres personnes** : les revalider ne
  change rien dans leur navigateur (décisions 2 et 4 pour eux). Pour le chef qui soumet, `/` est son seul écran qui
  change. Les vrais écarts sont les lignes 3 à 5 (`postMessage`, `validerRealisation` et
  `annulerValidationRealisation` ne revalident rien, et `ReferentDashboardClient` compense par un `router.refresh()` à
  la fermeture de la modale) et les lignes 13 à 16 (`/admin/dashboard` n'est jamais revalidé).
- **« 17 montages manuels » devient 16 sites** : `SuiviValidations` et `DossierEtape3` couvrent chacun plusieurs
  routes, et `/signaler-un-bug` n'en a aucun.

## Précisions de la zone 5 (implémentation)

Ces points ne changent aucune décision ; ils fixent ce que la lecture du code a montré en écrivant le module
`lib/revalidation.ts`.

- **Ligne 10 : `/progression` en plus.** `AccueilService.terminer` appelle `declarerSurPlateforme`, la même
  écriture que la ligne 9, et écrit le groupe affiché sur `/profil`. Se limiter à `/` et `/profil` aurait fait
  régresser `/progression` par rapport au `revalidatePath("/", "layout")` d'avant. « Passé » (`passerAccueil`)
  ne revalidait rien ; il suit la même liste.
- **Ligne 14 : la barre latérale en fait partie.** `ouvrirSession()` (lu par le layout) renvoie `etapesSuivies`, et pour
  un admin `etapesSuivies` est **toute** étape : une étape créée, renommée ou supprimée change son menu.
- **Lignes 3 et 4 : un seul identifiant.** `message-envoye`. La règle « de qui vient le message » vit dans
  `DiscussionService.postMessage` (`fromChef`), l'action ne la connaît pas, et les deux listes sont identiques.
  Les seize lignes restent testées une à une (`ADR-0007 ligne 3` et `ligne 4`), sur le même identifiant.
- **La barre latérale est une cible nommée** (`BARRE_LATERALE`), réalisée en une ligne par
  `revalidatePath("/", "layout")` dans `revaliderApres`. Tant que les compteurs vivent dans `(app)/layout.tsx`
  (décision 4, **toujours ouverte**), c'est la seule prise sur eux, et elle vide le cache de l'acteur : elle ne
  resserre rien, mais elle ne régresse pas non plus (`revalidatePath` rafraîchit déjà toutes les pages visitées de
  l'acteur, voir « Ce que fait Next ici »). Elle disparaît de la liste le jour où la décision 4 sort les compteurs du
  layout.
- **Une route à paramètre** (`/admin/etapes/[id]`) est revalidée comme motif de page
  (`revalidatePath(chemin, "page")`), ce que `revalidatePath.md` exige pour un segment dynamique.
- **Décision 5, le mécanisme et son identifiant.** `RafraichirALaNavigation` (ex-`RafraichirSiDejaAffiche`, sans props, monté
  une fois dans `AppClientLayout`) appelle `router.refresh()` à **chaque changement d'adresse** (chemin ou paramètres),
  sauf à la première charge de la page, que le serveur vient de rendre (`lib/rafraichissement.ts`, `doitRafraichir`).
  Il ne garde plus aucun ensemble d'adresses : la borne du cas 22 tient par construction. « Son identifiant ne doit plus
  être régénéré à chaque rendu serveur » est donc tenu sans identifiant du tout. Pourquoi pas un identifiant tamponné par
  le serveur : un layout et son template ne sont pas rendus de nouveau quand on navigue dans un segment plus bas
  (`template.md`, `staleTimes.md`), donc il resterait le même toute la session. Pourquoi pas seulement le retour sur une
  adresse déjà visitée (première forme de la zone 5) : le rendu serveur démarre au premier segment qui ne correspond pas
  à l'état du routeur, et un layout partagé n'est re-rendu que sur un `refetch` explicite
  (`renderComponentsOnThisLevel`, `walk-tree-with-flight-router-state.js`) ; une première visite montrait donc un compteur
  périmé (constat de la décision 4). L'identité d'un écran est son **adresse complète** : le menu « Étapes suivies » du
  référent, les liens de dossier et les onglets du suivi ne changent que les paramètres (`?etapeId=`, `?chefId=`,
  `?onglet=`). **Coût accepté par le mainteneur** : une requête de plus par navigation, et un rafraîchissement redondant
  quand la page vient d'être rendue (le nettoyage de l'adresse après un lien profond en déclenche un ; il ne remet rien à
  zéro, car l'étape, la fenêtre du lien et le sous-onglet sont des états initiaux de `DashboardClient`).
- **Décision 4, état.** Constat du 01/12/2026 : première visite d'« Évaluations », liste 11 et compteur 10. Correction
  faite en zone 5 (rafraîchissement à chaque navigation). **Revérifié à l'écran le 01/12/2026** (cas 25) : à la première
  visite d'« Évaluations », le compteur égale la liste. Décision **close**.
- **Ligne 14 et `/referent/suivi` (décidé le 02/12/2026, zone 7).** `/referent/suivi` lit `user.etapesSuivies`, donc
  toute étape pour un admin, mais la ligne 14 ne le nomme pas (« ni plus ni moins »). **Elle reste telle quelle** :
  `RafraichirALaNavigation` rafraîchit à chaque changement d'adresse, et la page ne garde aucune donnée en cache côté
  serveur (elle relit Prisma à chaque rendu), donc la navigation suffit. Ni `/referent/suivi` ni ses voisines
  (`/commission/suivi`, `/coordination/suivi`) ne sont ajoutées.
- **Les `router.refresh()` qui suivent une action restent (décidé le 02/12/2026, zone 7).** `JustificationModal` (deux),
  `Historique`, `ARemettre` et `AccueilModal` appellent `router.refresh()` après une action qui revalide déjà la liste de
  son écriture. Le guide (§4) n'en veut que si l'action ne peut pas revalider elle-même ; **ils sont conservés quand
  même** : le gain d'un retrait est une requête de moins par action, le risque est une régression silencieuse (aucun test
  de composant ne la verrait) et il faudrait cinq passes manuelles. Redondance connue et acceptée ; le seul
  `router.refresh()` du socle reste celui de `RafraichirALaNavigation`.

## Cas à tester

Un test par ligne ; son titre commence par « ADR-0007 ligne N : ». Les lignes 1 à 16 sont celles du tableau des
écritures : `revaliderApres(ecriture)` renvoie **exactement** la liste de la ligne.

| # | Cas | Attendu |
| --- | --- | --- |
| 1 à 16 | Chaque écriture du tableau | la liste de routes de la ligne, ni plus ni moins |
| 17 | Notification lue | `/` seulement, aucune route d'espace encadrant |
| 18 | Justification soumise, puis objectif validé | `/progression` absent de la ligne 1, présent de la ligne 5 |
| 19 | Message, validation et annulation de validation, dans `discussion.actions.ts` | chacune revalide la liste de son écriture (lignes 3 à 5) |
| 20 | Toute action qui écrit | aucun `revalidatePath("/", "layout")` ni route écrite en dur : elle passe par le module (verrouillé par ESLint ou par un test, au choix de la zone) |
| 21 | Chaque page de `src/app/(app)` | couverte par le rafraîchissement du socle sans le monter elle-même ; un test échoue sinon |
| 22 | Mille navigations successives | le mécanisme ne garde aucune liste d'adresses et rafraîchit chaque navigation, sauf la première charge (`doitRafraichir`) |

À vérifier **à la main** (l'environnement de test n'a ni jsdom ni effets, `GUIDE-CODE-PROPRE.md` §5) :

| # | Cas | Attendu |
| --- | --- | --- |
| 23 | Modale de B2 ouverte chez le chef, le référent écrit puis valide | le message, puis « fil clôturé », apparaissent en quelques secondes ; fermer la modale arrête les requêtes |
| 24 | Un référent sur `/referent/dashboard`, un chef soumet une justification | rien ne bouge seul ; à la navigation suivante, la justification est là |
| 25 | Un membre de la Commission change d'écran après une soumission d'Étape 3 | le compteur « Évaluations » et la liste affichent le même nombre, **y compris à la première visite de la page** (constaté en défaut le 01/12/2026 : 10 contre 11 ; corrigé et revérifié le 01/12/2026) |
