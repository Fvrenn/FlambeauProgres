# Chemise 3D : modèle et aperçus

Le tableau de bord du Chef affiche une chemise en 3D (`chemiseModel.tsx`, React Three Fiber). Pendant
le chargement de la 3D, une image statique (« aperçu ») est affichée à sa place, puis s'efface.

| Fichier                                        | Rôle                                                       |
| ---------------------------------------------- | ---------------------------------------------------------- |
| `public/chemise/chemise.glb`                   | Modèle chargé par l'app (compressé, Draco + textures WebP) |
| `public/chemise/apercu-*.webp`                 | 24 aperçus statiques                                       |
| `scripts/optimize-glb.sh`                      | Compression du modèle exporté de Blender                   |
| `scripts/apercus-chemise/`                     | Génération des aperçus (`generer.mjs` + `index.html`)      |
| `src/lib/chemise-parts.ts`                     | Objets affichés selon la branche et les étapes validées    |
| `src/lib/apercu-chemise.ts`                    | Choix de l'aperçu (`cheminApercuChemise`)                  |
| `CelebrationPassant.tsx`                       | Minutage et caméra de l'animation de déblocage (§ 4)       |
| `FremissementPassant.tsx` / `EclatPassant.tsx` | Lueur d'annonce puis éclat du passant                  |
| `src/lib/celebration-passant.ts`              | Règles de déclenchement de cette animation                 |

## 1. Exporter depuis Blender

Exporter en `.glb` (glTF binaire). **Ne pas garder le fichier exporté dans `public/`** : il pèse
plusieurs Mo et serait servi en ligne. Le ranger hors du projet (ou à la racine, sans le commiter).

Dans l'exportateur, cocher **Data → Mesh → Apply Modifiers** et
**Include → Limit to → Renderable Objects**.

Sans « Apply Modifiers », les modificateurs restent dans Blender et n'arrivent jamais dans le
`.glb` : les écussons sortent en quadrilatères plats de 6 sommets au lieu de 306, l'écusson perd son
galbe (72 sommets au lieu de 10 626) et les passants, trop fins, se confondent avec le tissu en gros plan. Le modèle
en ligne ne ressemble à ce qu'on voit dans Blender qu'avec cette case cochée.

Les pièces plates de l'épaule — `Etape 1`, `Etape 1.001`, `Etape 2`, `Etape 3`, `Chef` et les quatre
`Epaulette branche …` — portent un modificateur **Smooth by Angle** à 30°, placé après leur
Solidify. Sans lui, les normales sont moyennées à travers les arêtes vives créées par l'épaisseur
et chaque passant présente une moitié claire et une moitié sombre.

Sans le filtre « Renderable Objects », les objets de construction masqués (les cibles de shrinkwrap de l'écusson, `Poche_douce_ecusson` et
`Poche_lissee_ecusson`) sortent dans le `.glb` sans matériau : three.js leur donne le matériau blanc
par défaut et ils recouvrent l'écusson. ⚠️ **Ne pas prendre « Visible Objects »**, qui exclurait
`Etape 1`, `Etape 1.001` et les épaulettes de la branche F, masquées dans la vue 3D mais attendues
par le code.

### Noms d'objets attendus par le code

Le code retrouve les objets **par leur nom** : un objet renommé ne réagit plus.

| Nom dans Blender                                                   | Utilisation                                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `Epaulette branche F gauche` / `droite`                            | Visibles si le Chef est de la branche Flambeaux                                |
| `Epaulette branche PF gauche` / `droite`                           | Visibles si le Chef est de la branche Petits Flambeaux                         |
| `Etape 1` | Premier passant de progression, après validation du jalon Découvrir |
| `Etape 2` | Deuxième passant, après Découvrir et une spécialité ou un profil validé |
| `Etape 3` | Troisième passant, après Découvrir et un profil validé |
| `Etape 1.001` | Doublon, toujours masqué |
| `badge_<numéro>` | Écusson en couleur si l'étape est validée ou sélectionnée, grisé sinon |

Le numéro correspond à `number` en base, sans tenir compte de la casse. Garder un matériau par
écusson pour que sa couleur reste indépendante des autres. Les noms des objets Blender restent
inchangés, y compris le préfixe `badge_`. Le test de `chemise-parts.ts` vérifie les noms dans le GLB livré.

## 2. Optimiser le modèle

```bash
bash scripts/optimize-glb.sh <export.glb> public/chemise/chemise.glb
```

Le script enchaîne `dedup`, `weld`, conversion des textures en WebP et compression Draco, sans
toucher aux noms ni à la hiérarchie des objets (≈ 5,3 Mo → ≈ 1,0 Mo). Un 3ᵉ argument optionnel
(`0.5`…) simplifie la géométrie. Par défaut, le script conserve la géométrie.

`npm run glb:optimize` recompresse directement `public/chemise/chemise.glb`.

⚠️ **Ne jamais utiliser `gltf-transform optimize`** : il fusionne les matériaux et casse la coloration
des écussons. Draco est préféré à Meshopt, qui crée des bandes sur les surfaces planes (poches).

Vérifier les noms des objets du tableau avec `npx gltf-transform inspect public/chemise/chemise.glb`.

`@gltf-transform/cli` est donc une devDependency **utilisée**, mais seulement depuis
`scripts/optimize-glb.sh`. Knip ne lit pas les scripts shell et la signalait comme inutilisée : elle
est déclarée dans `knip.json` → `ignoreDependencies`. Si ce script disparaît un jour, retirer la
dépendance **et** sa ligne dans `knip.json`.

Après remplacement du GLB, mettre à jour le paramètre `v` de `MODELE_CHEMISE` dans
`src/lib/chemise-parts.ts` avec les 12 premiers caractères du SHA-256 du fichier compressé.
Le test de la clé de cache indique la nouvelle URL attendue. Le préchargement et l'affichage
utilisent cette même URL pour éviter que Three.js réutilise la version précédente.

L'export brut `chemise2-export-blender.glb` du commit `a3e8dcb` ne contient pas `Etape 3`.
Pour retrouver les trois passants de progression, utiliser le fichier optimisé
`public/chemise/chemise.glb` de ce commit.

## 3. Régénérer les aperçus

À refaire quand l'apparence de la chemise change (géométrie, textures, couleurs). Un simple
renommage d'objets ne demande pas de nouveaux aperçus.

```bash
npm run chemise:apercus
```

- Rend la chemise avec three.js dans Chrome headless (rendu logiciel SwiftShader), puis écrit les
  images WebP 800 × 800 transparentes dans `public/chemise/`. Durée : quelques secondes.
- Chrome est cherché dans `C:/Program Files/Google/Chrome/Application/chrome.exe`. Pour un autre emplacement,
  définir `CHROME_PATH`.
- 24 images : `apercu-{ordinateur|telephone}-{f|pf|sans-branche}[-etape1|-etape2|-etape3].webp`
  (format × branche × passants). Sans suffixe, aucun passant de progression.

La page de rendu (`scripts/apercus-chemise/index.html`) reprend la caméra, les lumières, les
positions et les matériaux de `chemiseModel.tsx` et `ChemiseGLB.tsx`. **Toute modification de ces réglages dans l'app
doit être reportée dans la page**, sinon l'aperçu et la 3D ne se superposent plus et la chemise
« saute » à la fin du chargement.

Vérifier ensuite sur le tableau de bord (ordinateur et téléphone) que l'aperçu et la 3D se
superposent exactement.

## 4. Animation d'un passant de progression

Au premier affichage, `ChemiseAnimee.tsx` mémorise le niveau actuel du Chef dans le navigateur
(`flambeaux:passant-vu:<id du Chef>` dans `localStorage`). Les passants déjà obtenus sont visibles
immédiatement. Une nouvelle validation, y compris pendant une absence, déclenche la célébration
du niveau le plus élevé atteint. Une autre spécialité au même niveau ne la rejoue pas.
Une baisse de niveau est mémorisée pour permettre de célébrer une nouvelle validation.

L'aperçu et le modèle montrent les passants précédents pendant l'approche de la caméra.
Une lueur dorée précède l'apparition du passant à 0,8 s, accompagnée d'une onde et d'étincelles.
La caméra revient à sa position initiale à 2,65 s. Le niveau est alors mémorisé.
Avec `prefers-reduced-motion: reduce` ou si le stockage est inaccessible, la chemise
affiche directement les passants acquis. Si la 3D échoue, l'aperçu reste visible.

En développement, les trois boutons « Tester l’animation » permettent de rejouer chaque
niveau sans modifier la progression ni le niveau mémorisé. Ils sont absents en production.

Dans `passant.ts`, l'agrandissement se fait autour du centre géométrique de la pièce, son pivot
Blender étant décalé. L'échelle descend de 1,5 à 1 pour éviter de traverser le tissu.
Les normales des deux faces sont orientées dans le même sens avant de calculer leur moyenne,
qui détermine l'orientation de l'onde.
