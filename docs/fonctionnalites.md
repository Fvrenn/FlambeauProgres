# Fonctionnalités — liste de tests manuels

Inventaire de tout ce qu'un utilisateur peut faire dans l'app, page par page et rôle par rôle.
Établi en phase 0 du refacto qualité (`docs/prompts-refacto.md`), à partir du code au commit
`538b01f`.

**À quoi ça sert** : cocher cette liste avant chaque mise en ligne, avec **un compte de chaque
rôle**. Une case cochée = « je l'ai fait dans l'app et le résultat est celui attendu ».

Les rôles sont ceux de `src/lib/roles.ts` : `CHEF`, `REFERENT`, `ADMIN`,
`COMMISSION_FORMATION`, `COORDINATEUR_NATIONAL`. Attention : `ROLES_ENCADRANT` contient `REFERENT`
**et** les trois autres rôles d'encadrement, et `ROLES_ADMIN` contient `ADMIN`,
`COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL`. Un `ADMIN` voit donc tout.

---

## 0. Connexion et accès (tous les rôles)

Il n'y a pas de compte propre à l'app : la session vient du WordPress de la plateforme.

- [ ] Sans cookie WordPress, n'importe quelle URL de l'app renvoie vers la connexion WordPress
      (`src/proxy.ts`).
- [ ] Après connexion sur WordPress, le retour se fait sur la page demandée au départ
      (`lib/wp-redirect.ts`).
- [ ] Un utilisateur connecté à WordPress mais qui n'est pas membre arrive sur `/non-membre`.
- [ ] Un utilisateur qui demande une page interdite à son rôle est renvoyé vers `/` (il ne voit
      jamais le contenu).
- [ ] « Se déconnecter » (`/deconnexion`) termine la session et renvoie vers WordPress.
- [ ] Une URL inexistante affiche la page « Page introuvable » (`not-found.tsx`).
- [ ] Le menu latéral n'affiche que les entrées autorisées pour le rôle connecté
      (`config/navigation.ts`).
- [ ] Sur mobile, le menu s'ouvre et se ferme (`MobileNavbar`, `SidebarDrawer`).
- [ ] « Changer de vue » (`ContextSwitcher`) ne propose que les espaces auxquels le rôle a droit, et
      jamais l'espace où l'on se trouve déjà (exception connue : « Mon Progrès (Chef) » n'est masqué que sur `/`, il
      reste proposé sur `/progression`, `/formation` et `/profil`, voir la zone 7c, §6).
- [ ] Le lien « Remonter un bug » est présent dans le menu.
- [ ] La version de l'app affichée correspond à celle du `package.json`.
- [ ] **Compte reconnu à la connexion** (zone 6, ADR-0008) : changer son prénom, son nom ou son groupe sur la
      plateforme, puis recharger l'app : le nouveau nom s'affiche partout (barre latérale, anciens messages d'un
      dossier, « Traité par … »). Le rôle, lui, ne change jamais (ADR-0003).
- [ ] **Email déjà porté par un autre compte** (zone 6, ADR-0008 décision 5) : quand la plateforme annonce pour une
      personne une adresse que la ligne d'un autre compte de l'app porte déjà, la personne se connecte
      **normalement** (aucune page d'erreur), son nom, son avatar et son groupe sont à jour, et son email enregistré
      reste l'ancien. L'alerte du §5.1 la nomme.

---

## 1. CHEF — « Mon Progrès »

### 1.1 Première connexion (`AccueilPremiereConnexion`, `AccueilModal`)

Ne s'affiche que si `accueilTermineAt` est vide.

- [ ] À la première connexion, la modale d'accueil s'ouvre en deux pas : « Étapes déjà obtenues »
      puis « Ton groupe ».
- [ ] Cocher des étapes déjà obtenues avant l'arrivée sur l'app les enregistre comme validées.
- [ ] Renseigner son groupe l'enregistre sur le profil.
- [ ] « Plus tard » (`passerAccueil`) ferme la modale ; elle réapparaît à la connexion suivante.
- [ ] Une fois terminée (`terminerAccueil`), la modale ne revient plus.
- [ ] Les étapes déjà validées dans l'app ne sont pas décochables depuis cette modale.

### 1.2 Tableau de bord (`/`)

- [ ] La chemise 3D s'affiche avec les écussons et barettes obtenus (`contentChemise`).
- [ ] La chemise correspond à la branche du chef (branche issue du profil WordPress), ou à la vue
      sans branche s'il n'en a pas.
- [ ] Cliquer un écusson de la chemise sélectionne l'étape et ouvre ses objectifs.
- [ ] Arriver avec `/?etape=<id>` ouvre directement l'étape correspondante.
- [ ] **Arriver avec `/?justification=<id>`** (zone 4) ouvre l'étape de cette justification et sa fenêtre
      (le fil si elle est envoyée), marque comme lues les notifications qui la concernent, et l'adresse de
      la page est nettoyée (plus de `?justification=` dans la barre).
- [ ] **Changer d'étape ramène à l'onglet « Objectif »** (zone 4). Un rafraîchissement des données
      (retour sur un écran déjà vu, ADR-0007) ne change plus l'onglet affiché : on reste sur « Notification »
      si on y lisait.
- [ ] Cliquer une notification de réalisation ouvre l'étape sur le sous-onglet « Réalisations » (zone 4).
- [ ] **Mobile** (zone 4) : sélectionner une étape, faire défiler jusqu'à déployer le panneau des objectifs, toucher
      l'écusson (désélection) puis le retoucher : le panneau repart **replié**. Même chose en passant par une autre
      étape avant de revenir sur la première.
- [ ] **« Précédent » après avoir ouvert une justification, tableau de bord du chef** (zone 4) : fermer la fenêtre,
      taper `/progression`, revenir par « Précédent » : l'adresse est `/` (nettoyée) et la fenêtre ne se rouvre pas.
      Idem avec `/?etape=<id>` (l'étape ne se resélectionne pas seule), y compris un second clic sur la même carte de
      `/progression` dans les 5 minutes. **Anomalie connue non reproduite** : observée une fois en mode téléphone (la
      fenêtre se rouvre, sans effet sur les données) ; à vérifier sur un **vrai téléphone, sur la version en ligne**,
      à la passe finale de la phase 3 (`docs/refacto-qualite.md`, §4).
- [ ] **« Précédent » après un lien profond, espaces Référent, Commission et Coordination** (comportement attendu, vu
      sur le Référent le 01/12/2026) : l'adresse garde `?etapeId=…&justification=…`, la page se recharge et la fenêtre de la
      justification se rouvre ; la seule conséquence est une requête « marquer lu », sans changement des données.
- [ ] L'onglet « Objectif » liste les compétences et réalisations de l'étape sélectionnée, avec leur
      statut.
- [ ] Une étape verrouillée (jalon précédent non validé) n'est pas ouvrable.
- [ ] L'onglet « Notification » affiche les notifications, avec le compteur de non-lues.
- [ ] Ouvrir une notification marque celle-ci comme lue et le compteur baisse.
- [ ] « Tout marquer comme lu » vide le compteur.
- [ ] Une notification qui porte sur une justification amène sur la justification concernée.
- [ ] **Un clic sur une notification mène toujours quelque part** (zone 3 bis, ADR-0006), y compris pour un
      référent, un membre de la Commission ou le Coordinateur National qui ouvre `/` : une justification
      soumise ou un message du chef ouvre le fil dans l'espace de l'évaluateur (la même page que le lien de
      l'email), un dossier prêt à valider ouvre le dossier du chef dans la Coordination, une étape validée
      ouvre la fiche de cette étape sur le tableau de bord du chef.
- [ ] **« Traité par X » / « Validé par X »** (zone 3 bis, ADR-0006) : sous une notification de justification
      soumise ou de message du chef, le nom du premier évaluateur qui a répondu ou validé depuis ; rien tant
      que personne n'a agi ; sous un dossier prêt à valider dont l'étape est validée, « Validé par » et le nom
      du valideur. Une soumission retirée n'affiche rien (sa notification est supprimée).
- [ ] **Une notification enregistrée avant la migration** (étape validée, dossier prêt à valider) n'a pas de
      lien vers son dossier : son clic reste sur le tableau de bord du chef, ou mène aux « Validations » de la
      Coordination.
- [ ] L'animation de célébration se joue quand une barette est obtenue (`CelebrationBarette`).

### 1.3 Soumettre une compétence ou une réalisation (`JustificationModal`)

- [ ] Ouvrir un objectif de type **compétence** permet de saisir un texte et de l'envoyer
      (`submitCompetence`).
- [ ] Pour une étape sous le niveau 3, la compétence est **auto-validée** immédiatement.
- [ ] Pour l'étape 3 et au-delà, la compétence part en « soumise » et attend la commission.
- [ ] Pour une **réalisation**, activer la preuve obligatoire dans l’administration. Le formulaire et le serveur refusent alors le texte seul.
- [ ] Désactiver la preuve obligatoire. Un texte suffit et, si le texte est facultatif, un fichier seul suffit aussi. Une réalisation vide reste refusée.
- [ ] Couper le réseau pendant une première soumission. Au retour de l’erreur, la compétence retrouve son état initial.
- [ ] Faire valider simultanément la même justification par deux évaluateurs. Un seul message système apparaît et une seule notification part.
- [ ] Après un envoi enregistré, une erreur de relecture du fil conserve le message et vide la zone de saisie.
- [ ] Un objectif dont le texte est requis refuse un envoi avec un texte vide.
- [ ] Un fichier trop gros ou d'un type non autorisé est refusé avec un message lisible
      (`lib/fichiers.ts`).
- [ ] Après envoi, le statut de l'objectif se met à jour sans rechargement de page.
- [ ] **Ouvrir un objectif puis un autre** (zone 4) : le texte et le fichier du premier ne restent pas ;
      rouvrir un objectif déjà envoyé réaffiche son texte.
- [ ] Le statut affiché juste après l'envoi (« validée » ou « soumise ») est celui que le serveur enregistre
      une fois la page rechargée : compétence sous le niveau 3 validée d'office, compétence du niveau 3 et
      réalisation soumises (zone 4, règle unique `justificationALaSoumission`).
- [ ] Annuler une justification déjà envoyée la retire (`annulerJustification`).
- [ ] Une justification déjà validée ne peut plus être annulée.

### 1.4 Discussion sur une justification (`DiscussionThread`)

- [ ] Le chef voit le fil de discussion de sa justification.
- [ ] Il peut écrire un message (`postMessage`).
- [ ] Il peut joindre un fichier à un message, et le relire ensuite (`FileAttachment`).
- [ ] Les messages sont regroupés par jour avec un séparateur de date.
- [ ] Un fichier joint n'est téléchargeable que par les personnes autorisées
      (`/api/files/[id]` : un autre chef reçoit une erreur).
- [ ] Répondre à une demande de précision remet la justification en « soumise ».

### 1.5 Valider un jalon (`CarteJalon`, `validerJalon`)

- [ ] Un jalon (étape de type jalon) se valide depuis le tableau de bord.
- [ ] Un jalon déjà validé n'est plus validable (zone 4 : l'appel direct répond « Tu as déjà validé cette
      étape », il ne réécrit plus la date).
- [ ] Sur un écran resté ouvert, un jalon ou une soumission refusés disent **pourquoi** (zone 4, textes de
      `MESSAGES_REFUS_ACCES`) : « Tu dois d'abord valider l'étape précédente », « … une spécialité », « … la
      spécialité de ce profil », « … lire le livret « Servir » ».
- [ ] Une fois le jalon validé, les étapes qu'il débloquait deviennent accessibles
      (`lib/parcours.ts`).

### 1.6 Progression (`/progression`)

- [ ] La page liste les étapes 2 et 3 débloquées, avec leur avancement (x/y objectifs).
- [ ] S'il reste un jalon bloquant, la page l'indique à la place de la liste et renvoie vers le
      tableau de bord.
- [ ] Cliquer une carte d'étape ouvre cette étape sur le tableau de bord.
- [ ] Une étape validée est visuellement distinguée, et l'origine de la validation (app ou
      plateforme) est visible.

### 1.7 Formation (`/formation`)

- [ ] La page liste les cartes de formation publiées par l'admin.
- [ ] Chaque lien de formation s'ouvre correctement.
- [ ] Sans aucune carte, un état vide s'affiche (pas une page blanche).

### 1.8 Profil (`/profil`)

- [ ] Le profil affiche nom, email, groupe, rôle et avatar, issus de WordPress.
- [ ] Le bloc « Progression sur la plateforme » liste les étapes cochées sur le profil WordPress.
- [ ] Quand l'écriture est active, cocher une étape l'enregistre dans l'app **et** sur le profil de
      la plateforme (`declarerProgressionPlateforme`).
- [ ] Une étape déjà validée dans l'app n'est pas décochable.
- [ ] Une étape venue de la plateforme compte comme validée, mais ne déclenche pas de remise
      d'écusson.
- [ ] En cas d'échec de la synchronisation, le message d'erreur s'affiche à côté du bouton (pas
      dans la console).

### 1.9 Remonter un bug (`/signaler-un-bug`)

- [ ] La page explique ce qu'il faut décrire.
- [ ] L'adresse de signalement s'affiche dans l'en-tête ; « Écrire le mail » ouvre **le logiciel de mail** avec
      l'objet « [Bug Flambeaux Progrès] » et un corps qui porte le compte, le navigateur et la date du clic ;
      « Copier l'adresse mail » copie l'adresse, le bouton dit « Adresse copiée » deux secondes.

---

## 2. REFERENT

Un référent est un chef **plus** un espace de validation, pour les seules étapes qui lui sont
assignées. Il garde tout le §1.

### 2.1 Justifications à valider (`/referent/dashboard`)

- [ ] Sans `etapeId`, la page invite à choisir une étape dans le menu.
- [ ] Le menu latéral liste les étapes suivies par le référent.
- [ ] Demander une étape **non assignée** via `?etapeId=<id>` affiche « Vous ne suivez pas cette
      étape » (et aucune donnée) pour un `REFERENT`. La Commission et la Coordination, elles, l'ouvrent en
      lecture seule (§2.5).
- [ ] L'onglet des justifications à évaluer liste les réalisations et compétences soumises.
- [ ] L'onglet « En attente du chef » liste celles qui attendent une précision.
- [ ] L'onglet des chefs à réviser liste les chefs dont le dossier est complet.
- [ ] Les compteurs des onglets correspondent au nombre réel de lignes.
- [ ] Arriver avec `?justification=<id>` ouvre directement cette justification.
- [ ] Ouvrir une justification marque comme lues les notifications qui la concernent.

### 2.2 Évaluer une justification

- [ ] Le référent peut valider une réalisation depuis le fil de discussion
      (`validerRealisation`).
- [ ] Il peut demander une précision en écrivant un message : la justification passe en « demande
      de précision ».
- [ ] Il peut annuler une validation de réalisation (`annulerValidationRealisation`).
- [ ] Un référent **non assigné** à l'étape ne peut pas évaluer (l'action est refusée côté serveur,
      message affiché).
- [ ] Un référent ne peut pas évaluer les objectifs de l'étape 3 (réservés à la commission
      Formation).

### 2.3 Révision et validation d'étape (`/referent/revision`)

- [ ] Depuis un chef à réviser, la page de révision s'ouvre avec `?chefId=&etapeId=`.
- [ ] Sans `chefId` ou `etapeId`, ou pour une étape non suivie, on est renvoyé au dashboard.
- [ ] La page liste tous les objectifs du chef pour l'étape, avec leur statut.
- [ ] Le bouton de validation finale n'est actif que si le dossier est complet
      (`ValidationFinaleButton`).
- [ ] Valider l'étape (`validerEtape2`) marque l'étape comme obtenue, et le chef reçoit une notification
      **et un email**, dont le texte dit « Votre étape "X" a été validée. Votre écusson vous sera remis
      lors de la prochaine remise au weekend partAGe » : il ne nomme pas le valideur et ne dit jamais
      « coudre son écusson » (ADR-0006), même quand c'est un admin qui valide.
- [ ] Un référent ne peut **pas** valider sa propre étape (message « Vous ne pouvez pas valider
      votre propre étape : un autre encadrant doit le faire à votre place. », ADR-0001 ligne 44), alors qu'un
      `ADMIN` le peut (il essaie l'app de bout en bout).
- [ ] Un dossier incomplet refuse la validation avec le message correspondant.
- [ ] **Une étape déjà validée ne se revalide pas** (zone 4, ADR-0001 ligne 36) : avec deux onglets sur la
      même page de validation, le second « Valider » répond « Cette étape est déjà validée pour ce chef » ;
      le chef ne reçoit pas un second « Félicitations » et le nom du valideur ne change pas. Un **double clic** sur
      « Valider » donne un seul « Félicitations » (écriture conditionnelle, zone 4).
- [ ] Une étape de niveau 3 n'est pas validable par un référent simple.

### 2.4 Suivi (`/referent/suivi`)

- [ ] Les onglets « En attente », « Écussons à remettre » et « Historique » s'affichent.
- [ ] Le périmètre est limité aux étapes assignées au référent.
- [ ] Un référent simple **ne peut pas** marquer un écusson comme remis (droit réservé à
      `ROLES_GESTION_REMISES`).
- [ ] **Dans « En attente », changer un filtre** (statut, groupe, recherche, clic sur une étape) **revient à la
      page 1** de la liste (zone 4) ; les compteurs des onglets sont égaux au nombre de lignes de chaque sorte.

### 2.5 Lecture seule d'une Étape 2 par la Commission et la Coordination (ADR-0001, lignes 38 à 45)

À tester avec un compte `COMMISSION_FORMATION` et un compte `COORDINATEUR_NATIONAL` **sans assignation** à
l'étape testée, sur une Étape 2 qui a une justification soumise (avec un fichier joint si possible), puis avec
un `REFERENT` non assigné et un référent assigné pour la comparaison.

- [ ] Dans `/commission/suivi` puis `/coordination/suivi`, onglet « En attente » : les trois sortes de lignes
      d'une Étape 2 (justification à évaluer, en attente du chef, dossier complet) ont un bouton d'ouverture.
      Il mène à l'espace Référent (`/referent/dashboard?etapeId=…&justification=…`, `/referent/revision?…`),
      sans redirection ni « Vous ne suivez pas cette étape ». Les lignes d'une Étape 3 s'ouvrent toujours dans
      l'espace de l'encadrement.
- [ ] Le fil de la justification s'affiche avec ses messages, **sans champ de message** ni bouton « Valider » :
      à la place, « Vous n'êtes pas référent de cette étape : seul son référent l'évalue et la valide. »
- [ ] Le **fichier joint** du fil s'ouvre (ligne 40).
- [ ] La page du dossier (`/referent/revision`) s'ouvre avec tous les objectifs ; le bouton de validation
      finale est absent, remplacé par le même texte.
- [ ] La Commission et la Coordination ne gagnent **aucune** « Étape suivie » dans le menu (ligne 23) et ne
      reçoivent ni cloche ni email pour cette étape (ligne 42).
- [ ] Un `REFERENT` **non assigné** qui ouvre la même adresse n'obtient rien : « Vous ne suivez pas cette
      étape », ou retour au dashboard pour le dossier.
- [ ] La Commission **assignée** à cette Étape 2 garde le champ de message et le bouton « Valider ».
- [ ] **Son propre travail** (un référent, ou la Commission assignée, ouvre le fil de sa propre réalisation) :
      le bouton « Valider » est remplacé par « Vous ne pouvez pas valider votre propre travail : un autre
      encadrant doit le faire à votre place. », le champ de message reste disponible ; un `ADMIN` voit le
      bouton (ligne 43). Le propriétaire d'un fil qui n'a pas le droit de l'évaluer (le Coordinateur National, sa
      propre réalisation d'Étape 3) garde le champ de message : le serveur l'accepte.
- [ ] Dans le fil d'une réalisation d'**Étape 3** ouvert par le Coordinateur (`/coordination/validations`),
      pas de champ de message ; le texte est celui du refus du serveur (« Seuls la commission Formation et un
      administrateur évaluent… ») et non plus « Lecture seule : l'évaluation revient à la commission
      Formation ». Ouvert par un **`ADMIN`**, le même fil a le champ de message et le bouton « Valider » (ADR-0001
      ligne 14), comme dans l'espace Commission.

---

## 3. COMMISSION_FORMATION — espace « Commission Formation »

Accès : `COMMISSION_FORMATION` et `ADMIN` (`ROLES_ESPACE_COMMISSION`).

- [ ] `/commission` redirige vers `/commission/evaluations`.
- [ ] Un `REFERENT` ou un `CHEF` qui demande `/commission/...` est renvoyé vers `/`.

### 3.1 Évaluations (`/commission/evaluations`)

- [ ] La page liste les réalisations de l'Étape 3 à évaluer (Experts, Formateur, Leader), **tous
      chefs confondus**.
- [ ] Ouvrir une justification affiche son fil de discussion.
- [ ] La commission peut valider une réalisation de l'Étape 3.
- [ ] Elle peut demander une précision au chef.
- [ ] Le compteur d'évaluations du menu correspond au nombre réel.

### 3.2 Dossier d'un chef (`/commission/dossier`)

- [ ] Le dossier Étape 3 d'un chef s'ouvre et affiche tous ses objectifs avec leur statut.
- [ ] La commission **ne peut pas** valider l'étape elle-même (c'est la coordination), alors qu'un
      `ADMIN` le peut (ADR-0001).
- [ ] Un membre de la commission qui demande le dossier d'une étape 2 (`?etapeId=` d'une
      spécialité) est renvoyé vers `/commission/evaluations`, sans rien voir.

### 3.3 Suivi (`/commission/suivi`)

- [ ] Les onglets « En attente », « Écussons à remettre » et « Historique » couvrent **toutes** les
      étapes.
- [ ] La section d'analyse des validations s'affiche (graphiques, classement des groupes, journal).
- [ ] Les filtres de l'analyse modifient bien les graphiques.
- [ ] Sans données, les graphiques affichent un état vide explicite (pas un cadre vide).
- [ ] **Les lignes d'une Étape 2** (justification à évaluer, en attente du chef, dossier complet) sont visibles
      dans « En attente » et s'ouvrent en lecture seule dans l'espace Référent (ADR-0004, précision du
      01/12/2026, et §2.5) ; celles d'une Étape 3 s'ouvrent dans l'espace de la Commission.

---

## 4. COORDINATEUR_NATIONAL — espace « Coordination nationale »

Accès : `COORDINATEUR_NATIONAL` et `ADMIN` (`ROLES_ESPACE_COORDINATION`).

- [ ] `/coordination` redirige vers `/coordination/validations`.
- [ ] Un `COMMISSION_FORMATION` qui demande `/coordination/...` est renvoyé vers `/` (et
      réciproquement).

### 4.1 Validations (`/coordination/validations`)

- [ ] La page liste les dossiers d'Étape 3 **entièrement évalués par la commission**, à valider.
- [ ] Un dossier non entièrement évalué n'apparaît pas.
- [ ] **« Dossier prêt à valider » n'est pas envoyé pour une étape déjà validée** (zone 4, ADR-0001 ligne
      37) : un chef qui a déclaré un profil sur la plateforme (étape validée d'origine « plateforme ») et dont la
      Commission évalue la dernière pièce ne déclenche ni notification ni email au Coordinateur.
- [ ] Un chef dont l'étape est validée ne réapparaît pas dans cette liste, même si un objectif a été ajouté
      ensuite.
- [ ] Le coordinateur valide l'étape 3 d'un chef ; le chef reçoit sa notification **et un email** (même
      texte que pour l'Étape 2, ADR-0006) et voit son étape validée ; le lien de l'email et le clic sur la
      notification ouvrent la fiche de cette étape.
- [ ] Sur `/`, la notification « Dossier prêt à valider » du coordinateur ouvre le dossier du chef ; une fois
      l'étape validée, elle affiche « Validé par » et le nom du valideur (zone 3 bis).
- [ ] Le coordinateur ne peut pas valider sa propre étape.
- [ ] Le compteur de validations du menu correspond au nombre réel.

### 4.2 Dossier d'un chef (`/coordination/dossier`)

- [ ] Le dossier Étape 3 d'un chef s'ouvre avec tous ses objectifs et leur statut.

### 4.3 Suivi et remises d'écussons (`/coordination/suivi`)

- [ ] Les trois onglets s'affichent sur l'ensemble des étapes.
- [ ] Onglet « Écussons à remettre » : marquer des écussons comme remis fonctionne
      (`marquerEcussonsRemis`, `MarquerRemisModal`).
- [ ] Retirer un écusson d'une remise fonctionne (`retirerEcussonDeRemise`).
- [ ] Supprimer une remise fonctionne et demande confirmation via `ConfirmPopover` (jamais une
      boîte de dialogue du navigateur) (`supprimerRemise`).
- [ ] L'historique des remises reflète les opérations précédentes.
- [ ] La section d'analyse des validations s'affiche.

---

## 5. ADMIN

Un `ADMIN` a accès à tout ce qui précède, plus `/admin/*`.

- [ ] `/admin` redirige vers `/admin/dashboard`.
- [ ] Un `REFERENT` ou un `CHEF` qui demande `/admin/...` est renvoyé vers `/`.
- [ ] Sans aucune assignation, l'admin voit **toutes les étapes 2** dans la liste « Étapes suivies »
      (clic sur son nom) et dans le périmètre de `/referent/suivi`, ouvre le tableau de bord d'une
      étape 2, évalue une justification et valide l'étape d'un chef (ADR-0001). Aucune étape 3 ni
      aucun jalon dans cette liste.
- [ ] Cet admin sans assignation ne reçoit **aucune notification** quand un chef soumet une
      justification (ADR-0001, ligne 18).
- [ ] Un admin peut changer le rôle de n'importe qui d'autre, y compris vers `ADMIN` ; il ne peut
      **pas** changer son propre rôle, et un changement qui laisserait zéro `ADMIN` est refusé avec un
      message (ADR-0005).
- [ ] L'admin évalue une réalisation de l'étape 3 dans `/commission/evaluations` (la fenêtre n'est
      plus en lecture seule) et valide une étape 3 dans `/coordination/dossier`.
- [ ] Les compteurs « Évaluations » et « Validations » de la barre latérale de l'admin affichent le
      nombre réel.
- [ ] L'admin peut valider sa propre réalisation, annuler cette validation et valider sa propre
      étape ; un référent, la commission ou le coordinateur ne peut faire aucune de ces trois actions
      sur son propre dossier.

### 5.1 Tableau de bord admin (`/admin/dashboard`)

- [ ] Les chiffres clés s'affichent (utilisateurs, étapes, justifications en attente…).
- [ ] Le bloc « Accès rapide » renvoie vers les bonnes pages (admin et commission).
- [ ] Connecté en coordinateur : le tableau de bord s'affiche en lecture seule, sans bloc « Accès
      rapide », et la barre latérale de l'espace admin ne contient que « Tableau de bord » (ADR-0005).
- [ ] **Alerte « Personne ne sera prévenu »** (zone 3, ADR-0004) : quand une Étape 2 n'a aucun référent
      assigné (retirer le dernier référent d'une étape dans `/admin/assignations`), un encadré orange
      apparaît en haut du tableau de bord, avec le nom de l'étape, « aucun référent assigné » et un lien
      « Gérer les assignations ». Pour une Étape 3 : retirer le rôle à tous les membres de la Commission
      donne « aucun membre de la commission Formation ». Quand toutes les étapes ont un destinataire,
      **aucun encadré** n'est affiché. Le coordinateur voit l'encadré **sans** le lien.
- [ ] Une Étape 3 sans membre de la Commission apparaît dans l'alerte, même si une ancienne ligne d'assignation
      (un `REFERENT`, le Coordinateur National) subsiste en base : cette ligne n'est pas lue et personne n'est
      prévenu d'un dépôt (ADR-0006 ligne 26).
- [ ] Sur une Étape 3, un dépôt à évaluer prévient la Commission ; le dossier prêt à valider prévient le
      Coordinateur National, et lui seul.
- [ ] Le tableau de bord n'affiche plus la tuile « Étapes sans référent » : l'alerte la remplace. Les cinq
      tuiles restantes s'alignent sans trou gênant (grille 3 + 2 sur grand écran, 2 + 2 + 1 sur téléphone).
- [ ] Le chef soumet une justification sur cette étape sans référent : succès pour lui, aucune
      notification ni email, et la justification est visible dans « En attente » du suivi de la
      Commission et de la Coordination (ADR-0004, cas 1 à 3).

- [ ] **Alerte « L'email de N personnes n'a pas pu être mis à jour »** (zone 6, ADR-0008 décision 5) : quand une
      ligne porte `emailPlateformeEnConflit` et qu'une autre ligne porte l'adresse annoncée, un encadré orange
      liste « **Nom** : l'app garde …, la plateforme dit …, déjà portée par **Autre nom** », nomme
      `docs/conflit-email-compte.md` et offre « Gérer les utilisateurs ». **Le coordinateur voit les noms, jamais les
      adresses, et pas le lien.** Sans conflit, aucun encadré. Une fois l'adresse libérée, l'encadré disparaît.
- [ ] **Alerte « Une personne porte l'adresse d'un encadrant déjà lié à un autre compte »** (zone 6, ADR-0008
      décision 4) : quand un compte de la plateforme arrive avec l'adresse d'un référent, d'un membre de la Commission,
      du Coordinateur ou d'un administrateur que l'app a déjà lié à un autre compte, la personne se connecte avec un
      compte `CHEF` **sans aucun droit** (jamais celui de l'encadrant), l'encadrant ne perd rien, et l'encadré liste la
      personne, l'adresse annoncée, l'encadrant et son rôle, avec la procédure « Rattacher à la main ». **Le coordinateur
      voit les noms, jamais l'adresse, et pas le lien.** Le rattachement d'un chef recréé (même adresse, nouveau compte)
      se fait toujours tout seul, sans alerte.
- [ ] **Adresse provisoire** (zone 6, ADR-0008 lignes 28 et 29) : la personne arrivée avec l'adresse d'un encadrant déjà
      lié (cas ci-dessus) apparaît dans `/admin/users`, dans son profil et dans les assignations avec « Adresse en attente de
      vérification » à la place de l'adresse inventée ; **aucun email ne part pour elle** (ses notifications restent visibles
      dans l'app) ; une vraie adresse s'affiche toujours telle quelle.

### 5.2 Utilisateurs (`/admin/users`)

- [ ] Connecté en commission : nommer un chef référent et retirer le rôle de référent fonctionnent ;
      les autres rôles ne sont pas proposés (et seraient refusés par le serveur avec un message
      si la requête était forgée) (ADR-0005).
- [ ] Connecté en coordinateur : `/admin/users` renvoie vers `/` (ADR-0005).
- [ ] Connecté en commission : le menu « Nouveau rôle » ne propose que `Chef` pour un référent et
      `Référent` pour un chef ; un administrateur, un coordinateur, un autre membre de la commission
      et soi-même n'ont pas de bouton « modifier » (ADR-0005).
- [ ] Retirer le rôle de référent à quelqu'un lui retire aussi ses assignations : il n'apparaît plus
      dans `/admin/assignations` (ADR-0005, ligne 22).
- [ ] Le tableau liste les utilisateurs avec nom, email, groupe et rôle.
- [ ] Le filtre par groupe restreint la liste, et « Tous les groupes » la rétablit.
- [ ] Ouvrir une ligne ouvre la fiche de l'utilisateur, sauf si rien ne peut y être changé (soi-même,
      ou, pour la commission, un administrateur, un coordinateur ou un autre membre) : la ligne n'a
      alors pas de bouton « modifier ».
- [ ] Connecté en admin : on ne peut pas modifier son propre rôle, et le dernier administrateur ne
      peut pas être rétrogradé (ADR-0005).
- [ ] Changer le rôle d'un utilisateur l'enregistre (`updateUserRole`) et le tableau se met à jour.
- [ ] L'utilisateur concerné voit effectivement son nouvel espace à sa connexion suivante.
- [ ] Une erreur d'enregistrement s'affiche dans la modale (`FormModal`, prop `erreur`).

### 5.3 Étapes (`/admin/etapes`)

- [ ] Le tableau liste les étapes avec leur niveau, leur type et leur ordre.
- [ ] Créer une étape fonctionne (`createEtape`).
- [ ] Modifier une étape fonctionne (`updateEtape`).
- [ ] Les contraintes du formulaire (champs obligatoires, niveau, type) sont signalées côté client
      **et** refusées côté serveur.
- [ ] Ouvrir une étape mène à sa fiche `/admin/etapes/[id]`.

### 5.4 Fiche d'une étape (`/admin/etapes/[id]`)

- [ ] L'écusson de l'étape s'affiche ; déposer une image le remplace (`updateEtapeEcusson`).
- [ ] L'icône téléversée s'affiche ensuite partout où l'écusson apparaît
      (`/api/etapes/icones/[fichier]`).
- [ ] Un fichier d'un type non autorisé est refusé avec un message.
- [ ] Changer la couleur de l'étape et la couleur des onglets fonctionne.
- [ ] La liste des objectifs de l'étape s'affiche.
- [ ] Créer un objectif fonctionne, avec son type (compétence / réalisation) (`createObjectif`).
- [ ] Modifier un objectif fonctionne (`updateObjectif`).
- [ ] Supprimer un objectif **sans justification** demande confirmation puis fonctionne
      (`deleteObjectif`) ; sur un objectif qui a déjà des justifications, la suppression est refusée
      avec un message qui l'explique, pour tous les rôles (ADR-0005, lignes 36 et 37).
- [ ] La commission crée, modifie et supprime étapes et objectifs ; le coordinateur est renvoyé vers
      `/` sur `/admin/etapes` et sur la fiche d'une étape (ADR-0005).
- [ ] Les modifications se répercutent sur le tableau de bord d'un chef.

### 5.5 Assignations (`/admin/assignations`)

- [ ] La commission peut assigner et retirer un référent sur une étape 2 ; le coordinateur est
      renvoyé vers `/` sur `/admin/assignations` (ADR-0005).
- [ ] Le tableau liste les étapes et les référents qui les suivent.
- [ ] La liste des personnes proposées à l'assignation ne contient que des encadrants ; un chef ne peut
      pas être assigné (ADR-0005, ligne 39).
- [ ] Connecté en commission : s'assigner soi-même à une étape 2 fonctionne ; on évalue alors les
      justifications des chefs de cette étape, mais on ne peut ni évaluer ni valider son propre dossier
      (ADR-0005, lignes 43 et 44).
- [ ] Assigner un référent à une étape fonctionne (`assignReferentToEtape`).
- [ ] Retirer un référent d'une étape fonctionne (`removeReferentFromEtape`).
- [ ] Après assignation, le référent voit l'étape dans son menu et peut évaluer ses justifications.
- [ ] Après retrait, il ne la voit plus et l'accès direct par URL est refusé.
- [ ] Les étapes de niveau 3 ne se gèrent pas par assignation
      (`FILTRE_ETAPES_PAR_ASSIGNATION`).

### 5.6 Formation (`/admin/formations`)

- [ ] La commission gère les cartes de formation ; le coordinateur est renvoyé vers `/` (ADR-0005).
- [ ] Le tableau liste les cartes de formation.
- [ ] Créer une carte fonctionne (`createFormation`).
- [ ] Modifier une carte fonctionne (`updateFormation`).
- [ ] Supprimer une carte demande confirmation via `ConfirmPopover` puis fonctionne
      (`deleteFormation`).
- [ ] Les cartes apparaissent immédiatement sur `/formation` côté chef.
- [ ] Une image de carte invalide est refusée avec un message.

---

## 6. Transverse — à vérifier sur au moins deux rôles

- [ ] **Zone 7e (11/12/2026)** — renommages et clôture. **Les cases décrivent l'écran d'AVANT la zone (commit `0891ae6`,
      relevé le 11/12/2026 avec les trois instances Playwright MCP, captures `avant-7e-*.png` dans
      `.playwright-mcp/<instance>/`), que le refacto doit reproduire à l'identique**, sauf le bloc « Ce qui change » en fin
      de liste. Les renommages (`getUser` → `ouvrirSession`, `etapesReferent` → `etapesSuivies`, `JalonBadge` → `CarteJalon`,
      `referentName` → `valideurName`, `validateRealisation` → `validerRealisation`, `BADGE_HALF_WIDTH` →
      `DEMI_LARGEUR_PASTILLE`) ne changent rien à l'écran : `tsc` les verrouille, aucune case propre ; **toute page qui ne
      s'ouvre plus après la zone est une régression** (un appel de `ouvrirSession` oublié lèverait au chargement). Les quatre
      remarques de la 7d (5 à 8) et le libellé « Admins » sont les seuls points visibles. **Passe manuelle faite par le mainteneur le 13/12/2026 : tout est conforme** (carrousel,
      anneau de focus de l'accueil, pastille « Autres encadrants » sur ordinateur et sur téléphone, fonds). La carte d'un
      Jalon n'a pas pu être vérifiée (aucun compte de la base de développement ne l'affiche).

  **Comptes** : **A** `CHEF` ; **F** `ADMIN`. **Largeurs** : 1280 px. **Hauteurs de fenêtre** : 700, 800 et 900 px
  (carrousel).

  - [ ] **Carrousel d'écussons (remarque 5 de la 7d : `useLignesSelonHauteur` passe à `useSyncExternalStore`)** — **A** sur
        `/`, onglet « Étape 2 » (12 écussons), fenêtre de 1280 px de large
    - [ ] **900 px de haut** : une seule page de 12 écussons, ni flèches ni points (un emplacement vide de chaque côté).
    - [ ] **800 px de haut** : deux pages (9 puis 3), flèche « Étapes précédentes » **désactivée**, « Étapes suivantes »
          **active**, deux points (le premier plus large, actif). Un clic sur « Étapes suivantes » défile jusqu'à la page 2
          (précédente **active**, suivante **désactivée**, point actif à droite).
    - [ ] **700 px de haut** : deux pages de 6, mêmes flèches et points qu'à 800 px.
    - [ ] **Redimensionner** de 800 à 700 px de haut, étant sur la page 2, **ramène à la première page** (défilement à 0,
          flèche précédente désactivée, point de gauche actif).
    - [ ] Sous 768 px de large : une seule bande qui défile à l'horizontale, sans flèches ni points (inchangé).
  - [ ] **Dossier d'un chef (remarque 6 : `<h5>` → `<h2>`)** — **F** sur `/referent/revision?chefId=…&etapeId=…` (chef
        `test3plateforme`, « Branche Petits Flambeaux » : étape validée ; chef « Timothé Chef », « Cuisine » : dossier
        incomplet) et `/commission/dossier?chefId=…&etapeId=…` (chef `test3plateforme`, « Formateur »)
    - [ ] Les titres de section « Compétences (N) » et « Réalisations (N) » sont **sur une ligne de 20 px**, en 14 px
          demi-gras (graisse 500), **12 px de marge dessous**, couleur du texte (`rgb(15, 21, 17)`). Relevé avant : balise
          `<h5>` ; la page saute du `<h1>` (« Revue finale » ou « Progression du chef », 30 px, graisse 800) au `<h5>`.
    - [ ] Le `<h1>` reste écrit à la main (`CLASSES_TITRE_PAGE`) : écart connu du guide §1, **non traité par la 7e**.
  - [ ] **Fonds `#FAF6EB` (remarque 7)** — **F**
    - [ ] `/admin/etapes/<id>` : le panneau « Écusson de l'étape » a le fond `rgb(250, 246, 235)` et des coins de 22 px.
    - [ ] `/admin/assignations` : les 12 cartes d'étape ont le fond `rgb(250, 246, 235)` ; l'anneau de 2 px des avatars
          (référents assignés, pastille « +N ») a la même couleur `rgb(250, 246, 235)`, donc se confond avec la carte.
  - [ ] **Boutons verts du bouton partagé (remarque 8, première famille)** — **A** sur `/profil`, bouton « Modifier » à
        côté du groupe. **Ne jamais « Enregistrer »** : l'écriture part vers le profil réel de la plateforme.
    - [ ] « Suivant » (pas 1/2) : fond `rgb(47, 74, 53)`, texte blanc, **86 × 40 px**, 14 px graisse 500, pilule (coins
          totalement arrondis), pleine largeur sous 768 px. Au clavier (Tab), l'anneau de focus fait 2 px, séparé du bouton
          par 2 px blancs, de couleur **`rgb(15, 21, 17)`** (le noir du texte, `ring-foreground`).
    - [ ] « Enregistrer » (pas 2/2) : mêmes valeurs, **136 × 40 px**, icône de coche devant le texte, même anneau de
          focus `rgb(15, 21, 17)`.
    - [ ] **Carte d'un Jalon** (`CarteJalon`, deux boutons « Ouvrir le livret (PDF) » et « J'ai lu le livret… ») —
          **non rejouable** : aucun chef de la base de développement n'a de Jalon à franchir ni de livret « Servir » à
          lire (l'onglet « Étape 3 » du chef affiche la grille des profils). Mêmes classes vertes que les deux boutons
          ci-dessus : leur rendu se déduit des deux cases précédentes.
  - [ ] **Compteurs du tableau de bord d'admin** — **F** sur `/admin/dashboard`, carte « Utilisateurs »
    - [ ] « 8 Utilisateurs », puis trois pastilles : « 2 Chefs », « 1 Référents », **« 5 Admins »**. Le 5 compte les
          rôles `ADMIN`, `COMMISSION_FORMATION` et `COORDINATEUR_NATIONAL` (`ROLES_ADMIN`), pas seulement les
          administrateurs : **libellé trompeur** (zone 1, « Restent ouverts » (b)).

  - [ ] **Ce qui change à l'écran dans cette zone (tout le reste doit être identique)** :
    - [ ] **Libellé « Admins »** (`/admin/dashboard`) : la troisième pastille de la carte « Utilisateurs » s'appelle
          **« Autres encadrants »** (« 5 Autres encadrants » pour la même base, libellé choisi par le mainteneur le
          13/12/2026) : elle compte l'administrateur, la Commission Formation et la Coordination nationale, pas les
          référents (comptés à part). Le nombre ne change pas. La pastille garde la hauteur fixe des deux autres
          (20 px) : « Autres encadrants » tient sur une ligne à 375, 600, 768 et 1280 px de large (116 à 132 px de large
          pour 20 px de haut, dans sa carte, sans défilement horizontal ; mesuré le 13/12/2026).
    - [ ] **Anneau de focus au clavier des boutons verts du bouton partagé** (« Suivant » et « Enregistrer » de la
          fenêtre d'accueil, deux boutons de la carte d'un Jalon) : de `rgb(15, 21, 17)` (noir du texte) à
          `rgb(47, 74, 53)` (le vert du bouton, `ring-nav-active`), comme « Nouvelle formation » en 7c. Taille, couleur,
          police et forme sont identiques.
    - [ ] **Fond `#FAF6EB` → `dashboard-panel`** (panneau « Écusson de l'étape », cartes et anneau d'avatar de
          `/admin/assignations`) : `rgb(250, 246, 235)` devient `rgb(250, 246, 234)`, **un point de bleu de moins,
          invisible à l'œil**. Validé d'avance par le mainteneur (11/12/2026).
    - [ ] **`<h5>` → `<h2>`** (titres « Compétences (N) » et « Réalisations (N) » des dossiers) : même taille, même
          graisse, même marge, même couleur ; seule la balise change (la page ne saute plus du `<h1>` au `<h5>`).
    - [ ] **Carrousel d'écussons** : aucun changement visible (`useSyncExternalStore` à la place d'un effet).

- [ ] **Zone 7d (09/12/2026)** — grosses modales et tableaux. **Les cases décrivent l'écran d'AVANT la zone (commit
      `f369e40`, relevé le 09/12/2026 avec les trois instances Playwright MCP, captures `avant-7d-*.png` dans
      `.playwright-mcp/<instance>/`), que le refacto doit reproduire à l'identique**, sauf le bloc « Ce qui change » en fin
      de liste (les deux boutons à couleur écrite en dur). Toute autre différence est une régression à signaler. Les
      « **défauts repérés** » sont des comportements d'avant, **gardés** (règle 1) : ne pas les compter comme des
      régressions, ni comme des corrections : **à corriger juste après la mise en ligne** (décidé le 10/12/2026), chacun
      est décrit dans `docs/ameliorations-ergonomie.md`, « Défauts à corriger juste après la mise en ligne » (D1 à D7).

  **Comptes** : **A** `CHEF` ; **B** `REFERENT` ; **D** `COMMISSION_FORMATION` ; **E** `COORDINATEUR_NATIONAL` ; **F**
  `ADMIN` (peut ouvrir les espaces Référent, Commission et Coordination). **Largeurs** : mobile < 640 px (cartes à la
  place des tableaux d'admin), 768 px et plus (carrousel d'écussons). **Hauteurs de fenêtre** : 700, 800 et 900 px (le
  carrousel d'écussons change de nombre de lignes).

  - [ ] **Tableau d'admin (`AdminDataTable`)** — **F** sur `/admin/users`, `/admin/etapes`, `/admin/etapes/<id>` ; **B** ou
        **F** sur `/referent/dashboard?etapeId=<étape>` (onglet « Réalisations à valider », tableau cliquable)
    - [ ] 10 lignes par page (5 pour la liste d'objectifs d'une étape) ; la pagination a le curseur vert foncé ; « Total N items » en bas
          à droite (masqué sous 640 px) donne le nombre de lignes **de la liste complète**.
    - [ ] Un clic sur un en-tête triable (NOM, OBJECTIFS, CODE…) bascule croissant puis décroissant et affiche la flèche.
    - [ ] La recherche filtre les lignes à mesure qu'on tape, revient à la page 1 ; la croix vide le champ ; « Aucune
          donnée trouvée » quand rien ne correspond (la pagination affiche alors « 1 »).
    - [ ] **Défaut repéré (gardé) — le tri ne porte que sur la page affichée.** Sur `/admin/etapes` (26 lignes, 3 pages),
          trier « NOM » reclasse **les 10 mêmes lignes** de la page 1 (Animation … Leader), il ne ramène pas les 10 premiers
          noms de la liste. Sur la fiche d'une étape de 9 objectifs, trier « CODE » en décroissant montre B5, B4, B3, B2, B1
          en page 1 (pas B9 à B5).
    - [ ] **Défaut repéré (gardé) — la recherche lit aussi des champs que l'écran n'affiche pas** : sur `/admin/etapes`,
          taper `etape_3a` (début d'un identifiant interne) ramène les étapes « Expert … ».
    - [ ] **Défaut repéré (gardé) — « Total N items » ne suit pas la recherche** : `zzzz` laisse « Total 26 items ».
    - [ ] **Défaut repéré (gardé) — certaines colonnes triables ne trient rien** : « UTILISATEUR » (`/admin/users`) et
          « OBJECTIFS » (`/admin/etapes`) n'ont pas de champ du même nom dans la ligne ; le clic affiche la flèche mais
          remet les lignes dans l'ordre d'origine du serveur (relevé pour « UTILISATEUR » : la liste est alors à l'envers
          de l'ordre par défaut, qui est celui de l'identifiant).
    - [ ] Tableau cliquable (dashboard référent, dossiers à valider) : un clic sur une ligne ouvre le dossier ou la
          fenêtre de la justification ; le pointeur est une main sur la ligne.
    - [ ] Sous 640 px les tableaux de `/admin/users` et `/admin/etapes` sont remplacés par des cartes ; un clic sur une
          carte ouvre la fenêtre de modification (rien pour un utilisateur non modifiable), « Gérer » ouvre la fiche.
    - [ ] `/admin/users` : le filtre « Groupe » liste les groupes avec leur effectif (« BARR 1 membre », « Sans groupe 5
          membres »…) ; en choisir un réduit le tableau (« Total 1 items » pour COLMAR) et les cartes ; l'effacer rend la liste.
  - [ ] **Fenêtre d'une étape (`EtapeModal`)** — **F** sur `/admin/etapes`. **Ne jamais valider « Créer l'étape » avec
        des champs remplis** : aucune étape ne se supprime.
    - [ ] « Nouvelle Étape » ouvre « Créer une Étape », onglets « Informations » (sélectionné) et « Objectifs (1) » ; champs
          vides (ordre à 1) ; une ligne d'objectif vide (type Compétence, « Texte » activé, « Fichiers » désactivé).
    - [ ] « Créer l'étape » avec le formulaire vide n'écrit rien : l'onglet « Informations » est sélectionné, le message
          « Des champs obligatoires sont vides dans l’onglet « Informations ». » s'affiche au-dessus des boutons, et
          « Le numéro est requis », « Le nom est requis », « La description est requise » sous les champs ; le titre de
          l'onglet passe en rouge avec une icône.
    - [ ] Onglet « Objectifs » : « Ajouter un objectif » ajoute une carte, la corbeille la retire, le compteur de
          l'onglet suit ; sans aucune carte, un cadre « Aucun objectif ajouté » apparaît. Un code ou une description
          vide, avec les informations remplies, renvoie sur cet onglet avec « Chaque objectif doit avoir un code et une
          description… ».
    - [ ] Une ligne : le crayon ouvre « Modifier l'Étape » avec **un seul onglet** (« Informations ») et les valeurs de
          la ligne (numéro, ordre, nom, identifiant plateforme, description) et l'aperçu de l'icône actuelle ;
          boutons « Annuler » et « Mettre à jour ».
    - [ ] Zone 2 (inchangée) : rouvrir après modification, ou après une autre ligne, ne garde rien de la précédente ;
          « Annuler » puis rouvrir remet les valeurs d'origine.
  - [ ] **Fiche d'une étape (`/admin/etapes/<id>`)** — **F**
    - [ ] Titre = nom de l'étape, fil d'Ariane « Étapes / <nom> », panneau « Écusson de l'étape » (fond crème, coins
          arrondis), « Objectifs (N) », bouton « Ajouter un objectif », tableau des objectifs (code, description, type,
          fichiers, texte, crayon, corbeille avec confirmation).
    - [ ] « Ajouter un objectif » ouvre « Créer un Objectif » **vide** ; le crayon ouvre l'objectif de la ligne ; la corbeille
          demande confirmation (`ConfirmPopover`), jamais de boîte du navigateur.
    - [ ] Couleur : le sélecteur de couleur et le champ texte restent synchrones (modifier l'un change l'autre).
    - [ ] « Enregistrer l'écusson » (couleur inchangée, aucun fichier) : le bouton affiche « Enregistrement... » pendant
          l'appel, puis revient ; aucune erreur. Un échec s'affiche en rouge sous le bouton.
  - [ ] **Assignations (`/admin/assignations`)** — **F** : une carte par étape avec les avatars des référents (« Aucun
        référent assigné » sinon) et un bouton « Gérer les assignations » qui ouvre la fenêtre de l'étape.
  - [ ] **Suivi — « En attente » (`EnAttente`)** — **F** sur `/commission/suivi` et `/coordination/suivi`, puis **D** et **E**
    - [ ] Deux sections : « Par étape » (tableau de synthèse, une ligne par étape qui a quelque chose en attente, compteurs
          orange / gris / vert, « 0 » pâle) et « Détail » (les plus anciens en premier, ancienneté en orange au-delà de 30
          jours).
    - [ ] Un clic sur une ligne de « Par étape » ne garde que cette étape dans le « Détail » et fait apparaître le bouton
          « Toutes les étapes » ; un second clic sur la même ligne, ou ce bouton, rend toutes les étapes.
    - [ ] Filtre statut (« Tout », « À évaluer », « En attente du chef », « Dossiers à valider »), sélecteur « Tous les
          groupes » (les groupes présents, « Sans groupe » en dernier), recherche (chef, étape, objectif) : chacun
          réduit le détail, retourne à la page 1 ; « Rien ne correspond » quand c'est vide.
    - [ ] 15 lignes par page ; avec 16 lignes, la pagination apparaît (celle de HeroUI sans les classes des tableaux
          d'admin : **autre aspect** que dans `/admin/*` et le journal) et la page 2 montre la seizième.
    - [ ] Le bouton de fin de ligne (flèche) ouvre le dossier ou la discussion de la ligne.
  - [ ] **Suivi — « À remettre » (`ARemettre`)** — **F** et **E** peuvent gérer les remises ; **D** et **B** lisent sans gérer
        (`ROLES_GESTION_REMISES`)
    - [ ] Texte d'introduction, sélecteur de groupe, recherche (chef, écusson), « Export CSV » (désactivé sans ligne),
          tableau trié par groupe puis par nom, avec une case par ligne **seulement** pour qui peut gérer (**D** : aucune case,
          ni « Marquer comme remis », seul « Export CSV » reste).
    - [ ] Cocher une ligne active « Marquer comme remis (1) » ; changer de groupe **vide la sélection** ; la recherche, elle,
          **ne vide pas** la sélection. « Marquer comme remis » ouvre « Remise d'écussons » (boutons « Annuler » et
          « Marquer 1 écusson comme remis »). **Ne pas confirmer** : la remise écrit en base (7b l'a vérifié).
    - [ ] **Avertissement connu (gardé)** : charger directement `/commission/suivi?onglet=a-remettre` avec **F** ou **E**
          (tableau à cases) écrit une erreur d'hydratation dans la console (`data-key` aléatoire de la colonne des cases de
          HeroUI) ; constaté avant et après la zone, absent pour **D** (pas de cases).
  - [ ] **Suivi — journal des validations (`JournalTable`)** — **F** sur `/commission/suivi?onglet=historique` et
        `/coordination/suivi?onglet=historique`
    - [ ] Tableau « Historique des validations » (date, validé par, chef, étape, objet), tri par date décroissant par
          défaut, tri sur chaque colonne sauf « Objet » ; compteur « N validations » (« 1 validation » au singulier).
    - [ ] La recherche porte sur validé par, chef, étape et objet (`communication` ramène 5 lignes) ; le filtre « Tout /
          Réalisations / Étapes » se combine avec elle (`communication` + « Étapes » : 1 ligne, « Étape validée ») ;
          chacun retourne à la page 1. 20 lignes par page.
    - [ ] Le lien d'un objet ouvre la discussion de sa justification, dans l'espace du lecteur pour une Étape 3 et dans
          l'espace Référent pour une Étape 2 ; « Export CSV » télécharge toujours le fichier trié.
  - [ ] **Dossier d'un chef (`RevisionClient`)** — **F** sur `/referent/revision?chefId=…&etapeId=…`, `/commission/dossier?…`,
        `/coordination/dossier?…`
    - [ ] Dossier complet d'une étape pas encore validée : titre « Revue finale », pastille « Dossier complet », barre du
          bas « Validez l'étape pour notifier le chef. » et bouton « Valider l'étape » (*non rejouable* : aucun dossier
          de ce genre dans la base de développement).
    - [ ] Étape déjà validée (chef `test3plateforme`, « Branche Petits Flambeaux ») : « Revue finale », « Dossier complet »,
          « Cette étape est déjà validée pour ce chef » à la place du bouton.
    - [ ] Dossier incomplet (chef « Timothé Chef », « Cuisine » ; ou `/commission/dossier` du chef `test3plateforme`,
          « Formateur ») : « Progression du chef », pas de pastille, « Toutes les compétences et réalisations doivent être
          validées avant de valider l'étape » (**F**) ; avec **D** sur ce même dossier d'Étape 3 : « Seuls le Coordinateur
          National et un administrateur valident l'étape 3 » (le texte vient du serveur, la page ne le réécrit pas).
    - [ ] Dans tous les cas : « Retour » (vers le tableau de bord de l'espace), nom et adresse du chef, sections
          « Compétences (N) » et « Réalisations (N) » avec une carte par objectif (code, texte, statut, contenu ou
          « Aucun contenu textuel. »), « Ouvrir la discussion » seulement pour une justification qui n'est pas
          auto-validée, vers le fil dans l'espace du lecteur.
    - [ ] Sous 768 px, la barre du bas est fixée à l'écran, sans le texte « Tout semble correct ? » (le refus s'affiche
          à côté du bouton).
  - [ ] **Carrousel d'écussons (`GrilleEcussons`)** — **A** sur `/` (largeur ≥ 768 px, puis < 768 px)
    - [ ] Trois colonnes ; **12 écussons par page à 900 px de haut, 9 à 800 px, 6 à 700 px**. Avec une seule page, ni
          flèches ni points (un emplacement vide de chaque côté).
    - [ ] À 800 et 700 px de haut, l'Étape 2 (12 écussons) a deux pages : flèche « Étapes précédentes » désactivée, « Étapes
          suivantes » active, deux points ; un clic sur la flèche ou un point passe à la page voulue en défilant, les
          flèches et le point actif suivent ; on peut aussi faire défiler à la main.
    - [ ] Redimensionner la fenêtre (le nombre de lignes change) **ramène à la première page**.
    - [ ] Chaque écusson : info-bulle au survol (nom de l'étape), pastilles « Étape validée » (coche), « Étape commencée »
          (sablier), « Profil Expert » (étoile) ; sans image, le numéro de l'étape dans un cadre (couleur de l'étape) ;
          un clic sélectionne l'étape (l'écusson sélectionné est marqué) et affiche ses objectifs.
    - [ ] Sous 768 px : une seule bande qui défile à l'horizontale, sans flèches ni points.
  - [ ] **Fenêtre d'un objectif du chef (`JustificationModal`)** — **A** sur `/`, étape « Cuisine » puis « Branche Petits
        Flambeaux » ; lien profond depuis une notification. **Ne pas soumettre** : un envoi écrit en base et crée les
        notifications des évaluateurs. **En local, `SMTP_HOST` est vide dans `.env` : aucun courriel ne part** (vérifié le
        13/12/2026) ; en ligne, cela dépend de la configuration du serveur.
    - [ ] **Réalisation sans justification** (Cuisine, « H9b ») : en-tête (code dans un cercle + description), consigne,
          champ « Description de ta réalisation » (compteur « 0 caractères »), zone « Fichier de preuve * », boutons
          « Fermer » et « Soumettre au référent » **désactivé** tant qu'il manque le texte (si requis) ou le fichier.
    - [ ] **Compétence avec une justification existante** (Branche Petits Flambeaux, « B2 », texte `dfg`) : champ prérempli
          (« 3 caractères »), « Fermer » et « Mettre à jour » (« Soumettre à la commission » pour une Étape 3) ; une
          compétence **auto-validée** d'une étape pas encore validée ajoute « Annuler la validation » à gauche, avec
          confirmation.
    - [ ] **Objectif avec un fil** (« B8 », « B9 » : réalisations validées) : la fenêtre montre le fil de discussion
          (messages, pièce jointe, « Réalisation validée, fil clôturé »), sans formulaire.
    - [ ] « Fermer » ou Échap ferme ; rouvrir un autre objectif montre **ses** valeurs, jamais celles du précédent (clé de la
          fenêtre). Les `router.refresh()` de l'annulation et de l'échec d'envoi restent (décision 6).
  - [ ] **Fenêtre d'accueil (`AccueilModal`)** — **A** sur `/profil`, bouton « Modifier » à côté du groupe. **Ne jamais
        « Enregistrer »** : l'écriture part vers le profil réel de la plateforme.
    - [ ] « Compléter mon profil », « 1/2 · Étapes déjà obtenues » : une tuile par étape, groupées par « Étape N » ; les
          étapes validées dans l'app sont cochées **et désactivées** (info-bulle « Validée dans Flambeaux Progrès ») ; les
          autres basculent au clic ; boutons « Annuler » et « Suivant ».
    - [ ] « Suivant » : « 2/2 · Ton groupe », phrase « Sur la plateforme, ton groupe est BARR… », liste de recherche
          préremplie, boutons « Retour » et « Enregistrer ».
    - [ ] **Défaut repéré (gardé) — « Annuler » ne remet pas la sélection à zéro** : cocher « Santé », « Annuler », rouvrir :
          la fenêtre est revenue au pas 1/2 mais « Santé » est **encore cochée**. Recharger la page remet l'état enregistré.
    - [ ] Première connexion (compte neuf, `AccueilPremiereConnexion`) : titre « Bienvenue sur Flambeaux Progrès », pas de
          croix, ni Échap ni clic à côté, « Passer » à la place d'« Annuler » (*non rejouable* : aucun compte neuf).

  - [ ] **Ce qui change à l'écran dans cette zone (tout le reste doit être identique)** : les deux derniers boutons à
        couleur écrite en dur, annoncés par la 7c, passent par le bouton partagé `color="accent"`. (1) **« Enregistrer
        l'écusson »** (`/admin/etapes/<id>`, 238 × 36 px, coins de 12 px, 13 px gras, relevé avant) devient pleine largeur,
        40 px de haut, **arrondi en pilule**, 14 px, avec un anneau de focus au clavier ; pendant l'enregistrement il
        affiche une icône qui tourne devant « Enregistrement... » et se désactive (à moitié transparent pendant ce temps,
        alors qu'il restait plein avant) ; le texte passe de gras à demi-gras et le bouton se tasse légèrement au clic. (2) **« Gérer les assignations »**
        (`/admin/assignations`, même style) : même changement. Les vert foncé et vert clair (`#2f4a35`, `#4d634f`) sont
        ceux du bouton partagé. Rien d'autre ne change. Les deux boutons au nouveau style sont acceptés par le mainteneur
        (10/12/2026).

- [ ] **Zone 7c (08/12/2026)** — barre latérale et enveloppe. **Les cases décrivent l'écran d'AVANT la zone, que le
      refacto doit reproduire à l'identique**, sauf celles marquées **(après)**, qui décrivent l'écran voulu pour les
      quatre changements du bloc « Ce qui change » en fin de liste (une balise `<main>` unique, les trois boutons
      « Nouveau », le titre du tableau de bord référent, les états vides). Toute autre différence est une régression à
      signaler.

  **Comptes à prévoir** : **A** `CHEF` ; **B** `REFERENT` assigné à au moins deux Étapes 2 (dont une avec écusson, une
  sans) ; **C** `REFERENT` sans aucune assignation ; **D** `COMMISSION_FORMATION` ; **E** `COORDINATEUR_NATIONAL` ;
  **F** `ADMIN`. **Largeurs** (outils de développement, mode appareil) : **mobile** < 768 px (barre du haut et tiroir),
  **compacte** 768 à 1023 px (colonne d'icônes), **complète** ≥ 1024 px.

  - [ ] **Menu latéral, entrées par rôle** (largeur complète ; après chaque ligne, cliquer chaque entrée : elle ouvre sa
        page et devient l'entrée sélectionnée)
    - [ ] **A**, sur `/` : « Tableau de bord » (sélectionnée), « Progression », « Formation ». Aucun compteur.
    - [ ] **B**, après avoir choisi une étape dans « Étapes suivies » : « Justifications à valider » (son lien porte
          `?etapeId=` de la **première** étape suivie) et « Suivi ». Rien d'autre.
    - [ ] **C**, sur `/referent/dashboard` tapé à la main : les mêmes deux entrées, le lien de « Justifications à
          valider » n'a pas d'`etapeId`.
    - [ ] **D**, sur `/commission/evaluations` : « Évaluations » avec une pastille orange portant le nombre d'évaluations
          à faire (pas de pastille quand il vaut 0) et « Suivi ».
    - [ ] **E**, sur `/coordination/validations` : « Validations » avec sa pastille (même règle) et « Suivi ».
    - [ ] **F**, sur `/commission/evaluations` puis `/coordination/validations` : les mêmes entrées et les mêmes
          pastilles que D et E (les deux espaces s'ouvrent à l'admin).
    - [ ] **F** et **D**, sur `/admin/dashboard` : cinq entrées, « Tableau de bord », « Utilisateurs », « Etapes »,
          « Assignations », « Formation ». **E**, sur `/admin/dashboard` : **une seule** entrée, « Tableau de bord »
          (ADR-0005 ligne 26).
    - [ ] **A**, **B**, **C** : taper `/admin/users` renvoie vers `/` ; le menu admin ne s'affiche jamais.
  - [ ] **Menu latéral, entrée sélectionnée selon la page**
    - [ ] **B**, `/referent/dashboard?etapeId=<la deuxième étape>` : « Justifications à valider » est sélectionnée (le
          lien porte l'`etapeId` de la première étape, la sélection ne tient qu'au premier segment de l'adresse).
    - [ ] **B**, `/referent/suivi` : « Suivi » est sélectionnée.
    - [ ] **B**, `/referent/revision?…` (ouverte depuis « Voir son étape ») : « Justifications à valider » reste
          sélectionnée.
    - [ ] **D**, `/commission/dossier?…` et **E**, `/coordination/dossier?…` : **aucune** entrée n'est sélectionnée.
    - [ ] **F**, `/admin/etapes/<id>` : « Etapes » est sélectionnée.
    - [ ] **A**, `/profil` : aucune entrée du menu n'est sélectionnée (le menu affiché est celui de la dernière vue,
          voir plus bas) ; `/signaler-un-bug` : aucune entrée non plus, le bouton orange « Remonter un bug » est plein.
    - [ ] **Clic** : l'entrée cliquée devient **l'entrée sélectionnée à l'arrivée de la page**, pas avant : pendant le
          chargement, la sélection reste sur l'ancienne entrée et seules les marques de survol et de focus distinguent
          l'entrée cliquée (mesuré le 08/12/2026, navigation ralentie, sur le code d'avant la zone et sur le code actuel :
          même résultat). (Cliquer l'entrée déjà sélectionnée : sa surbrillance disparaît vraisemblablement, comme avant
          la zone ; non vérifié, ne pas le compter comme une régression.)
  - [ ] **Sélecteur d'espace (bouton nom + espace, en haut du menu) : le texte sous le nom, par page** — **A** sur `/`,
        `/progression`, `/formation`, `/profil`, `/signaler-un-bug` : « Mon Progrès (Chef) » ; **F** sur `/admin/*` :
        « Interface Admin » ; sur `/commission/*` : « Commission Formation » ; sur `/coordination/*` : « Coordination
        nationale » ; **B** sur `/referent/dashboard?etapeId=<étape suivie>` : « Référent : <nom de l'étape> » et, si
        l'étape a un écusson, l'écusson remplace l'avatar dans le bouton ; **B** sur `/referent/suivi` ou
        `/referent/dashboard` sans `etapeId` : « Interface Référent » avec l'avatar. **F** sur `/profil` après être passé
        par `/admin/users` : « Mon Progrès (Chef) » (le texte suit la page, le menu latéral suit la dernière vue).
  - [ ] **Sélecteur d'espace, section « Changer de vue », par rôle et par page** (ouvrir le menu, lire les entrées dans
        cet ordre : Mon Progrès, Commission, Coordination, Admin)
    - [ ] **A** sur `/` : **pas de section « Changer de vue »** ; il ne reste que « Compte » (Profil, Déconnexion).
    - [ ] **A** sur `/progression` ou `/formation` ou `/profil` : « Mon Progrès (Chef) » (« Accéder à votre
          progression ») est proposé et mène à `/`. *Comportement actuel conservé : l'entrée n'est masquée que sur `/`
          exactement ; sur `/progression` on est pourtant dans l'espace Chef (défaut repéré, non corrigé en 7c).*
    - [ ] **B** et **C** sur `/progression` : « Mon Progrès (Chef) » seul. Jamais « Commission », « Coordination »,
          « Admin ».
    - [ ] **D** sur `/progression` : Mon Progrès, **Commission Formation** (« Évaluer l'Étape 3 », mène à
          `/commission/evaluations`), **Interface Admin** (« Administrer la plateforme », mène à `/admin/dashboard`).
          Pas de « Coordination nationale ».
    - [ ] **E** sur `/progression` : Mon Progrès, **Coordination nationale** (« Valider l'Étape 3 », mène à
          `/coordination/validations`), Interface Admin. Pas de « Commission Formation ».
    - [ ] **F** sur `/progression` : les quatre entrées. Sur `/commission/*` l'entrée « Commission Formation » disparaît,
          sur `/coordination/*` « Coordination nationale » disparaît, sur `/admin/*` « Interface Admin » disparaît ; les
          trois autres restent.
    - [ ] **D** sur `/commission/*` : Mon Progrès et Interface Admin seulement ; **E** sur `/coordination/*` : Mon
          Progrès et Interface Admin seulement.
  - [ ] **Sélecteur d'espace, section « Étapes suivies »**
    - [ ] **A** : jamais de section « Étapes suivies ».
    - [ ] **B** sur `/` : la section liste ses étapes (écusson 24 px, ou une icône de repli sans écusson) ; un clic ouvre
          `/referent/dashboard?etapeId=<id>` et le menu latéral passe à « Justifications à valider » / « Suivi ».
    - [ ] **B** sur `/referent/dashboard?etapeId=<A>` : la section liste ses étapes **sauf A** (l'étape courante n'est
          jamais proposée) ; la section disparaît s'il ne suit que cette étape.
    - [ ] **C** : jamais de section « Étapes suivies ».
    - [ ] **D** ou **E** assigné à une Étape 2 (ADR-0005) : la section liste cette étape et elle seule.
    - [ ] **F** : la section liste **toutes** les Étapes 2, dans l'ordre des étapes, jamais une Étape 3 ni un Jalon
          (ADR-0001).
    - [ ] **5 étapes ou moins** : la section garde son titre « Étapes suivies » et liste toutes les étapes, sans entrée
          de dépliage.
    - [ ] **Plus de 5 étapes** (par exemple **F**) : la section se réduit à une entrée « Étapes suivies » avec le nombre
          d'étapes et un chevron. Un clic la déplie sur place **sans fermer le menu** (le chevron pivote), un second clic
          la replie ; choisir une étape ferme le menu ; à la réouverture la liste est de nouveau repliée. Le menu garde
          la même largeur repliée ou dépliée.
  - [ ] **Sélecteur d'espace, hauteur du menu** : fenêtre basse (600 px de haut), le menu s'arrête au-dessus du bas de
        l'écran (62 px de marge), son début (« Changer de vue ») reste visible, il défile dans son cadre avec une barre
        fine de la couleur du menu et on atteint « Déconnexion ». À l'ouverture, le contenu de la page ne bouge pas
        (écran de 1080 px de haut, **F**).
  - [ ] **Sélecteur d'espace, section « Compte » (tous les rôles)** : « Profil » ouvre `/profil` ; « Déconnexion »
        (en rouge) termine la session et renvoie vers la connexion WordPress.
  - [ ] **Sélecteur d'espace, ouverture et fermeture** : le menu s'ouvre au clic, se ferme au clic ailleurs et à Échap
        **avec son animation de sortie** (il ne disparaît pas d'un coup) ; l'ouvrir de nouveau juste après la fermeture
        fonctionne ; passer d'une entrée à l'autre au clavier (flèches, Entrée) fonctionne.
  - [ ] **Largeurs**
    - [ ] **Complète** (≥ 1024 px, **F**) : logo et « Flambeaux Progrès », sélecteur (avatar, nom, texte d'espace, double
          flèche), entrées avec icône et titre, pastilles, bouton orange « Remonter un bug » avec son texte, pied de
          page « Développé par … - v<version> » (version du `package.json`).
    - [ ] **Compacte** (768 à 1023 px, **F**) : colonne étroite, logo seul, sélecteur réduit à l'avatar rond (l'écusson
          de l'étape sur `/referent/dashboard?etapeId=…`), entrées réduites à leur icône avec une **info-bulle à droite**
          qui donne le titre, **aucune pastille**, bouton « Remonter un bug » réduit à l'icône avec info-bulle, pied de
          page « v<version> ». Le menu du sélecteur s'ouvre **à droite** du bouton.
    - [ ] **Mobile** (< 768 px, **F**) : barre du haut (bouton menu, logo, nom) ; le bouton ouvre le tiroir (même contenu
          que la largeur complète, avec les pastilles) qui glisse depuis la gauche. Il se ferme par la croix, par un clic
          sur le fond assombri, en choisissant une entrée du menu et en cliquant « Remonter un bug ». Choisir un espace
          ou une étape dans le sélecteur **laisse le tiroir ouvert** (comportement actuel, inchangé).
    - [ ] Passer de la largeur complète à compacte puis à mobile en redimensionnant la fenêtre ne perd ni la sélection
          ni l'entrée mise en surbrillance.
  - [ ] **Vue mémorisée** (`derniere-vue`, **F**)
    - [ ] Ouvrir `/admin/users`, puis « Profil » dans le sélecteur : sur `/profil` le menu latéral reste le menu admin
          (cinq entrées) ; recharger (F5) : il l'est toujours.
    - [ ] Ouvrir `/` puis `/profil` : le menu est celui du chef. Même chose pour `/commission/evaluations` puis
          `/profil` (menu de la commission) et `/signaler-un-bug`.
    - [ ] Un compte sans cookie `derniere-vue` (navigation privée) sur `/profil` : menu du chef.
    - [ ] **A** : dans les outils de développement, forcer le cookie `derniere-vue=admin`, recharger `/profil` : le menu
          reste celui du chef (trois entrées), jamais celui de l'admin.
  - [ ] **Écrans pleins et enveloppe**
    - [ ] **(après)** **Une seule balise `<main>`** par page : dans la console, `document.querySelectorAll("main").length` renvoie
          **1** sur une page de l'app (`/`, `/progression`, `/admin/users`, `/referent/suivi`), sur « Page
          introuvable » et sur `/non-membre` (avant la zone : 2 sur une page de l'app).
    - [ ] **Page introuvable** (`/une-page-qui-nexiste-pas`, connecté) : écran plein sur fond du tableau de bord, « 404 »
          en gris, titre « Page introuvable », phrase d'explication, bouton arrondi « Retour au tableau de bord » vers
          `/`. Mêmes position, tailles et couleurs qu'avant.
    - [ ] **Non-membre** (`/non-membre`) : même écran plein, titre « Accès réservé aux membres de la plateforme »,
          explication, bouton « Se déconnecter ». Mêmes position, tailles et couleurs qu'avant.
    - [ ] **Erreur en plein écran** (arrêter la base, recharger une page : l'erreur vient du layout, §6 « Page en
          erreur ») : « Une erreur est survenue », « Réessayer », sur fond du tableau de bord, **sans** barre latérale ;
          une fois la base relancée, « Réessayer » recharge la page.
    - [ ] **Erreur dans une page** (ajouter `throw new Error("test")` au début de `progression/page.tsx`) : le message
          s'affiche **dans la zone de contenu**, barre latérale conservée ; « Réessayer » recharge ; retirer la ligne.
    - [ ] La barre latérale et la zone de contenu gardent leurs dimensions : pas de double barre de défilement, la zone
          de contenu défile seule, le menu reste fixe, à toutes les largeurs.
  - [ ] **(après)** **Boutons « Nouveau » (admin)** — **F**, puis **D** pour les trois pages
    - [ ] `/admin/formations` : « Nouvelle formation » (icône « + » à droite), `/admin/etapes` : « Nouvelle Étape »,
          `/admin/etapes/<id>` : « Ajouter un objectif » (au-dessus de la liste d'objectifs). **Les trois boutons ont le
          même aspect** : même forme arrondie, même hauteur, même vert foncé, même vert plus clair au survol, texte blanc.
    - [ ] Chaque bouton ouvre toujours son formulaire **vide** (§6 « Modales d'admin ») ; au clavier, Tab le met au point
          et un anneau de focus s'affiche.
    - [ ] « Enregistrer l'écusson » (`/admin/etapes/<id>`) et « Gérer les assignations » (`/admin/assignations`) ne
          changent pas (zone 7d).
  - [ ] **États vides des pages d'admin** — aucun écran ne permet de les produire à la main (l'admin est toujours dans la
        liste des utilisateurs, aucune Étape ne se supprime, la grille d'assignations ne contient que des Étapes 2) :
        **prouvés par des tests de rendu** (`npm test`), pas par une manipulation. À la main, vérifier seulement que les
        listes **non vides** s'affichent comme avant : cartes de `/admin/users` et de `/admin/etapes` à moins de 640 px
        (un clic sur une carte ouvre la fenêtre de modification, « Gérer » ouvre la fiche), grille de
        `/admin/assignations` (« Référents assignés », « Aucun référent assigné » sur une étape sans référent).
  - [ ] **(après)** **Titre du tableau de bord référent quand il n'affiche qu'un message** (zone 2, `<h1>`)
    - [ ] **C** clique « Justifications à valider » (adresse `/referent/dashboard` sans `etapeId`) : le titre « Dashboard
          Référent » s'affiche, avec le message « Veuillez sélectionner une étape dans le menu de gauche pour commencer. »
          dans un cadre en pointillés dessous (avant la zone : le message seul, centré, sans titre).
    - [ ] **B** ouvre `/referent/dashboard?etapeId=<une étape qu'il ne suit pas>` : le titre s'affiche avec « Vous ne suivez
          pas cette étape. ». Même résultat avec un `etapeId` inventé.
    - [ ] Sur ces deux écrans, **un seul `<h1>`** dans la page ; il est le même que celui du tableau de bord complet. Sous
          768 px il est masqué à l'écran (un lecteur d'écran le lit), à partir de 768 px il est visible.
    - [ ] **B** sur `/referent/dashboard?etapeId=<étape suivie>` (tableau de bord complet) : titre, description, tuiles,
          onglets et listes identiques à avant.
  - [ ] **Ce qui change à l'écran dans cette zone (tout le reste doit être identique)** : (1) le titre « Dashboard
        Référent » apparaît quand la page n'affiche qu'un message, et ce message passe dans un cadre en pointillés sous le
        titre (il était centré dans la page, sans titre) ; (2) les trois boutons « Nouveau » ont le même style
        (« Nouvelle Étape » passe du jaune au vert foncé ; « Ajouter un objectif » passe d'un rectangle à bords peu
        arrondis, icône à gauche, texte de 13 px en gras, à la forme arrondie des deux autres, icône à droite, texte de
        14 px, un peu plus haut ; l'anneau de focus de « Nouvelle formation » passe du vert succès `rgb(27,196,125)` au
        vert foncé `rgb(47,74,53)` des deux autres, conséquence de l'uniformisation, accepté par le mainteneur le
        08/12/2026) ; (3) les trois listes d'admin ont un état vide (invisible à la main) ; (4) une page n'a plus qu'une
        balise `<main>` (invisible).

- [ ] **Zone 7b (03/12/2026)** — services découpés, aucune règle ne change : une passe légère, le filet de tests couvre
      le détail.
  - [ ] **Fil de discussion** (chef puis référent, ou chef puis Commission pour une Étape 3) : le chef envoie un message
        avec une image en pièce jointe, la pièce s'affiche dans le fil ; le référent la voit, répond (l'objectif passe en
        « précision demandée ») ; le chef répond (l'objectif repasse « à évaluer »). Un fichier refusé (type ou taille)
        affiche le message de refus et ne laisse rien dans le fil.
  - [ ] **Valider / revenir sur la validation** (référent ou Commission) : « Valider » ajoute le message
        « ✓ … » au fil, passe l'objectif en « validé » et prévient le chef ; « Revenir sur la validation » le remet « à
        évaluer » avec le message « ↺ Validation annulée », sauf si l'étape est déjà validée pour ce chef (refus
        affiché). Un référent non assigné, ou qui évalue son propre travail, reçoit le même refus qu'avant.
  - [ ] **Soumettre** (chef) : une réalisation avec fichier, puis une compétence d'Étape 2 (auto-validée, sans
        notification) et une compétence d'Étape 3 (soumise à évaluation) ; « Retirer ma soumission » dans le fil retire le
        message et la notification chez l'évaluateur ; « Annuler la validation » d'une compétence auto-validée la remet en
        brouillon.
  - [ ] **Valider une étape** : `/referent/revision` (Étape 2) et `/coordination/dossier` (Étape 3), le chef reçoit sa
        notification ; un Jalon se valide depuis « Mon Progrès » (déblocage inchangé). Une étape déjà validée refuse une
        seconde validation.
  - [ ] **Progression plateforme** (`/profil`, écriture activée) : cocher puis décocher des étapes déclare la progression
        sur la plateforme ; une étape décochée disparaît de l'app seulement si elle venait de la plateforme ; plateforme
        injoignable : le message d'erreur s'affiche à côté du bouton (la cause est dans le journal du serveur).
  - [ ] **Suivi** (`/referent/suivi`, `/commission/suivi`, `/coordination/suivi`) : les trois files (à évaluer, en
        attente du chef, à valider) s'affichent avec leurs jours d'attente et leurs liens ; « Écussons à remettre » :
        marquer remis dans une nouvelle remise puis dans une remise existante, retirer un écusson, supprimer une remise.
  - [ ] **Analyse** (journal, KPI, par groupe) : changer la période, l'étape et le référent filtre le journal et les
        graphiques ; l'export CSV reste identique.
  - [ ] **Icône d'étape** (`/admin/etapes`) : téléverser un PNG sur une étape l'affiche ; un fichier qui n'est pas un PNG
        est refusé avec son message.

- [ ] **Zone 7a (02/12/2026)** :
  - [ ] **Journal des validations** (`/commission/suivi` ou `/coordination/suivi`, section d'analyse) : se mettre sur la
        page 2, taper dans la recherche : la liste revient à la page 1 ; même chose en changeant le filtre
        Tout / Réalisations / Étapes ; « Export CSV » télécharge toujours le fichier.
  - [ ] **Fil de discussion** : entre deux messages de jours différents, la pastille de la date s'affiche (une seule
        fois par jour, y compris avant le tout premier message).
  - [ ] **Lien profond du référent** : cliquer sur une notification qui mène à `/referent/dashboard?…&justification=…` ouvre la
        fenêtre de la justification ; si elle est « en attente du chef », l'onglet « En attente du chef » est
        sélectionné ; fermer la fenêtre ne la rouvre pas. Idem sur `/commission/evaluations?justification=…` et
        `/coordination/validations?justification=…` : les trois pages montent le même composant.
  - [ ] **Barre latérale** (chaque rôle) : les entrées s'affichent, la sélection suit la page, le mode compact (icônes
        seules) fonctionne ; la section « Étapes suivies » du sélecteur d'espace s'ouvre (détail : zone 7c).
  - [ ] **Formation** : `/formation` (chef) et `/admin/formations` affichent les mêmes cartes qu'avant ; créer, modifier
        et supprimer une carte fonctionne toujours.
  - [ ] **Première connexion** d'un compte neuf : la ligne est créée et la page s'affiche (le chemin normal ; la
        course entre deux requêtes n'est prouvée que par les tests).

- [ ] **Droits par rôle** : pour chaque espace (`/admin`, `/commission`, `/coordination`,
      `/referent`), un rôle non autorisé est renvoyé vers `/` sans jamais voir le contenu.
- [ ] **Lecture seule d'une Étape 2** : la Commission et la Coordination lisent le fil, ses fichiers joints et
      le dossier d'une Étape 2 sans assignation, sans jamais pouvoir écrire, évaluer ni valider (§2.5).
- [ ] **Erreurs d'action** : chaque action en échec affiche un message à côté de l'action, jamais
      une page blanche ni une erreur seulement dans la console.
- [ ] **Confirmations** : toute suppression passe par `ConfirmPopover`, jamais par une boîte de
      dialogue du navigateur.
- [ ] **Modales d'admin** (zone 2 ; utilisateurs, étapes, formations, objectifs, assignations) :
  - [ ] ouvrir la ligne A, fermer, ouvrir la ligne B : le formulaire montre les valeurs de B, jamais
        celles de A ;
  - [ ] ouvrir A, modifier un champ, « Annuler », rouvrir A : les valeurs d'origine de A reviennent,
        pas ce qui avait été tapé ;
  - [ ] après une modification, « Nouvelle formation » / « Nouvelle Étape » / « Ajouter un objectif »
        ouvre un formulaire **vide** (la création d'étape propose une ligne d'objectif vide) ;
  - [ ] un message d'erreur affiché dans la modale ne réapparaît pas à la réouverture ;
  - [ ] la modale s'anime à l'ouverture **et** à la fermeture, et son titre reste « Modifier… » pendant
        l'animation de fermeture (il ne passe pas à « Créer… ») ;
  - [ ] étape : l'onglet « Informations » est sélectionné à chaque ouverture et l'icône choisie
        auparavant n'est pas conservée ;
  - [ ] assignations : cocher un référent, fermer, rouvrir la même étape : les cases reflètent
        l'état enregistré.
- [ ] **Fraîcheur des écrans** (zone 5, ADR-0007) :
  - [ ] **Écrans de celui qui agit** : après une écriture, chaque écran qui en montre le résultat est juste
        dès qu'on l'ouvre, sans passer par une version périmée. Exemple : un référent valide B2 depuis
        `/referent/dashboard`, puis ouvre « Suivi » qu'il avait visité deux minutes plus tôt : « En attente »
        ne contient plus B2 (ADR-0007, décision 1 ; les seize écritures sont dans son tableau) ;
  - [ ] **Écrans des autres** (cas 24) : un référent est sur `/referent/dashboard`, un chef soumet une
        justification : rien ne bouge seul ; à la navigation suivante, la justification est là ;
  - [ ] **Fil de discussion** (cas 23) : la modale de B2 est ouverte chez le chef, le référent écrit puis
        valide : le message, puis « fil clôturé », apparaissent en quelques secondes sans que le chef touche
        à rien ; fermer la modale arrête les requêtes (onglet Réseau). Envoyer un message ne paraît pas
        plus lent qu'avant : la barre latérale est maintenant revalidée à chaque envoi ;
  - [ ] **Navigation entre pages** : chaque arrivée sur une page, **première visite comprise**, s'affiche puis se
        corrige seule en environ une seconde (une requête de rafraîchissement apparaît dans l'onglet Réseau), sans
        bandeau ni scintillement, sur toutes les pages de l'app (y compris « Remonter un bug »). Rien ne se rafraîchit
        au chargement complet de la page. Passer d'une étape du menu référent à une autre (`?etapeId=A`, puis `B`)
        rafraîchit aussi ;
  - [ ] **Lien profond après une visite** : visiter `/`, aller sur une autre page, puis ouvrir une notification qui
        mène à `/?justification=…` : la fenêtre de la justification reste ouverte, l'étape et le sous-onglet visés
        restent sélectionnés, et l'adresse est nettoyée (le nettoyage déclenche un rafraîchissement, qui ne
        doit rien remettre à zéro) ;
  - [ ] **Accueil** (ligne 10) : terminer l'accueil en déclarant des étapes met à jour `/progression` et
        `/profil` ; passer l'accueil le ferme sans rechargement ;
  - [ ] **Étape créée ou renommée par l'admin** (ligne 14) : elle apparaît dans le menu « Étapes suivies »
        de la barre latérale sans recharger la page ;
  - [ ] **Compteur et liste** (cas 25, ADR-0007 décision 4 ; constaté en défaut le 01/12/2026 : liste 11, compteur 10,
        corrigé et revérifié conforme le même jour) : le compteur « Évaluations » de la barre latérale et la liste de
        `/commission/evaluations` affichent le même nombre dès la **première** visite de la page. Pas à pas :
    1. avec le compte Commission, recharger l'app complètement (F5), puis rester sur l'accueil (la chemise) ;
    2. avec un compte chef, soumettre une réalisation d'Étape 3 ;
    3. avec le compte Commission, **sans recharger ni passer par une autre page**, cliquer « Évaluations » dans la barre
       latérale ;
    4. attendre environ une seconde : le compteur de la barre latérale égale le nombre de lignes de la liste (au moment
       du clic, le compteur peut encore être l'ancien : c'est le rafraîchissement qui le corrige) ;
    5. recommencer sur « Validations » avec le compte Coordination (une étape d'Étape 3 complète).
- [ ] **États vides** : chaque liste vide affiche un texte explicite.
- [ ] **Titres de page** (zone 2) : chaque page a un titre de même taille et de même style (tableau de
      bord du chef, progression, formation, profil, remonter un bug, suivi, dashboards référent /
      commission / coordination, les quatre listes, la fiche d'une étape et le tableau de bord de
      `/admin`). Sur téléphone,
      le titre du tableau de bord du chef et celui des dashboards référent restent masqués à l'écran
      (un lecteur d'écran les lit encore).
- [ ] **Page en erreur** (zone 2) : une erreur levée par le chargement d'**une page** affiche « Une
      erreur est survenue » **dans la zone de contenu, barre latérale conservée**, et « Réessayer »
      recharge la page. Pour la provoquer : ajouter `throw new Error("test")` au début d'une page
      (par exemple `progression/page.tsx`), l'ouvrir, puis retirer la ligne et cliquer sur
      « Réessayer ». **Arrêter la base de données ne teste pas ce cas** : la session est lue par le
      layout, donc l'erreur s'affiche alors en plein écran, sans barre latérale (comportement
      attendu, `src/app/error.tsx`).
- [ ] **Mobile** : les pages principales (tableau de bord, progression, suivi, discussion) sont
      utilisables sur téléphone.
- [ ] **Notifications** : chaque validation, refus et demande de précision produit la notification
      attendue chez le bon destinataire.
- [ ] **Notification et email partent ensemble** (zone 3, ADR-0006), pour les six évènements : justification
      soumise, dossier prêt à valider, message du chef, message d'un évaluateur, objectif validé, étape
      validée. Un email par évènement et par destinataire, jamais de résumé ; les emails d'une même
      justification s'enchaînent dans le même fil de la boîte mail.
- [ ] **Une panne de notification ne fait plus échouer l'action** (zone 3, ADR-0006) : pour essayer,
      arrêter la base juste après l'enregistrement est impraticable à la main ; à la place, vérifier dans
      les journaux du serveur qu'aucune ligne « Notification impossible (…) » n'apparaît en usage normal,
      et qu'un message du chef n'est jamais posté deux fois après un « Erreur serveur ».
- [ ] **Emails** : les emails de notification partent si `SMTP_HOST` et `EMAIL_FROM` sont
      configurés, et leur absence ne casse rien. **En local, `SMTP_HOST` est vide : aucun email ne part**, la case se
      vérifie en ligne.
- [ ] **Fichiers** : un fichier téléversé reste accessible après redémarrage (volume monté sur
      `/app/uploads`).
- [ ] **Synchronisation plateforme** : la progression déclarée dans l'app remonte sur le profil
      WordPress, et inversement (`docs/sync-progression-plateforme.md`).
- [ ] **Revue finale (15/12/2026) — corrections de la phase 3, à constater à la main** (chacune a été prouvée par un test, ou
      rejouée à l'écran avec Playwright en bloquant ou en falsifiant la réponse du serveur ; le jugement reste le tien) :
  - [ ] **« Annuler » n'envoie rien** (trouvé en rejeu, ancien défaut) : dans une fenêtre à formulaire (`FormModal` :
        « Modifier l'Étape », « Remise d'écussons », utilisateurs, formations, objectifs), modifier un champ puis cliquer
        « Annuler » **ferme sans enregistrer**. Avant, le bouton était un bouton d'envoi : la mise à jour partait. Les boutons
        « Enregistrer » / « Mettre à jour » / « Marquer … comme remis » envoient toujours.
  - [ ] **Remise d'écussons** (M4) : taper un nom, fermer par « Annuler » (ou Échap), rouvrir : le nom, la date et le mode sont
        remis à zéro (la remise précédente ne reste pas pré-remplie).
  - [ ] **Valider une justification (M1, serveur)** : un évaluateur ne peut plus valider une justification que le chef a retirée
        (`BROUILLON`) ni repasser en « validée » une compétence auto-validée de l'Étape 2 ; il n'écrit plus dans le fil d'une
        justification retirée. Message : « Cette réalisation n'est pas soumise » (ou « Cette compétence … »). Cas de l'écran : le
        chef retire sa soumission pendant que le référent a le fil ouvert, le référent clique « Valider » : il lit ce message.
        Valider une justification en attente (soumise ou « précision demandée ») marche comme avant.
  - [ ] **Appel d'action rejeté (M2)** : si le réseau coupe pendant « Valider l'étape », « Enregistrer l'écusson » ou une
        case d'assignation, l'écran affiche la page « Une erreur est survenue » avec « Réessayer », au lieu d'un bouton qui
        tourne indéfiniment ou d'une case cochée à tort (essayer : onglet Réseau des outils du navigateur, « Hors connexion »). Dans la fenêtre des assignations, **pendant un appel toutes les cases se grisent** (avant : seule la case touchée) et un clic sur un autre référent est ignoré le temps de la réponse.
  - [ ] **« Passer » l'accueil (M3)** : si l'enregistrement échoue (base arrêtée), la fenêtre reste ouverte et affiche
        l'erreur ; avant, elle se fermait et l'accueil revenait à la connexion suivante.
  - [ ] **Panne de WordPress (M7)** : les journaux du serveur portent « Lecture de la session WordPress impossible… » quand la
        plateforme ne répond pas ; la personne est renvoyée vers la connexion comme avant.
