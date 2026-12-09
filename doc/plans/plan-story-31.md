# Plan · Story 31 · Enregistrer une impression

Issue #94. Branche `story-31`, depuis `story-26` (en review, pas encore fusionnée dans `dev`).

## Périmètre

- **Écran** : `/quotes/$number`, le dialogue « Enregistrer une impression » d’un devis accepté et la liste « Impressions enregistrées » sous ses actions (prototype `Main.dc.html`, retirés par la story 15 jusqu’à cette story).
- **Entités** : `print` (table `prints`).
- **Ce qui existe** : le devis accepté et `decidedAt` (story 26) ; l’action « Enregistrer une impression », sans effet (story 15) ; bobines, pesées et restant (stories 8 à 10) ; `weighings.weighedAt`, prévu pour ordonner pesées et impressions ; le compteur d’heures des pièces d’usure (`wearParts.usedMinutes`, stories 6 et 7) ; l’alerte de stock qui exclut un devis accepté (story 34) ; le libellé `printOutcome` (« Réussie », « Ratée ») ; `ArchivedSpool` ; `isCalendarDay` (story 7).
- **Ce qui manque** : la table et son repository, la déduction du poids sur la bobine, l’avance des pièces d’usure, le coût des impressions ratées du mois, le service, le dialogue et la liste.
- **Hors périmètre** : supprimer une impression (story 32) ; afficher au tableau de bord les heures, le filament et les impressions ratées du mois (story 35, qui lira `prints`).

## Tâches

### data

- `schema.ts` (à la fin) : table `prints` — ligne du devis (`quoteLineId`, supprimée avec elle), bobine (`spoolId`), jour (`printedOn`), poids réel en grammes entiers (`grams`), ratée (`failed`), minutes ajoutées aux pièces d’usure (`minutes`), coût en centimes (`costCents`), moment de l’enregistrement (`recordedAt`). Migration générée.
- `prints.repository.ts` : `addPrint(print, printerId)` — dans une transaction, ajoute l’impression et avance de ses minutes chaque pièce d’usure de l’imprimante ; `listLinePrints(lineIds)` ; `listMonthPrints("2026-12")`. Son fake, et son test de contrat sur les deux.
- `spool.repository.ts` (à la fin) : `listPrintedWeights`, la bobine, le poids et le moment de chaque impression. Le fake lit les impressions du fake de `prints`.
- `printers.repository.fake.ts` (à la fin) : `addFakeWearMinutes`, appelé par le fake de `prints`.

### business

- `spool.service.ts` : restant = (dernière pesée, ou poids net) − poids des impressions enregistrées après cette pesée.
- `prints.service.ts` : `recordPrint(number, input)` et `getQuotePrints(number)` ; `QuoteNotAccepted`.
- `prints.validator.ts` : schéma depuis la table (jour réel, poids entier > 0, ligne et bobine), `checkPrint`, `recordPrintValidator`.
- `prints.functions.ts` : `recordPrintFn` (POST), `getQuotePrintsFn` (GET).
- `labels.ts` : libellé de `QuoteNotAccepted`.
- `printers.validator.ts` : `isCalendarDay` exporté.

### ui

- `print-dialog.tsx` (nouveau) : Date, Pièce, Bobine utilisée, Filament utilisé, Réussie / Ratée, « Enregistrer et déduire ».
- `quote-detail-screen.tsx` : l’action ouvre le dialogue ; « Impressions enregistrées » sous les actions.
- `$number.tsx` : charge `getQuotePrintsFn`, passe `prints` et `recordPrint`.

## Critères et tests

| Critère                                                                                               | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                   | Couche                              |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| C1 · Une impression enregistrée (date, ligne, bobine, poids réel, résultat) apparaît avec ces valeurs | `recordPrint` puis `getQuotePrints` : la ligne affichée avec jour, pièce, bobine, poids, résultat ; seul un devis accepté (`QuoteNotAccepted`) ; bobine archivée (`ArchivedSpool`) ; ligne, bobine ou devis inconnus (service) ; `addPrint`, `listLinePrints` réel et fake (contrat) ; schéma : jour réel, poids entier > 0 (unitaire) ; le dialogue envoie les valeurs, refuse un poids illisible, affiche l’erreur (jsdom) ; spec e2e | service, data, unitaire, jsdom, e2e |
| C2 · Réussie ou ratée, son poids est déduit de la bobine                                              | `listSpools` : restant = pesée ou poids net − impressions après la pesée (service) ; `listPrintedWeights` réel et fake (contrat) ; toast « 95 g déduits de la bobine … » (jsdom) ; spec e2e : le restant de la bobine baisse                                                                                                                                                                                                            | service, data, jsdom, e2e           |
| C3 · Une impression ratée s’ajoute au coût des impressions ratées du mois                             | `recordPrint` : coût d’une impression (filament pesé × prix au kg, électricité et usure d’un plateau) ; somme des ratées du mois du jour d’impression, sans les réussies ni les autres mois (service) ; `listMonthPrints` réel et fake (contrat) ; toast avec le coût des ratées du mois (jsdom, e2e)                                                                                                                                   | service, data, jsdom, e2e           |
| C4 · Ses heures s’ajoutent à l’usage des pièces d’usure de l’imprimante                               | `recordPrint` : le temps d’un plateau du G-code s’ajoute à chaque pièce d’usure de l’imprimante de la ligne, pas aux autres (service) ; `addPrint` réel et fake (contrat) ; spec e2e : la buse passe de 0 h à 2 h 05                                                                                                                                                                                                                    | service, data, e2e                  |
| C5 · Les impressions s’affichent sous « Impressions enregistrées »                                    | `getQuotePrints` : impressions du devis seul, dans l’ordre des jours (service) ; la liste à l’écran, absente sans impression (jsdom) ; spec e2e après rechargement                                                                                                                                                                                                                                                                      | service, jsdom, e2e                 |

e2e : `e2e/quotes-prints.spec.ts`, en série, noms uniques par exécution (`Date.now()*10+n`) : un devis créé (`createDraftQuote`), envoyé (`sendDraftQuote`), marqué accepté par l’écran ; une impression réussie puis une ratée ; vérifie la liste, le toast du coût des ratées, le restant de la bobine (`/spools`) et l’usage de la buse (`/printers`).

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Critères** : les cinq de `stories.md` (l’issue #94 n’a pas le premier) ; aucun ne contredit `INTENT.md`.
2. **Une impression = un plateau** lancé. Ses heures, ajoutées aux pièces d’usure, sont le temps d’un plateau lu dans le G-code de la ligne (estimation du slicer, à la minute), pas le temps arrondi du devis : c’est le temps réellement imprimé. Pas de champ « durée » : le prototype n’en a pas.
3. **Champs du dialogue** : ceux du prototype (Pièce, Bobine utilisée, Filament utilisé, Réussie / Ratée), plus la **Date** demandée par la story, préremplie avec le jour du fuseau des réglages. La pièce : la première ligne ; la bobine : celle de la ligne si elle est en stock, sinon la première du stock ; le poids : celui d’un plateau du G-code. Bouton « Enregistrer et déduire » (prototype).
4. **Bobines proposées** : celles du stock, avec leur restant (« PETG Prusament orange, 410 g », prototype). Une bobine archivée entre-temps : `ArchivedSpool` (libellé existant).
5. **Garde** : seul un devis accepté enregistre une impression (`QuoteNotAccepted`, « Ce devis n’est pas accepté : ses impressions ne s’enregistrent pas. »). Ligne ou bobine inconnue : un bug, pas une erreur utilisateur (défaut).
6. **Poids** : grammes entiers, supérieur à 0 (INTENT.md, Contraintes), plafonné à la colonne entière ; pas de plafond au restant de la bobine (INTENT.md ne le demande pas, le stock peut être faux jusqu’à la pesée). Jour : une vraie date du calendrier, sans autre borne (INTENT.md n’en donne pas).
7. **Déduction** : restant = dernière pesée (ou poids net) − impressions enregistrées **après** cette pesée (`recordedAt` comparé à `weighedAt`) : une pesée recale le stock, impressions comprises. Le moment d’enregistrement vient de l’horloge du service.
8. **Coût d’une impression** : filament pesé × prix au kg de la bobine utilisée, plus l’électricité et l’usure machine d’un plateau de la ligne (ses montants figés / plateaux), comme la base des échecs dans `INTENT.md` (filament + électricité + usure machine). Gardé sur l’impression. Le coût des ratées du mois = somme des coûts des impressions ratées dont le jour tombe dans ce mois.
9. **Où se voit ce coût** : le toast d’une impression ratée (prototype : « … le coût compte dans les ratés du mois ») donne le total du mois : « Impression ratée enregistrée : 95 g déduits de la bobine …. Impressions ratées de décembre : 3,12 €. ». Le tableau de bord le reprendra (story 35).
10. **Pièces d’usure** : leur compteur (`usedMinutes`) avance dans la même transaction que l’ajout de l’impression ; la minute ajoutée est gardée sur l’impression, pour que la story 32 la retire.
11. **Liste** : « 8 déc. : support, 95 g de PETG, réussie » (prototype), par jour puis ordre d’enregistrement. Le bouton « Supprimer » vient avec la story 32.
12. **Fichiers partagés** : nouveaux modules `prints.*` plutôt que `quotes.service.ts`, que d’autres stories modifient en parallèle ; les props `prints` et `recordPrint` de l’écran sont facultatives, pour ne pas toucher les autres tests d’écran.
13. **Fakes liés** : le fake de `prints` avance les pièces d’usure du fake des imprimantes, et le fake des bobines lit les impressions du fake de `prints`, comme les tables liées de la base. La règle Oxlint qui interdit d’importer un fake hors des tests est levée sur ces deux imports seulement (`oxlint-disable-next-line`, avec sa raison) : les fakes restent réservés aux tests.
14. **Tests existants modifiés** : la table `prints` référence `quote_lines` et `spools`, donc les vidages sans `cascade` l’incluent désormais : `src/data/__tests__/quotes.repository.test.ts` (reset du contrat) et `e2e/global-setup.ts`.
