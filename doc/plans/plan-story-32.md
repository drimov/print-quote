# Plan · Story 32 · Supprimer une impression

Issue #95. Branche `story-32`, depuis `story-31` (en review, pas encore fusionnée dans `dev`).

## Périmètre

- **Écran** : `/quotes/$number`, le bouton « Supprimer » de chaque impression sous « Impressions enregistrées » (prototype `Main.dc.html` : bouton fantôme souligné, couleur destructive, sans confirmation ; toast « Impression supprimée : 95 g rendus à la bobine ASA Polymaker noir. »).
- **Entités** : aucune ; la table `prints` (story 31) ne change pas, pas de migration.
- **Ce qui existe** : `prints` et `addPrint`, qui avance dans la même transaction le compteur (`wearParts.usedMinutes`) de chaque pièce d’usure de l’imprimante de la ligne, et garde ces minutes sur l’impression ; le restant d’une bobine = dernière pesée (ou poids net) − impressions enregistrées après elle ; la liste « Impressions enregistrées » ; les remplacements de pièces d’usure (story 7), qui gardent le compteur du moment et le remettent à 0.
- **Ce qui manque** : la suppression en base (impression et compteurs, en une transaction), le service, la server function, le bouton et son toast.

## Tâches

### data

- `prints.repository.ts` (à la fin) : `deletePrint(id, printerId)` — dans une transaction, supprime l’impression et retire ses minutes des pièces d’usure de l’imprimante, sans descendre sous 0 ; rend l’impression supprimée, ou rien si elle n’existe plus. Son fake, et le test de contrat sur les deux.
- `printers.repository.fake.ts` (à la fin) : `takeFakeWearMinutes`, appelé par le fake de `prints`.

### business

- `prints.service.ts` (à la fin) : `deletePrint(number, printId)` → la bobine et le poids rendu.
- `prints.validator.ts` (à la fin) : `deletePrintValidator` (numéro, id de l’impression).
- `prints.functions.ts` (à la fin) : `deletePrintFn` (POST).

### ui

- `print-dialog.tsx` : `RecordedPrints` affiche « Supprimer » sur chaque impression ; toast, puis `router.invalidate()`.
- `quote-detail-screen.tsx`, `$number.tsx` : prop `deletePrint`, facultative comme `recordPrint`.

## Critères et tests

| Critère                                                                                                     | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                | Couche                              |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| C1 · Une impression supprimée : son poids revient sur la bobine                                             | `deletePrint` : le restant de la bobine remonte, l’impression disparaît de la liste du devis, la bobine et le poids rendus ; après une pesée postérieure, rien n’est rendu (service) ; impression d’un autre devis, inconnue, devis inconnu : défaut (service) ; `deletePrint` réel et fake (contrat) ; validateur (unitaire) ; le bouton envoie le numéro et l’id, toasts, erreur (jsdom) ; spec e2e : 905 g, puis 1 000 g restants | service, data, unitaire, jsdom, e2e |
| C2 · Une impression supprimée : ses heures ne comptent plus dans l’usage des pièces d’usure de l’imprimante | `deletePrint` : chaque pièce de l’imprimante de la ligne recule des minutes de l’impression, pas les autres (service) ; réel et fake : même transaction, jamais sous 0, pièce remplacée depuis l’impression (contrat) ; spec e2e : la buse passe de 2 h 05 à 0 h                                                                                                                                                                     | service, data, e2e                  |

e2e : `e2e/quotes-print-delete.spec.ts`, en série, noms uniques par exécution (`Date.now()*10+n`), un seul test (vu rouge sur l’écran de départ) : un devis créé (`createDraftQuote`), envoyé (`sendDraftQuote`), marqué accepté (`acceptSentQuote`) ; une impression de 95 g (`recordQuotePrint`) ; la bobine à 905 g et la buse à 2 h 05 ; « Supprimer » ; le toast, la liste vide, la bobine à 1 000 g, la buse à 0 h.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Critères** : les deux de `stories.md` et de l’issue #95 ; aucun ne contredit `INTENT.md`.
2. **Sans confirmation** : un clic sur « Supprimer » supprime, comme le prototype ; le toast dit ce qui est rendu.
3. **Poids rendu** : la ligne `prints` supprimée, le restant se recalcule (dernière pesée ou poids net − impressions après la pesée). Une impression enregistrée **avant** la dernière pesée de sa bobine ne rend rien : la pesée a mesuré le stock réel (règle confirmée et écrite dans `INTENT.md`, Bobine). Le toast le dit : « Impression supprimée : 95 g rendus à la bobine PETG Prusament orange. », ou « Impression supprimée : la bobine PETG Prusament orange garde le poids de sa dernière pesée. ». Une bobine archivée depuis garde son nom dans le toast.
4. **Pièces d’usure** : dans la même transaction que la suppression, chaque pièce de l’imprimante de la ligne recule des minutes gardées sur l’impression, sans descendre sous 0.
5. **Pièce remplacée depuis l’impression** (story 7 : un remplacement garde le compteur du moment et le remet à 0 ; décision revue après la review de la PR #207) : les minutes sont retirées du compteur qu’`addPrint` a augmenté, d’après le moment d’enregistrement, pas le jour de l’impression. Les remplacements reçoivent un horodatage (`wear_part_replacements.recordedAt`, migration générée), pris sur l’horloge Effect de l’application (`DateTime.now`) comme `prints.recordedAt`, jamais sur le `now()` de la base : une seule horloge ordonne impressions et remplacements (issue #208). Le `now()` par défaut de la colonne ne sert qu’aux lignes déjà en base lors de la migration. Si un remplacement de la pièce a été enregistré après l’impression, son compteur actuel ne bouge pas : les minutes sont retirées du compteur gardé par le premier de ces remplacements (sans descendre sous 0), pour que la durée de vie réelle moyenne ne les compte plus. Sinon, le compteur actuel recule. Une impression enregistrée avant un remplacement du même jour, ou antidatée et enregistrée après un remplacement, vise donc le bon compteur.
6. **Garde** : seules les impressions d’un devis accepté existent, et un devis accepté ne change plus de statut : pas de garde de statut. Impression inconnue ou d’un autre devis, devis inconnu : un bug ou une page périmée, pas une erreur utilisateur (défaut, message générique). Une impression déjà supprimée entre la lecture et la suppression (deux onglets) échoue de même, comme introuvable.
7. **Fichiers partagés** (story 35 en parallèle) : ajouts à la fin de `prints.*` et de `printers.repository.fake.ts` ; prop `deletePrint` facultative, pour ne pas toucher les autres tests d’écran.
8. **Tests existants modifiés** : le `reset` du contrat de `prints.repository.test.ts` vide aussi les remplacements (un nouveau test en ajoute) ; la liste « Impressions enregistrées » porte désormais un bouton par impression, donc `quote-prints.test.tsx` (« lists the prints… ») et `e2e/quotes-prints.spec.ts` (« the prints show… ») lisent le texte de l’impression sans le bouton.
9. **Helpers e2e partagés** : marquer accepté et enregistrer une impression passent de `e2e/quotes-prints.spec.ts` à `e2e/quotes.ts` (`acceptSentQuote`, `recordQuotePrint`, ajoutés à la fin), repris par les deux specs.
10. **Remplacements déjà en base** (issue #208) : la migration leur donne sa propre date, postérieure à toutes les impressions existantes ; supprimer une ancienne impression retirerait alors ses minutes du compteur gardé par le remplacement. Sans effet : aucune donnée de production n’existe encore. Pas de migration de reprise.
