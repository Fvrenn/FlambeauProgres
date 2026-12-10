# Améliorations d'ergonomie à envisager

Deux gênes relevées pendant la passe manuelle de la sous-zone 7b (08/12/2026). **Rien n'est décidé ni fait** : ce sont
des changements d'écran, pas du refacto, à reprendre **après** le refacto qualité (la zone 7 retouche encore ces écrans).
Aucune n'est une régression : les deux comportements sont identiques à ceux d'avant la 7b (comparaison avec `6f8db36^`).

- [ ] **1. Le brouillon d'une réalisation retirée ne montre pas l'ancienne pièce jointe**
- [ ] **2. « Revenir sur la validation » est difficile à retrouver pour un dossier incomplet**

Plus bas, la section « Défauts à corriger juste après la mise en ligne » (sept défauts repérés à la sous-zone 7d, **à
corriger, décidé le 10/12/2026**) :

- [ ] **D1. Le tri d'un tableau d'admin ne porte que sur la page affichée**
- [ ] **D2. La recherche d'un tableau d'admin lit des champs que l'écran n'affiche pas**
- [ ] **D3. « Total N items » ne suit pas la recherche**
- [ ] **D4. Trier « UTILISATEUR » ou « OBJECTIFS » ne trie rien**
- [ ] **D5. « Annuler » dans la fenêtre d'accueil ne remet pas la sélection à zéro**
- [ ] **D6. La pagination de « En attente » n'a pas l'aspect vert des autres tableaux**
- [ ] **D7. Erreur d'hydratation sur « À remettre » pour qui gère les remises**

---

## 1. Le brouillon d'une réalisation retirée ne montre pas l'ancienne pièce jointe

**Constat.** Le chef soumet une réalisation avec un texte et une pièce jointe, puis la retire (« Retirer ma soumission »).
La réalisation repasse en brouillon : le texte est conservé, la pièce jointe n'apparaît plus. Pour renvoyer, le chef doit
redéposer un fichier sans voir l'ancien. Au renvoi, le fil montre l'ancien message avec son fichier, « ↺ Soumission retirée
par le chef », puis le nouveau message avec le nouveau fichier ; l'évaluateur voit les deux pièces.

**Pourquoi c'est ainsi.**
- La pièce jointe appartient au **message**, pas à la justification : `Fichier.messageId` est unique, et la justification ne
  porte que `contenu`.
- Retirer une soumission ajoute un message système et remet le statut à `BROUILLON` ; **aucun message ni fichier n'est
  supprimé**.
- Un brouillon rouvre le formulaire de `JustificationModal`, qui ne lit que `contenu` ; son champ de fichier est un état
  local qui repart à vide, et le fil (où l'ancien fichier existe toujours) est masqué tant que le statut est `BROUILLON`.
- La modale exige un fichier pour une réalisation ; le service, lui, accepte une description seule.

**Pistes** (à trancher).
- Montrer dans le brouillon le nom (ou l'aperçu) du dernier fichier déposé. Le garder au renvoi demande de rattacher un
  fichier existant à un nouveau message, ce que `Fichier.messageId` unique ne permet pas tel quel : copier le fichier, ou
  écrire le message sans fichier.
- Montrer le fil en lecture seule sous le brouillon, sans toucher au fichier.
- Ne rien changer au code et le dire au chef sous le champ de fichier.

**À décider.** Si l'ancien fichier doit rester visible de l'évaluateur après un retrait (aujourd'hui oui : le fil garde tout).

**Où.** `src/app/(app)/(dashboard)/_component/contentAction/panels/JustificationModal.tsx` (`showThread`, `selectedFile`),
`src/services/annulation-justification.service.ts`, `prisma/schema.prisma` (`Fichier`, `Message`).

---

## 2. « Revenir sur la validation » est difficile à retrouver pour un dossier incomplet

**Constat.** Le bouton « Revenir sur la validation » vit dans le fil d'une réalisation validée (`DiscussionThread`). Un
référent le voit **juste après avoir validé**, tant que la fenêtre reste ouverte. Une fois la fenêtre fermée, la
réalisation sort des onglets « À valider » et « En attente du chef » du tableau de bord : pour un dossier **complet**, la
liste « À réviser » mène à la page de révision, où chaque objectif a un bouton « Ouvrir la discussion » ; pour un dossier
**incomplet**, le référent n'a pas de chemin simple pour retrouver une réalisation validée.

**Les chemins qui existent.**
- Après la validation, fenêtre encore ouverte.
- « Voir son étape » dans l'en-tête de la fenêtre d'une autre justification du même chef, encore à traiter : cela mène à
  la page de révision, qui liste **tous** les objectifs de l'étape avec leur statut.
- L'onglet « À réviser » (dossiers complets seulement).
- Le journal d'analyse (`/commission/suivi`, `/coordination/suivi`), dont les lignes de réalisation ouvrent le fil : **la
  Commission et la Coordination seulement**, pas le référent.

**Ce qui manque.** Un référent dont toutes les justifications du chef sont validées, sans que le dossier soit complet, n'a
rien à ouvrir. Dès que l'étape du chef est validée, le retour en arrière est de toute façon refusé
(`MESSAGE_RETOUR_EN_ARRIERE_REFUSE`) et le bouton disparaît (`etapeValidee`) : seul le cas « étape pas encore validée »
compte.

**Pistes** (à trancher).
- Un onglet « Validées » (lecture) dans le tableau de bord du référent, limité aux étapes pas encore validées pour le chef.
- Une quatrième file « validées » dans `/referent/suivi`.
- Un accès à la page de révision depuis une fiche du chef, sans passer par une justification à traiter.

**Contraintes à garder.** Une nouvelle liste construit ses droits avec `buildJustificationAvecDroits` (le composant
n'interprète jamais un rôle, `GUIDE-CODE-PROPRE.md` §3.4), et l'ouverture en lecture ne donne jamais le droit d'agir
(`peutOuvrir` n'est pas `peutValider`).

**Où.** `src/components/discussion/DiscussionThread.tsx` (le bouton), `src/components/application/referent/`
(`ReferentDashboardClient`, `RevisionClient`, `DossiersAValiderList`), `src/services/referent.service.ts` (`getDashboard`,
`getJustificationSuivie`), `src/lib/espaces-suivi.ts` (`lienDiscussion`, `lienDossier`).

---

## Défauts à corriger juste après la mise en ligne

Sept défauts repérés pendant la sous-zone 7d (09/12/2026). **Le mainteneur a décidé, le 10/12/2026, de les corriger juste
après la mise en ligne**, pas avant : le refacto qualité ne change aucun comportement visible (règle 1, `docs/refacto-qualite.md`),
et chacun est un changement d'écran. Ils étaient déjà à l'écran avant la 7d (les cases ont été écrites d'après l'écran
d'avant la zone ; l'erreur d'hydratation a en plus été vérifiée sur `HEAD`) ; la 7d les a **gardés tels quels** et les a
écrits en cases « défaut repéré (gardé) » dans `docs/fonctionnalites.md` §6, « Zone 7d », pour qu'on ne les prenne ni pour
des régressions ni pour des corrections.

**Quand on en corrige un** : (1) écrire d'abord le test de la bonne règle ; (2) retourner la case de `fonctionnalites.md`
de « défaut repéré (gardé) » à « comportement voulu », avec le nouvel énoncé ; (3) retirer les mots « comme l'écran d'origine »
du test qui verrouillait l'ancien comportement.

### D1. Le tri d'un tableau d'admin ne porte que sur la page affichée

**Écran.** Tout tableau d'`AdminDataTable` : `/admin/users`, `/admin/etapes`, `/admin/etapes/<id>` (objectifs de l'étape),
et les tableaux cliquables du dashboard référent (`JustificationsPanel`, `DossiersAValiderList`).

**Constat.** Sur `/admin/etapes` (26 lignes, 3 pages), trier « NOM » reclasse **les 10 mêmes lignes** de la page 1
(Animation … Leader) : il ne ramène pas les 10 premiers noms de la liste. Sur la fiche d'une étape de 9 objectifs, trier
« CODE » en décroissant montre B5, B4, B3, B2, B1 en page 1, pas B9 à B5.

**Cause.** `AdminDataTable` filtre, **découpe la page (`slice`)**, puis trie la page découpée : l'ordre des opérations est
filtre → page → tri.

**Piste.** Filtre → tri → page, dans `AdminDataTable` seul. Deux points à décider en même temps : le tri compare les textes
**caractère par caractère** (« B10 » vient avant « B2 », verrouillé par `tableau.test.ts`), ce qui deviendra visible sur toute
la liste ; et faut-il revenir à la page 1 au clic sur un en-tête ?

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Tableau d'admin (`AdminDataTable`) » : « **Défaut repéré (gardé) — le tri ne
porte que sur la page affichée.** »

**Où.** `src/components/admin/AdminDataTable.tsx` (`slice` avant `trierParColonne`), `src/lib/tableau.ts`
(`trierParColonne`), `src/lib/tableau.test.ts` (« compare les textes caractère par caractère (B10 avant B2) »).

### D2. La recherche d'un tableau d'admin lit des champs que l'écran n'affiche pas

**Écran.** Le champ « Rechercher… » de chaque tableau d'`AdminDataTable` (mêmes écrans qu'en D1).

**Constat.** Sur `/admin/etapes`, taper `etape_3a` (début d'un identifiant interne) ramène les étapes « Expert … », alors
qu'aucune colonne n'affiche cet identifiant.

**Cause.** `filtrerParTexte` cherche dans **toutes les valeurs de la ligne** (`Object.values`, chacune convertie en texte),
affichées ou non : identifiant, adresse de l'image, dates.

**Piste.** Chaque page donne la liste des champs qu'on cherche (pour `/admin/users` : nom, adresse, groupe, rôle). On ne peut
pas se contenter des clés de colonnes : la colonne « UTILISATEUR » (`user`) n'est pas un champ, la recherche par nom y
disparaîtrait. À décider : chercher dans ce que l'écran **affiche** (« En attente », le journal, filtrent déjà ainsi).

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Tableau d'admin » : « **Défaut repéré (gardé) — la recherche lit aussi des
champs que l'écran n'affiche pas.** »

**Où.** `src/lib/tableau.ts` (`filtrerParTexte`), `src/components/admin/AdminDataTable.tsx`, `src/lib/tableau.test.ts`
(« cherche aussi dans les champs que l'écran n'affiche pas, comme l'écran d'origine »).

### D3. « Total N items » ne suit pas la recherche

**Écran.** Le bas de chaque tableau d'`AdminDataTable`, à droite (masqué sous 640 px).

**Constat.** Sur `/admin/etapes`, taper `zzzz` vide le tableau (« Aucune donnée trouvée », pagination « 1 ») mais le bas
affiche toujours « Total 26 items ». Le mot « items » est en anglais, sans singulier.

**Cause.** Le compteur écrit `data.length` (la liste complète), pas la longueur de la liste filtrée.

**Piste.** Afficher le nombre de lignes **filtrées**, en français et au singulier quand il y en a une (« 1 ligne »). Le
filtre « Groupe » de `/admin/users`, lui, réduit `data` en amont : « Total 1 items » pour COLMAR est déjà juste.

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Tableau d'admin » : « **Défaut repéré (gardé) — « Total N items » ne suit pas
la recherche** : `zzzz` laisse « Total 26 items ». »

**Où.** `src/components/admin/AdminDataTable.tsx` (`Total {data.length} items`).

### D4. Trier « UTILISATEUR » ou « OBJECTIFS » ne trie rien

**Écran.** `/admin/users`, colonne « UTILISATEUR » ; `/admin/etapes`, colonne « OBJECTIFS ».

**Constat.** Le clic affiche la flèche de tri mais les lignes retrouvent l'ordre d'origine du serveur (pour « UTILISATEUR »,
la liste est alors à l'envers de l'ordre par défaut, qui est celui de l'identifiant).

**Cause.** `trierParColonne` lit `ligne[clé de la colonne]` ; aucun champ de la ligne ne s'appelle `user` ni `objectifs`
(la première cellule est composée ; le compte d'objectifs est `etape._count.objectifs`). Les deux valeurs comparées sont
`undefined`, donc égales.

**Piste.** À trancher : retirer `sortable` des deux colonnes (le plus simple, et honnête), ou donner à chaque colonne la
valeur sur laquelle trier (le nom de l'utilisateur ; `_count.objectifs`).

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Tableau d'admin » : « **Défaut repéré (gardé) — certaines colonnes triables
ne trient rien.** »

**Où.** `src/app/(app)/admin/users/ClientPage.tsx` (`key: "user"`), `src/app/(app)/admin/etapes/ClientPage.tsx`
(`key: "objectifs"`), `src/lib/tableau.ts`, `src/lib/tableau.test.ts` (« ne trie rien sur une colonne qui n'est pas un champ
de la ligne, comme l'écran d'origine »).

### D5. « Annuler » dans la fenêtre d'accueil ne remet pas la sélection à zéro

**Écran.** `/profil`, bouton « Modifier » à côté du groupe : fenêtre « Compléter mon profil » (pas 1/2, « Étapes déjà
obtenues »).

**Constat.** Cocher « Santé », cliquer « Annuler », rouvrir : la fenêtre est revenue au pas 1/2, mais « Santé » est **encore
cochée**, comme si elle était enregistrée. Recharger la page remet l'état enregistré. Le code laisse aussi le groupe choisi
au pas 2 (non constaté à l'écran).

**Cause.** `fermer` remet `pas` et `erreur` à zéro, jamais `selection` ni `groupe` ; la fenêtre reste montée dans
`ProfilForm` entre deux ouvertures, donc son état survit.

**Piste.** Le modèle du guide (§5, « Formulaires ») : `useOuvertureModal` et `key={modale.cle}` donnent une fenêtre neuve à
chaque ouverture, sans effet de réinitialisation. À vérifier : après « Enregistrer », la fenêtre rouverte montre l'état
enregistré (l'`etat` rafraîchi par `router.refresh()`).

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Fenêtre d'accueil (`AccueilModal`) » : « **Défaut repéré (gardé) —
« Annuler » ne remet pas la sélection à zéro.** »

**Où.** `src/components/application/accueil/AccueilModal.tsx` (`fermer`), `src/app/(app)/(compte)/profil/_components/ProfilForm.tsx`
(le montage), `src/components/ui/useOuvertureModal.ts`.

### D6. La pagination de « En attente » n'a pas l'aspect vert des autres tableaux

**Écran.** `/commission/suivi` et `/coordination/suivi`, onglet « En attente », section « Détail » (15 lignes par page : la
pagination apparaît dès 16 lignes).

**Constat.** La pagination garde l'aspect par défaut de HeroUI ; celle de `/admin/*` et du journal des validations a le
curseur vert foncé. Deux aspects pour la même chose (le guide §4 : « toutes les pages se ressemblent »).

**Cause.** `TableauEnAttente` pose `<Pagination isCompact showControls>` sans `classNames={CLASSES_PAGINATION}`.

**Piste.** Passer `classNames={CLASSES_PAGINATION}` (déjà partagé par `AdminDataTable` et `JournalTable` depuis la 7d) : une
ligne. À confirmer par le mainteneur : c'est un changement d'écran.

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Suivi — « En attente » » : « 15 lignes par page ; avec 16 lignes, la
pagination apparaît (celle de HeroUI sans les classes des tableaux d'admin : **autre aspect** que dans `/admin/*` et le
journal) ».

**Où.** `src/components/suivi/TableauEnAttente.tsx`, `src/components/ui/table-classes.ts` (`CLASSES_PAGINATION`).

### D7. Erreur d'hydratation sur « À remettre » pour qui gère les remises

**Écran.** `/commission/suivi?onglet=a-remettre` et `/coordination/suivi?onglet=a-remettre`, **chargés directement**
(rechargement ou lien), avec un compte qui gère les remises (administrateur, coordinateur national : tableau à cases).

**Constat.** Une erreur d'hydratation s'écrit dans la console (`data-key` aléatoire de la colonne des cases de HeroUI). Sans
effet visible constaté ; absente pour la Commission (pas de cases). **Elle existait avant la 7d** : vérifiée en remettant
l'ancienne version d'`ARemettre` le temps d'un essai.

**Cause.** `ARemettre` rend `<Table selectionMode="multiple">` ; la clé de la colonne des cases est tirée au hasard, donc
différente sur le serveur et dans le navigateur.

**Piste** (à vérifier) : une version de HeroUI qui règle la clé ; sinon rendre ce tableau sans passer par le serveur
(`next/dynamic` avec `ssr: false`, à vérifier dans la doc de Next installée).

**Case.** `fonctionnalites.md` §6 « Zone 7d », « Suivi — « À remettre » » : « **Avertissement connu (gardé)** : charger
directement `/commission/suivi?onglet=a-remettre` avec F ou E… ».

**Où.** `src/components/suivi/ARemettre.tsx` (`selectionMode`), la version de `@heroui/react` du `package.json`.
