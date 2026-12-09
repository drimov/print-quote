# Plan · Story 19 · Ajouter une pièce à un devis

Issue #82. Branche `story-19`, depuis `dev`.

## Périmètre

- **Écrans** : `/quotes/$number`, le bouton « Ajouter une pièce » sous la liste des pièces ; `/quotes/new?quote=<numéro>`, le même écran que pour un nouveau devis (import du G-code, bobine, imprimante, « Cette pièce est »), sans client ni objet, qui ajoute la pièce au brouillon.
- **Entités** : aucune ; aucune colonne nouvelle (pas de migration).
- **Ce qui existe** : `createQuote` et `createProductQuote` (stories 15, 23), qui calculent la ligne avec `priceLine` (story 17) ; l’écran `/quotes/new` (stories 13, 14, 15, 23, 34) ; `/quotes/$number` avec la liste des pièces, le panneau de la pièce choisie (story 17), le total via `quoteFigures` (story 18) et les alertes de stock par référence (story 34) ; `draftQuote` et `QuoteNotDraft`, la garde « brouillon seulement » vérifiée aussi par l’écriture (story 17) ; le lien « Ajouter une pièce », qui mène pour l’instant à un nouveau devis.
- **Ce qui manque** : ajouter une ligne à un devis existant (repository, service, server functions) ; le mode « ajouter une pièce » de `/quotes/new` ; le lien qui y mène depuis le brouillon ; la pièce ajoutée choisie à l’arrivée sur le devis.
- **Hors périmètre** : supprimer une pièce (aucune story ne le demande ; à signaler) ; modifier la quantité ou la marge d’une ligne (story 17, décision 6) ; « Recalculer » (story 30).

## Tâches

### data

- `quotes.repository.ts` : `addQuoteLine(quoteId, line)` : ajoute la ligne seulement tant que le devis est un brouillon, dans une transaction (devis verrouillé `for update`, puis insertion) ; rend l’id de la ligne, ou `undefined` si le devis n’est plus un brouillon.
- Fake et contrat.

### business

- `quotes.validator.ts` :
  - `newQuoteLineSchema` : la pièce ponctuelle sans client ni objet (fichier tranché, bobine, imprimante, désignation, quantité, marge réelle) ; `newQuoteSchema` = client et objet + ces champs (inchangé) ; `checkNewQuoteLine`, `addQuoteLineValidator` (avec le numéro) ;
  - `newProductQuoteLineSchema` : produit, bobine, imprimante, quantité ; `checkNewProductQuoteLine`, `addProductQuoteLineValidator` ;
  - `newQuoteSearchValidator` (`quote`, 20 caractères au plus) et `quoteSearchValidator` (`line`, id de ligne) pour les paramètres d’adresse.
- `quotes.service.ts` :
  - `addQuoteLine(number, input)` : le brouillon de ce numéro, la ligne calculée par `priceLine` comme à la création (minutes préremplies, autres coûts à 0), ajoutée ; rend l’id de la ligne ; `QuoteNotDraft` hors brouillon ;
  - `addProductQuoteLine(number, input)` : la ligne d’un produit du catalogue, comme `createProductQuote` (G-code, nom, minutes, marge du produit) ;
  - la construction d’une ligne neuve et la lecture d’un produit, partagées avec `createQuote` et `createProductQuote`.
- `quotes.functions.ts` : `addQuoteLineFn`, `addProductQuoteLineFn` (POST).

### ui

- `/quotes/new` : `validateSearch` (`quote`) ; avec un numéro, le `loader` lit aussi le devis (`getQuoteFn`, introuvable → page introuvable) ; l’écran reçoit `addTo` : titre « Ajouter une pièce », rappel du devis (« Au devis D-… : client, objet. ») avec un lien retour, formulaire sans client ni objet, bouton « Ajouter la pièce », confirmation « Pièce ajoutée. », puis le devis s’ouvre sur la pièce ajoutée.
- `/quotes/$number` : `validateSearch` (`line`) ; l’écran ouvre la pièce de ce `line` ; « Ajouter une pièce » mène à `/quotes/new?quote=<numéro>`, sur un brouillon seulement.

## Critères et tests

| Critère                                                                                  | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Couche                                 |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| C1 · Brouillon + pièce ajoutée depuis un G-code → elle apparaît dans la liste des pièces | `addQuoteLine` : ligne calculée comme à la création, minutes préremplies, id rendu ; `addProductQuoteLine` : G-code, minutes et marge du produit ; refus hors brouillon, y compris envoyé entre-temps ; défauts (devis, fichier, bobine, imprimante, produit inconnus) ; erreurs typées (service) ; schémas (unitaire) ; `addQuoteLine` (contrat) ; formulaire sans client ni objet qui envoie la pièce au devis puis ouvre le devis sur la pièce ; lien « Ajouter une pièce » sur un brouillon seulement (jsdom) ; parcours complet (e2e) | service, unitaire, contrat, jsdom, e2e |
| C2 · Plusieurs pièces → le total HT est la somme des prix des lignes, avant ajustements  | `getQuote` d’un devis de deux pièces : sous-total et total = somme des prix de vente des lignes, coût de revient = somme ; l’alerte de stock compte les deux pièces (service) ; total affiché (jsdom) ; total après ajout = prix de la première pièce + prix de la seconde (e2e)                                                                                                                                                                                                                                                           | service, jsdom, e2e                    |
| C3 · Plusieurs pièces → en choisir une affiche son panneau                               | l’écran liste les deux pièces, ouvre la pièce du `line` donné, puis le panneau suit la pièce choisie (jsdom) ; clic sur chaque pièce (e2e)                                                                                                                                                                                                                                                                                                                                                                                                 | jsdom, e2e                             |

e2e : `e2e/quotes-add-piece.spec.ts`, en série ; il crée son propre devis avec `createDraftQuote`, puis ajoute une seconde pièce depuis un G-code d’un autre nom de pièce, et compare des valeurs relatives à ce devis (le total vaut la somme des prix de ses deux pièces, quels que soient les taux).

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Où l’on ajoute** : le prototype mène « Ajouter une pièce » à l’écran du nouveau devis (`goNew`). Le bouton ouvre donc `/quotes/new?quote=<numéro>`, le même écran (import, bobine, imprimante, « Cette pièce est », création de la bobine), sans client ni objet, qui appartiennent au devis. Pas de dialogue.
2. **Calcul** : la pièce ajoutée passe par le même calcul qu’à la création (`priceLine`, réglages du moment) ; minutes préremplies et autres coûts à 0 pour une pièce ponctuelle, minutes et marge du produit pour un produit. Les lignes déjà là ne sont pas recalculées (rien ne change sans « Recalculer », story 30).
3. **Brouillon seulement** : le bouton ne s’affiche que sur un brouillon ; le service refuse un devis qui n’est plus un brouillon (`QuoteNotDraft`, libellé existant), vérifié encore par l’écriture, qui verrouille le devis dans sa transaction. Un numéro inconnu dans l’adresse : page introuvable ; envoyé au serveur, un défaut.
4. **Textes** : titre « Ajouter une pièce » ; sous le titre « Au devis D-20261209-01 : Garage Moreau, Supports de téléphone. » et un lien « Retour au devis » ; bouton « Ajouter la pièce » (« Ajout de la pièce… » pendant l’envoi) ; confirmation « Pièce ajoutée. ».
5. **Arrivée sur le devis** : il s’ouvre sur la pièce ajoutée (`?line=<id>`), pour vérifier tout de suite son coût ; sans paramètre, la première pièce, comme avant.
6. **Paramètres d’adresse** : `quote` de 20 caractères au plus (comme le numéro dans le chemin) ; `line` un id entier positif ; une valeur invalide est ignorée (l’écran retombe sur un nouveau devis, ou sur la première pièce).
7. **Spec e2e** : la seconde pièce reprend le G-code de la première (même bobine, même imprimante, reconnues) sous un autre nom de pièce, en quantité différente ; les montants exacts sont prouvés par les tests de service.
