---
status: accepted
---

# « Badge » disparaît : le type d'étape devient ETAPE2 / ETAPE3, l'objet remis devient ECUSSON

Le mot « badge » recouvrait deux concepts différents — le **type d'étape** qu'on gagne en validant
des objectifs (`TypeEtape.BADGE`) et l'**objet physique** qu'on coud sur la chemise et qu'on remet
en cérémonie (`RemiseBadges`, `GrilleBadges`) — et il n'appartient pas au vocabulaire du livret.
Nous le remplaçons par deux mots distincts : `TypeEtape` devient `JALON | ETAPE2 | ETAPE3`, et
l'objet remis devient l'**écusson**.

## Pourquoi deux valeurs plutôt qu'une

`BADGE` étiquetait indifféremment les spécialités (niveau 2) et les profils Formateur, Leader et
Expert (niveau 3). Le code devait donc épeler le niveau à côté du type, à sept endroits :

```
roles.ts                       type === "BADGE" && !estNiveauEtape3(niveau)      → « Étape 2 »
FILTRE_ETAPES_PAR_ASSIGNATION  { type: "BADGE", niveau: { lt: 3 } }               → « Étape 2 »
FILTRE_ETAPES_NIVEAU_3         { type: "BADGE", niveau: { gte: 3 } }              → « Étape 3 »
parcours.ts                    niveau === NIVEAU_SPECIALITES && type === "BADGE"
contentChemise.tsx             etape.type === "BADGE" && etape.niveau === …
```

Avec `ETAPE2` et `ETAPE3`, chacune de ces conditions composées devient un test d'égalité.
L'état « `ETAPE2` au niveau 3 » n'est pas pour autant impossible : `type` et `niveau` restent deux
colonnes indépendantes, et la base l'accepterait. Ce qui l'empêche aujourd'hui, c'est que plus aucun
écran ne peut le créer : l'admin n'expose ni `type` ni `niveau`, seuls le seed et les migrations les
écrivent. Une contrainte `CHECK` en base le rendrait vraiment impossible ; **elle a été examinée et
refusée le 02/12/2026** (aucun écran ne crée d'étape, la version de MySQL en production est inconnue et un `CHECK`
y serait ignoré sans erreur avant la 8.0.16 : le coût dépasse le risque, voir la zone 7 de
`docs/refacto-qualite.md`). `niveau` reste nécessaire : il porte l'ordre des Jalons (0, 1, 3) et le
calcul de déblocage du parcours.

Les Jalons ne bougent pas : Allume-feu (niveau 0), Découvrir (niveau 1) et **Servir (niveau 3)**
restent `JALON`. Un Jalon de niveau 3 est donc normal, et `type` et `niveau` restent orthogonaux.

Autres mots écartés : `BREVET` et `EPREUVE` (pas le vocabulaire de la fédération), `SPECIALITE`
(trop étroit — Formateur et Leader n'en sont pas), `INSIGNE` (générique, mais « écusson » est le
mot employé).

## Ce que le renommage touche

342 occurrences dans 74 fichiers. **Quatre fichiers sont à laisser tels quels** : ils emploient le
composant d'interface `Badge` de HeroUI, qui n'est pas du vocabulaire métier
(`NotificationDrawer.tsx`, `admin/dashboard/page.tsx`, `admin/users/ClientPage.tsx`,
`JournalTable.tsx`). `GrilleBadges.tsx` figurait à tort dans cette liste (il n'importe que `Tooltip`
de HeroUI) : son « badge » est l'écusson d'une étape, tout le fichier est renommé
`GrilleEcussons.tsx`.

Renommages principaux : `RemiseBadges` → `RemiseEcussons`, `marquerBadgesRemis` →
`marquerEcussonsRemis`, `retirerBadgeDeRemise` → `retirerEcussonDeRemise`, `GrilleBadges` →
`GrilleEcussons`, `validateBadge` → `validerEtape2` et `validerEtape3` (voir ci-dessous), et les textes d'écran (« Badge complet »,
« Badge concerné », « Validez le badge pour notifier le chef » dans `RevisionClient.tsx`).

## Conséquences

- La valeur d'enum `BADGE` étant stockée en base, le changement demande une **migration écrite à
  la main** (`prisma/migrations/<horodatage>_<nom>/migration.sql`), pas le seed, qui vide la base.
- Les `wpValue` qui font le pont avec WordPress **ne changent pas**.
- Le renommage part dans sa propre modification, séparée de l'ADR-0001 : les deux décisions sont
  indépendantes et mélanger une migration d'enum avec un changement de droits rendrait le diff
  illisible.

## La validation d'une étape se sépare en deux : `validerEtape2` et `validerEtape3`

`EtapeService.validateBadge` valide aujourd'hui les deux types d'étape : elle lit le niveau de l'étape
et en déduit qui valide (le référent assigné pour l'Étape 2, le Coordinateur National pour
l'Étape 3) et qui est prévenu. Nous la séparons en **deux fonctions publiques**, `validerEtape2` et
`validerEtape3` (devenues, au service, `validerEtape2PourChef` et `validerEtape3PourChef` dans
`services/validation-etape.service.ts` ; les actions gardent `validerEtape2` et `validerEtape3`).

**Pourquoi.** Ce sont deux processus métier distincts : les acteurs diffèrent, et ils sont appelés à
évoluer séparément. Qu'ils soient identiques aujourd'hui est une ressemblance du moment, pas une
même règle (`GUIDE-CODE-PROPRE.md` §2, « même règle métier ≠ ressemblance par hasard ») : une
fonction unique qui aiguille sur le niveau devrait se tordre à chaque évolution de l'un des deux.

**Pas de copie.** Ce qui est réellement commun (le dossier est-il complet, personne ne valide son
propre dossier, enregistrer la validation, prévenir le chef) reste dans une partie **privée**, que
les deux fonctions publiques appellent.

**Quand.** Pas dans la zone 0, qui est un renommage pur : elle se contente de `validerEtape`, le
nom neutre de la fonction unique. La séparation se fait en zone 1, avec les droits de la carte F
(`droitsSurEtape`), qui décident déjà qui peut valider quoi.

**Les appelants savent déjà de quelle étape il s'agit** (vérifié le 30/11/2026) : l'écran de
l'Étape 2 (`referent/revision/page.tsx`, qui refuse déjà une étape de niveau 3 par `suitEtape`) et
les écrans de l'Étape 3 (`DossierEtape3`, pour `commission/dossier` et `coordination/dossier`, qui
redirige hors du niveau 3) sont séparés. Seul le composant d'affichage `RevisionClient`, et le bouton
`ValidationFinaleButton` qu'il contient, est partagé par les deux familles d'écrans : c'est la page
qui sait, et elle peut passer l'action voulue au composant. Aucune fonction d'aiguillage n'est donc à
ajouter.
