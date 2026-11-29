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

Avec `ETAPE2` et `ETAPE3`, chacune de ces conditions composées devient un test d'égalité, et
l'état impossible « `ETAPE2` au niveau 3 » cesse d'être représentable. `niveau` reste nécessaire :
il porte l'ordre des Jalons (0, 1, 3) et le calcul de déblocage du parcours.

Les Jalons ne bougent pas : Allume-feu (niveau 0), Découvrir (niveau 1) et **Servir (niveau 3)**
restent `JALON`. Un Jalon de niveau 3 est donc normal, et `type` et `niveau` restent orthogonaux.

Autres mots écartés : `BREVET` et `EPREUVE` (pas le vocabulaire de la fédération), `SPECIALITE`
(trop étroit — Formateur et Leader n'en sont pas), `INSIGNE` (générique, mais « écusson » est le
mot employé).

## Ce que le renommage touche

342 occurrences dans 74 fichiers. **Cinq fichiers sont à laisser tels quels** : ils emploient le
composant d'interface `Badge` de HeroUI, qui n'est pas du vocabulaire métier
(`NotificationDrawer.tsx`, `GrilleBadges.tsx`, `admin/dashboard/page.tsx`,
`admin/users/ClientPage.tsx`, `JournalTable.tsx`).

Renommages principaux : `RemiseBadges` → `RemiseEcussons`, `marquerBadgesRemis` →
`marquerEcussonsRemis`, `retirerBadgeDeRemise` → `retirerEcussonDeRemise`, `GrilleBadges` →
`GrilleEcussons`, `validateBadge` → `validerEtape2`, et les textes d'écran (« Badge complet »,
« Badge concerné », « Validez le badge pour notifier le chef » dans `RevisionClient.tsx`).

## Conséquences

- La valeur d'enum `BADGE` étant stockée en base, le changement demande une **migration écrite à
  la main** (`prisma/migrations/<horodatage>_<nom>/migration.sql`), pas le seed, qui vide la base.
- Les `wpValue` qui font le pont avec WordPress **ne changent pas**.
- Le renommage part dans sa propre modification, séparée de l'ADR-0001 : les deux décisions sont
  indépendantes et mélanger une migration d'enum avec un changement de droits rendrait le diff
  illisible.
