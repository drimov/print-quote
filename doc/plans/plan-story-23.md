# Plan · Story 23 · Chiffrer un produit du catalogue dans un devis

Issue #86. Branche `story-23`, depuis `dev`.

## Périmètre

- **Écrans** : `/quotes/new`, le choix « Cette pièce est » (« Un produit du catalogue » / « Une pièce ponctuelle »), le produit choisi dans le catalogue, la fiche de son G-code (bobine et imprimante reconnues ou à choisir), puis client, objet et quantité ; `/quotes/$number`, la ligne d’un produit (« Produit du catalogue », minutes affichées sans se saisir).
- **Entités** : aucune nouvelle ; `quote_lines` garde le produit dont la ligne vient (`productId`).
- **Ce qui existe** : les produits (stories 21 et 22 : `products.*`, `slicedFileId`, marge, minutes, archivage, `listProducts` sans les archivés) ; le devis d’une pièce ponctuelle (story 15) et son calcul complet (story 16 : `calculateLine`, `createQuote`, `lineView`) ; la reconnaissance de la bobine et de l’imprimante d’un fichier tranché (stories 13 et 14) ; l’affichage des minutes sans saisie (devis qui n’est plus un brouillon).
- **Ce qui manque** : le lien ligne → produit, la création d’un devis depuis un produit, la fiche du G-code d’un produit, le choix sur `/quotes/new`, la ligne d’un produit sur le devis.
- **Hors périmètre** : le prix au kg de la dernière bobine de la référence, l’alerte de stock selon la quantité (story 34) ; le total avec ajustements (story 18) ; modifier une ligne (story 17) ; plusieurs pièces (story 19).

## Tâches

### data

- `schema.ts` : `quote_lines.productId`, référence facultative à `products.id` (nulle pour une pièce ponctuelle) ; migration générée (`vp run db:generate`).
- `quotes.repository.ts` : rien à changer (la colonne suit le type de la ligne) ; le contrat vérifie que la ligne garde son produit. Le contrat des produits vide `products` en `cascade` (la table est désormais référencée).

### business

- `quotes.validator.ts` : `newProductQuoteSchema` depuis les tables : client, objet (comme une pièce ponctuelle), produit (« Choisissez le produit. »), bobine, imprimante, quantité (1 à 999) ; `checkNewProductQuote`.
- `quotes.service.ts` :
  - `createQuote(input, product?)` : un second paramètre facultatif, le produit dont la ligne vient (son id et ses minutes), à la place des minutes préremplies ;
  - `createProductQuote(input)` : lit le produit actif, puis `createQuote` avec son fichier tranché, son nom (désignation), sa marge réelle et ses minutes ; un produit archivé ou inconnu est un défaut ;
  - `QuoteLineView.fromProduct` ; `laborEditable` = brouillon et pièce ponctuelle.
- `sliced-file.service.ts` : `slicedFileView(file)`, sorti de `importSlicedFile` (imprimante reconnue, imprimantes, bobine) ;
- `products.service.ts` : `productSlicedFile(id)` : la fiche du G-code d’un produit actif.
- `quotes.functions.ts` : `createProductQuoteFn` (POST) ; `products.functions.ts` : `productSlicedFileFn` (GET).

### ui

- `/quotes/new` : le `loader` lit aussi les produits (`listProductsFn`) ; « Cette pièce est » au-dessus des deux colonnes ; en mode produit : à gauche la fiche du G-code du produit choisi, à droite client, objet, produit, quantité.
- `/quotes/$number` : « Produit du catalogue » sur la pièce ; minutes en lecture avec « Minutes du produit, à modifier dans Produits. ».

## Critères et tests

| Critère                                                                                    | Tests                                                                                                                                                                                                                | Couche                                 |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Produit ajouté à un devis → la ligne reprend son G-code, ses minutes, sa marge réelle | `createProductQuote` (service) ; `productSlicedFile` (service) ; schéma (unitaire) ; ligne gardant son produit (contrat) ; le formulaire montre le G-code du produit et envoie le produit (jsdom) ; devis créé (e2e) | service, unitaire, contrat, jsdom, e2e |
| C2 · Minutes du produit modifiées → un nouveau devis reprend les nouvelles minutes         | `createProductQuote` après `updateProduct` (service) ; nouveau devis après modification (e2e)                                                                                                                        | service, e2e                           |
| C3 · Ligne de produit sur un brouillon → minutes affichées sans se saisir                  | `laborEditable` faux, `fromProduct` vrai (service) ; minutes en lecture, sans champ, avec la note (jsdom, e2e)                                                                                                       | service, jsdom, e2e                    |
| C4 · Produit modifié ou archivé → le devis ne change pas                                   | devis relu identique après modification (nom, G-code, minutes, marge) et archivage (service) ; devis rouvert après modification et archivage (e2e)                                                                   | service, e2e                           |
| C5 · Produit archivé → pas proposé pour un nouveau devis                                   | `createProductQuote` et `productSlicedFile` refusent un produit archivé (service) ; la liste du formulaire n’a pas le produit archivé (jsdom, e2e)                                                                   | service, jsdom, e2e                    |

e2e : `e2e/quotes-catalog-product.spec.ts`, en série, des noms uniques par exécution.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Le lien au produit** : la ligne garde `productId` (nul pour une pièce ponctuelle) ; c’est lui qui rend ses minutes non saisissables (prototype : `laborEditable = !fromCatalog && brouillon`) et affiche « Produit du catalogue ». Le reste vient de l’instantané déjà gardé par la ligne (fichier tranché, nom, marge, minutes, montants) : modifier le produit (même son G-code, qui crée un nouveau fichier tranché, story 22) ou l’archiver ne change pas le devis.
2. **Réutilisation** : `createQuote` reçoit seulement un second paramètre facultatif (le produit et ses minutes) ; `calculateLine` ne change pas. `createProductQuote` lit le produit et appelle `createQuote`.
3. **Désignation** : le nom du produit ; **marge réelle** : celle du produit, sans saisie sur `/quotes/new` (prototype : produit et quantité seulement).
4. **Objet** : prérempli avec le nom du produit choisi, tant que l’imprimeur ne l’a pas changé (comme le nom de la pièce pour une pièce ponctuelle).
5. **« Cette pièce est »** : au-dessus des deux colonnes, visible avant le G-code, « Une pièce ponctuelle » choisi au départ (prototype : `kind: 'oneoff'`). Le prototype le place dans le formulaire, après le dépôt d’un G-code ; un produit a déjà son G-code, il n’en demande pas. Changer de choix repart d’un formulaire vide.
6. **Bobine et imprimante d’un produit** : reconnues depuis le G-code du produit comme pour une pièce ponctuelle (même fiche, même « Créer la bobine ») : la fiche du G-code du produit est lue par le serveur au choix du produit (`productSlicedFileFn`).
7. **Avant le choix d’un produit** : la colonne de gauche invite à le choisir ; « Calculer le devis » demande « Choisissez le produit. » (les messages bobine et imprimante attendent le produit).
8. **Produit archivé** : la liste vient de `listProducts` (sans les archivés, story 22) ; un produit archivé entre-temps envoyé au serveur est un défaut (message générique), comme une bobine ou une imprimante inconnue.
9. **Minutes en lecture** : celles d’un devis envoyé (étapes à 0 minute omises), suivies de « Minutes du produit, à modifier dans Produits. » (prototype).
10. **Contrat des produits** : `products` est référencée par `quote_lines` ; son contrat la vide en `cascade`, comme les clients et les bobines (les contrats tournent l’un après l’autre).
11. **Spec e2e** : elle prépare imprimante, bobine et client avec `createQuote` de `e2e/helpers.ts`, dont le G-code étiqueté est sorti dans `taggedGcode(tag)` pour servir aussi au produit ; les montants exacts sont prouvés par les tests unitaires, la spec compare le devis avant et après la modification du produit.
