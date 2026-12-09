# Plan · Story 21 · Ajouter un produit au catalogue

Issue #84. Branche `story-21`, depuis `dev`.

## Périmètre

- **Écran** : `/products`, la liste des produits en cartes (nom, filament et poids d’une pièce, imprimante, temps et copies du plateau, réglages d’impression, marge réelle), l’état vide, et le formulaire « Nouveau produit » (nom, G-code du plateau, marge réelle, minutes de main-d’œuvre des six étapes).
- **Entité** : `product` (table `products`), qui renvoie au fichier tranché (`sliced_files`) de son plateau.
- **Ce qui existe** : l’écran sur fixtures (story `code-screens`) ; l’import du G-code (story 13) : `readGcode`, `importSlicedFile`, `importSlicedFileFn`, qui garde les valeurs lues dans `sliced_files` ; `FormDialog`, `FormField`, `ListPageHeader`, `EmptyPanel`.
- **Ce qui manque** : la table et son repository, le service, le schéma partagé formulaire / serveur, les server functions, l’écran branché sur la base, le choix du G-code dans le formulaire.
- **Hors périmètre** : modifier et archiver un produit (story 22) ; le prix d’une pièce, qui demande le calcul d’un devis (stories 15 et 16) ; le choix de la bobine et de l’imprimante d’après le G-code (ligne de devis, stories 14 et 15).

## Tâches

### data

- `schema.ts` : table `products` : `name`, `slicedFileId` (référence `sliced_files.id`), les minutes des six étapes (`designMinutes`, `slicerMinutes`, `launchMinutes`, `removalMinutes`, `finishingMinutes`, `qualityMinutes`), `realMarginPercent` ; migration générée (`vp run db:generate`).
- `products.repository.ts` : `addProduct(fields)` (rend l’id) ; `listProducts` (chaque produit avec son fichier tranché, dans l’ordre d’ajout). Le fake (`products.repository.fake.ts`) lit les fichiers tranchés par `getSlicedFile` du repository `sliced-file` (son fake dans les tests de service et d’écran) ; le contrat couvre les deux.

### business

- `products.validator.ts` : `newProductSchema` depuis la table (`createInsertSchema`) : nom obligatoire, 80 caractères au plus ; G-code obligatoire (id d’un fichier tranché) ; minutes entières, 0 ou plus ; marge réelle entière de 0 à 95 % ; `defaultMinutes` (0, 10, 5, 3, 5, 2) ; `checkProduct` pour le formulaire.
- `products.service.ts` : `addProduct` ; `listProducts` prêt à afficher : filament (matériau et marque), poids d’une pièce (poids du plateau / copies), imprimante (modèle du G-code), temps du plateau en minutes, copies, réglages d’impression, marge.
- `products.functions.ts` : `listProductsFn` (GET), `addProductFn` (POST, schéma partagé). Le G-code passe par `importSlicedFileFn` (story 13), sans nouvelle fonction.

### ui

- `/products` : le `loader` lit `listProductsFn` ; fixtures supprimées.
- `products-screen.tsx` : cartes depuis la base, état vide, formulaire.
- `product-form-dialog.tsx` : le formulaire « Nouveau produit », minutes préremplies, G-code choisi puis lu par le serveur (nom du fichier et réglages d’impression affichés), contrôle avant envoi avec le schéma partagé, toast puis `router.invalidate()`.
- `gcode-import.ts` (partagé, `src/routes/-components/`) : la lecture d’un G-code côté écran (refus au-delà de 50 Mo, envoi, toast d’erreur), sortie de `new-quote-screen.tsx` pour servir aussi au produit.
- `lib/format.ts` : `formatPrintSettings` (« 0,20 mm · 25 % · 4 parois »), employé par le nouveau devis et la carte produit.

## Critères et tests

| Critère                                                                                    | Tests                                                                                                                                                                                                                                                                       | Couche                                 |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Nom, G-code et marge enregistrés → le produit apparaît avec ses réglages d’impression | `addProduct` / `listProducts` (contrat) ; `listProducts` prêt à afficher (service) ; `formatPrintSettings` (unitaire) ; le formulaire lit le G-code, enregistre, confirme ; la carte affiche les réglages (jsdom) ; enregistrer puis voir la carte après rechargement (e2e) | contrat, service, unitaire, jsdom, e2e |
| C2 · Minutes préremplies (0, 10, 5, 3, 5, 2) et modifiables                                | `defaultMinutes` (unitaire) ; le formulaire s’ouvre avec les minutes préremplies, une minute modifiée est enregistrée (jsdom, service) ; minutes préremplies dans le navigateur (e2e)                                                                                       | unitaire, jsdom, e2e                   |
| C3 · Sans nom, ou nom de plus de 80 caractères → refusé                                    | schéma : nom vide, 81 caractères (unitaire) ; le formulaire refuse et n’envoie rien (jsdom)                                                                                                                                                                                 | unitaire, jsdom                        |
| C4 · Marge réelle au-dessus de 95 % → refusée                                              | schéma : 96 % refusé, 0 et 95 % acceptés (unitaire) ; le formulaire refuse 96 % (jsdom)                                                                                                                                                                                     | unitaire, jsdom                        |
| C5 · Aucun produit → l’état vide invite à en ajouter un                                    | état vide (jsdom, e2e)                                                                                                                                                                                                                                                      | jsdom, e2e                             |

e2e : `e2e/products-add.spec.ts`, en série ; `products` ajoutée au `truncate` de `e2e/global-setup.ts`.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **G-code du produit** : le formulaire importe le G-code avec `importSlicedFileFn` (story 13) ; le produit garde l’id du fichier tranché créé (`slicedFileId`), donc ses valeurs lues, pas le fichier. Le champ « G-code du plateau » du prototype (texte) devient un choix de fichier.
2. **G-code obligatoire** : un produit sans G-code ne peut pas être chiffré ; « Importez le G-code du plateau. » s’affiche sinon. La marge réelle est obligatoire aussi (« La marge réelle va de 0 à 95 %. »).
3. **Marge réelle** : un pourcentage entier de 0 à 95 % (`INTENT.md`, Ligne de devis et Contraintes), saisi « 50 % » ou « 50 ».
4. **Minutes** : nombre entier, 0 ou plus, sans maximum (`INTENT.md`, Ligne de devis) ; saisies « 10 min » ou « 10 », préremplies « 0 min », « 10 min »… comme le prototype. Les six étapes et leurs libellés sont ceux du prototype.
5. **Prix d’une pièce** : la ligne est masquée sur la carte, jusqu’au calcul d’un devis (stories 15 et 16), plutôt qu’un tiret qui ressemblerait à une valeur manquante.
6. **« Modifier » et « Archiver »** : retirés des cartes jusqu’à la story 22 ; « Archives (0) » reste dans l’en-tête (composant partagé), vide.
7. **Carte** : filament = matériau et marque du G-code (« PETG Prusament ») : la bobine n’est choisie que sur la ligne de devis ; poids d’une pièce = poids du plateau / copies, en grammes à 2 décimales comme le résumé du G-code ; imprimante = modèle lu dans le G-code (« Imprimante non indiquée » sans modèle) ; temps du plateau en heures et minutes (« 2 h 05 »), arrondi à la minute.
8. **État vide** : le texte du prototype (« un produit se crée à partir d’une pièce déjà chiffrée ») ne décrit pas ce que fait la story ; il devient « Aucun produit. Ajoutez-en un avec le G-code de son plateau et sa marge réelle. », à côté du bouton « Ajouter un produit ».
9. **Ordre** : les produits dans l’ordre d’ajout.
10. **Seed** : aucun ; un produit demande un vrai G-code, le catalogue part vide.
11. **Lecture du G-code partagée** : la logique d’écran du dépôt du nouveau devis (taille, envoi, toast) est sortie dans `src/routes/-components/gcode-import.ts` plutôt que copiée ; le comportement du nouveau devis ne change pas.
12. **Contrat des fichiers tranchés** : `products` référence `sliced_files`, qui ne peut plus être vidée par `truncate` sans vider les produits, et les deux contrats tournent en parallèle sur la même base. Le contrat `sliced-file` ne vide donc plus sa table (chaque test ne relit que ses lignes) et cherche l’id inconnu au plus grand entier de la colonne ; le contrat `products` ne vide que `products`.
13. **Fake des produits** : la règle de lint interdit qu’un fake en importe un autre ; le fake lit donc les fichiers tranchés par le repository `sliced-file`, remplacé par son fake là où les tests le mockent. Dans le contrat, les deux implémentations lisent les fichiers tranchés de la base.
14. **« 1 paroi »** : `formatPrintSettings` accorde « paroi » au singulier pour une seule paroi ; le résumé du nouveau devis l’emploie aussi.
15. **Spec e2e** : un fichier à elle, `e2e/products-add.spec.ts` (aucune autre spec ne crée de produit), en série : l’état vide d’abord, puis l’enregistrement, puis le refus (nom vide, marge à 96 %).
