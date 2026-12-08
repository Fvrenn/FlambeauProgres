# Améliorations d'ergonomie à envisager

Deux gênes relevées pendant la passe manuelle de la sous-zone 7b (08/12/2026). **Rien n'est décidé ni fait** : ce sont
des changements d'écran, pas du refacto, à reprendre **après** le refacto qualité (la zone 7 retouche encore ces écrans).
Aucune n'est une régression : les deux comportements sont identiques à ceux d'avant la 7b (comparaison avec `6f8db36^`).

- [ ] **1. Le brouillon d'une réalisation retirée ne montre pas l'ancienne pièce jointe**
- [ ] **2. « Revenir sur la validation » est difficile à retrouver pour un dossier incomplet**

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
