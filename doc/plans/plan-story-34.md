# Plan · Story 34 · Choisir l'imprimante et la bobine d'un devis

Issue #114. Branche `story-34`, depuis `dev`.

## Périmètre

- **Écrans** : `/quotes/new`, la fiche du fichier tranché (imprimante proposée, bobine et son icône d’avertissement) et le formulaire du devis (quantité) ; `/quotes/$number`, l’avertissement « Stock … insuffisant » du devis, en tête et dans la barre du résumé sur tablette et téléphone.
- **Entités** : aucune.
- **Ce qui existe** : l’imprimante reconnue par son modèle ou choisie, jamais une imprimante archivée (stories 5, 13 : `listPrinters` du repository ne lit que les imprimantes en service, testé par « never recognizes nor offers an archived printer ») ; la reconnaissance de la bobine (`matchSpool`, story 14) et son avertissement de stock, calculé pour 1 pièce ; les pesées et le restant (stories 10, 11) ; `createQuote` (story 15), qui prend le prix au kg de la bobine choisie.
- **Ce qui manque** : le prix au kg de la référence (la dernière bobine achetée) ; le stock d’une référence ; l’avertissement de stock pour la quantité saisie ; l’avertissement de stock du devis ; la spec e2e de la story.
- **Hors périmètre** : changer la bobine ou l’imprimante d’une ligne d’un brouillon (story 17) ; déduire les impressions du stock (story 31) ; les devis à suivre du tableau de bord (story 33).

## Tâches

### data

Rien : `listArchivedSpools` du repository des bobines existe déjà.

### business

- `spool.service.ts` : `filamentReference(spool, stock)` : la référence d’une bobine (matériau, marque, teinte ; casse et espaces ignorés comme `matchSpool`) dans le stock : le prix au kg de la dernière bobine ajoutée de la référence, le restant de toutes ses bobines.
- `sliced-file.service.ts` :
  - l’avertissement d’une bobine compare le besoin au stock de sa référence ;
  - `findSpool(slicedFileId, quantity)` : la bobine du fichier tranché pour une quantité ;
  - `addSpoolFromSlicedFile(slicedFileId, spool, quantity)` : reconnaissance refaite pour la quantité du formulaire.
- `quotes.service.ts` :
  - `createQuote` : prix au kg de la référence de la bobine choisie ;
  - `stockShortages(lines, stock)` : par référence, le filament compté des lignes contre le stock ;
  - `getQuote` : `stockShortages` du devis, sur un brouillon ou un devis envoyé.
- `quotes.validator.ts` : la quantité (1 à 999) partagée ; `isQuoteQuantity`.
- `sliced-file.validator.ts` : `spoolMatchValidator` (id du fichier tranché, quantité) ; `spoolFromSlicedFileValidator` porte la quantité.
- `sliced-file.functions.ts` : `findSpoolFn` (GET).

### ui

- `/quotes/new` : à chaque quantité valide saisie, l’écran redemande la bobine au serveur (`findSpoolFn`) : l’icône d’avertissement suit la quantité. La création de la bobine depuis le G-code envoie la quantité.
- `/quotes/$number` : sous l’en-tête, « Stock de PETG Prusament orange insuffisant : 666 g nécessaires, 642 g en bobine. » (`role="status"`, texte du prototype) ; dans la barre du résumé (sous `lg`), une icône d’avertissement, son détail au survol ou au toucher.

## Critères et tests

| Critère                                                                                                                    | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                           | Couche                        |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · Une imprimante archivée n’est pas proposée pour un nouveau devis                                                      | existant : `importSlicedFile` ne reconnaît ni ne propose une imprimante archivée (service) ; nouveau : l’imprimante archivée n’est ni reconnue ni proposée à l’import (e2e)                                                                                                                                                                                                                                                                     | service, e2e                  |
| C2 · Deux bobines de la même référence à des prix au kg différents → la ligne prend le prix au kg de la dernière achetée   | `filamentReference` : prix de la dernière ajoutée, casse et espaces ignorés, autre teinte exclue, archivée exclue (service) ; `createQuote` coûte le filament au prix de la dernière bobine même si une plus ancienne est choisie (service) ; coût du filament du devis créé (e2e)                                                                                                                                                              | service, e2e                  |
| C3 · Stock insuffisant pour la quantité → icône d’avertissement, détail au survol ou au toucher, le devis reste utilisable | `filamentReference` : restant de toutes les bobines de la référence (service) ; `matchSpool` compare au stock de la référence (service) ; `findSpool` et `addSpoolFromSlicedFile` pour une quantité (service) ; `stockShortages` et `getQuote` (service) ; validateurs (unitaire) ; l’icône suit la quantité saisie, le devis se calcule quand même ; bandeau et icône de la barre du devis, détail au toucher (jsdom) ; parcours complet (e2e) | service, unitaire, jsdom, e2e |

e2e : `e2e/quotes-printer-spool.spec.ts`, en série, sur un matériau, une marque et une imprimante propres à chaque exécution (`Date.now()`). `addPrinter` et `addClientFromQuoteForm` sortent de `createQuote` dans `e2e/helpers.ts`, pour servir aussi à cette spec.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Imprimante archivée** : déjà exclue de l’import (reconnaissance et choix) depuis les stories 5 et 13, et `createQuote` ne la trouve pas (défaut technique : l’écran n’envoie que ce qu’il propose). Le critère C1 est prouvé par le test de service existant et par la spec e2e de la story ; aucun test unitaire nouveau (il passerait avant le code).
2. **Référence** : matériau + marque + teinte (le code couleur), casse et espaces ignorés, comme la reconnaissance du G-code (story 14). Deux bobines de même référence portent le même nom.
3. **Dernière bobine achetée** : la dernière ajoutée (plus grand id) parmi les bobines en stock, non archivées, comme la bobine reconnue (story 14, décision 4) ; la bobine n’a pas de date d’achat.
4. **Stock d’une référence** : la somme des restants de ses bobines en stock. L’avertissement de la fiche (`/quotes/new`) et celui du devis comparent le besoin à ce stock (« si le stock d’une référence ne suffit pas pour un devis »).
5. **Quantité sur `/quotes/new`** : l’écran ne calcule rien ; à chaque quantité saisie valide (1 à 999), il redemande au serveur la bobine du fichier pour cette quantité (`findSpoolFn`). Une réponse dépassée par une saisie plus récente est ignorée ; une quantité invalide garde le dernier avertissement.
6. **Avertissement du devis** : calculé à l’ouverture, sur le stock du moment, pour un brouillon ou un devis envoyé ; pas pour un devis accepté (les impressions enregistrées le déduiront du stock, story 31), refusé ou annulé. Besoin = filament compté des lignes de la référence ; affiché en grammes entiers arrondis au supérieur, pour ne jamais afficher un besoin égal au stock.
7. **Texte** : « Stock de PETG Prusament orange insuffisant : 666 g nécessaires, 642 g en bobine. » (texte du prototype, « de » devant une consonne, « d’ » devant une voyelle), sous l’en-tête du devis ; la barre du résumé sous `lg` porte une icône d’avertissement dont le détail s’affiche au survol ou au toucher (prototype : `hasIssues`). Le devis reste utilisable : actions et champs inchangés.
8. **Bobine de la ligne archivée depuis** : sa référence se lit sur la bobine archivée ; sans bobine en stock de cette référence, le stock vaut 0.
9. **Bobine d’une ligne introuvable** (supprimée, ce qui n’existe pas) : défaut technique, comme les autres lignes que l’écran n’a pas pu envoyer.
