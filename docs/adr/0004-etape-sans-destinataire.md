---
status: accepted
---

# Une étape dont personne ne sera prévenu est une anomalie, pas un mode de fonctionnement

L'ADR-0001 construit la liste des destinataires d'une notification depuis les **assignations
réelles** (plus la Commission Formation sur l'Étape 3), jamais depuis le rôle. Cette liste peut donc
être vide : une Étape 2 sans référent assigné, une Étape 3 sans aucun membre de la Commission, ou une
Étape 3 qui ne garde qu'une ligne d'assignation héritée (elle n'est pas lue : ADR-0006 ligne 26).
Nous décidons de **ne pas inventer de destinataire de repli**, et de rendre le cas voyant.

## Ce qui se passe aujourd'hui

`NotificationService.getEvaluateursEtape` renvoie une liste vide, l'appelant fait
`console.warn("Aucun référent trouvé pour l'étape …")` puis sort. Le chef voit un succès, personne
n'est prévenu, et la seule trace est dans les logs du serveur.

## La règle

1. **Aucun destinataire de repli.** Ni les admins (leur boîte de réception n'existe pas, ADR-0001),
   ni la Commission sur une Étape 2.
2. **Le chef n'est jamais bloqué.** La justification est soumise normalement : un oubli
   d'administration ne doit pas empêcher quelqu'un de travailler. Et son travail n'est pas perdu —
   la justification reste visible dans l'onglet « En attente » du suivi de la Commission et de la
   Coordination, qui couvrent toutes les étapes.
3. **Le cas est rendu voyant** : une alerte sur `/admin/dashboard` liste les étapes dont la liste de
   destinataires est vide, avec un lien vers `/admin/assignations`.

## Pourquoi un repli serait une erreur

En fonctionnement normal, toutes les étapes ont au moins un référent et la Commission Formation n'est
jamais vide. C'est donc un état qui **ne doit pas exister**. On ne conçoit pas une voie de secours
pour un état qui ne doit pas exister : on le rend visible pour qu'il soit corrigé. Un repli ferait
l'inverse — il rendrait l'anomalie silencieuse et confortable, et rouvrirait une règle que
l'ADR-0001 vient de fermer.

## La forme de l'alerte

- **Conditionnelle** : rien quand la liste est vide de toute anomalie. Une tuile affichant 0 en
  permanence apprend seulement à ne plus la regarder.
- Elle répond à « **pour quelles étapes personne ne sera prévenu ?** », pas à « quelles Étapes 2
  n'ont pas de référent ». La cause n'importe pas : assignation manquante ou Commission vide.
- Elle appelle la **même fonction** que les notifications (`evaluateurs(etapeId)`, l'interface
  extraite en zone 3) : l'écran et l'envoi ne peuvent donc pas divergir. Elle en est le **deuxième
  appelant**, ce qui prouve au passage que la coupure est faite au bon endroit.

## Précisé le 01/12/2026 : ce que la Commission et la Coordination voient d'une Étape 2

La règle 2 vaut pour **les trois sortes de lignes** d'Étape 2 du suivi : une justification à évaluer, une
justification en attente du chef, un dossier complet. Elles restent **visibles** pour la Commission et la
Coordination, qui font ainsi le point sur ce qui n'est pas encore validé : c'est voulu (séance de la zone 4).
Chacune a un **lien vers l'espace Référent** depuis que l'ouverture en lecture seule existe (ADR-0001,
« Lecture seule d'une Étape 2 par la Commission et la Coordination », construite le 01/12/2026) : le
dashboard de l'étape ou la page du dossier, où elles se lisent sans pouvoir être traitées. Voir une ligne
ne fait de personne un destinataire (règle 1) ni un évaluateur (ADR-0001).

## Cas à tester (zone 3)

| # | Cas | Attendu |
| --- | --- | --- |
| 1 | Étape 2 sans aucun référent, justification soumise | succès pour le chef, aucune notification, aucun email |
| 2 | Étape 3 sans aucun `COMMISSION_FORMATION`, justification soumise | idem |
| 3 | la même justification | visible dans « En attente » du suivi Commission / Coordination |
| 4 | une étape sans destinataire existe | elle apparaît dans l'alerte de `/admin/dashboard` |
| 5 | toutes les étapes pourvues | aucune alerte affichée |
| 6 | Étape 3 dont il ne reste qu'une ligne d'assignation héritée, Commission vide (ADR-0006 ligne 26) | elle apparaît dans l'alerte : une Étape 3 n'a pas d'assignation, la ligne n'est pas lue |
| 7 | Étape 2 avec une justification à évaluer, une en attente du chef et un dossier complet, dans le suivi de la Commission ou de la Coordination | les trois lignes sont présentes, avec un lien vers l'espace Référent (testé dans `lib/suivi.test.ts` et `services/suivi-espace.service.test.ts` ; elles n'en avaient pas avant l'ouverture en lecture seule) |
