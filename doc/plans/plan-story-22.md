# Plan · Story 22 · Modifier ou archiver un produit

Issue #85. Branche `story-22`, depuis `dev`.

## Périmètre

- **Écran** : `/products` : les boutons « Modifier » et « Archiver » de chaque carte (retirés en story 21), le formulaire « Modifier : <nom> » prérempli, le panneau Archives avec « Restaurer ».
- **Entités** : aucune nouvelle ; la table `products` gagne `archivedAt`.
- **Ce qui existe** : la liste, le formulaire « Nouveau produit », le schéma partagé `newProductSchema`, `ListPageHeader` (Archives, `onRestore`) ; le modèle des imprimantes (story 5) pour la modification par dialogue prérempli, l’archivage et la restauration.
- **Ce qui manque** : la colonne d’archivage et sa migration, les opérations de repository (modifier, archiver, restaurer, lister les archives), le service, le schéma de modification, les server functions, l’écran.
- **Hors périmètre** : « les devis qui l’utilisent ne changent pas » (`INTENT.md`) relève de la story 23, quand un devis reprend un produit ; aucun devis n’utilise encore de produit.

## Tâches

### data

- `schema.ts` : `products.archivedAt` (`timestamp` avec fuseau, nul pour un produit actif) ; migration générée (`vp run db:generate`).
- `products.repository.ts` : `listProducts` ne rend que les produits actifs ; `listArchivedProducts` (le dernier archivé d’abord) ; `updateProduct(id, fields)` ; `archiveProduct(id, at)` ; `restoreProduct(id)`. Le fake suit, le contrat couvre les deux.

### business

- `products.validator.ts` : `newProductSchema` sans `archivedAt` ; `updateProductValidator` (id + champs du formulaire) ; `productIdValidator`.
- `products.service.ts` : `ProductRow` porte aussi l’id et le nom du fichier tranché et les minutes des six étapes (préremplissage du formulaire) ; `updateProduct`, `archiveProduct` (heure de l’horloge Effect), `restoreProduct`, `listArchivedProducts` (jour d’archivage au fuseau Europe/Paris, « 12 oct. »).
- `products.functions.ts` : `listArchivedProductsFn`, `updateProductFn`, `archiveProductFn`, `restoreProductFn`.

### ui

- `/products` : le `loader` lit aussi les archives ; la route passe les nouvelles fonctions.
- `products-screen.tsx` : « Modifier » et « Archiver » sur chaque carte ; Archives avec « Restaurer » ; toasts puis `router.invalidate()`.
- `product-form-dialog.tsx` : un produit à modifier, prérempli (nom, G-code et ses réglages, marge, minutes), titre « Modifier : <nom> ».

## Critères et tests

| Critère                                                                          | Tests                                                                                                                                                                                                                                                                                          | Couche                                 |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Nom, minutes ou marge modifiés → le catalogue affiche les nouvelles valeurs | `updateProduct` (contrat) ; modification puis liste (service) ; formulaire prérempli, enregistré, confirmé, la carte montre les nouvelles valeurs ; refus d’une marge à 96 % en modification ; message générique en cas d’échec (jsdom) ; modifier puis voir la carte après rechargement (e2e) | contrat, service, unitaire, jsdom, e2e |
| C2 · Retiré du catalogue → archivé, dans Archives                                | `archiveProduct`, `listArchivedProducts` (contrat) ; archivage à l’heure de l’horloge, jour au fuseau Europe/Paris, ordre des archives (service) ; « Archiver » confirme, la carte disparaît, Archives (1) avec le jour (jsdom) ; archiver puis voir dans Archives après rechargement (e2e)    | contrat, service, jsdom, e2e           |
| C3 · Restauré → revient dans le catalogue                                        | `restoreProduct` (contrat, service) ; « Restaurer » confirme, la carte revient (jsdom, e2e)                                                                                                                                                                                                    | contrat, service, jsdom, e2e           |

e2e : `e2e/products-edit-archive.spec.ts`, en série, un nom de produit unique par exécution.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **G-code modifiable** : oui. Le prototype garde le champ « G-code du plateau » dans le formulaire de modification, prérempli avec le fichier du produit, et `INTENT.md` compte le G-code parmi les valeurs du produit. Choisir un autre fichier le lit comme à l’ajout et remplace le fichier tranché du produit ; l’ancien fichier tranché reste en base. Les devis déjà faits ne changent pas (story 23 : un devis garde ses propres valeurs).
2. **Formulaire** : le même que « Nouveau produit », prérempli, titré « Modifier : <nom> » (prototype) ; le même schéma, avec l’id en plus (`updateProductValidator`).
3. **Toasts** : modification « Produit modifié : les prochains devis reprennent ses nouvelles valeurs. » (le prototype ne cite que les minutes ; la story modifie aussi nom et marge) ; archivage « <nom> archivé : retiré du catalogue, les devis qui l’utilisent ne changent pas. » (prototype) ; restauration « <nom> restauré. ».
4. **Archives** : « archivé le 12 oct. » (prototype), le dernier archivé d’abord, jour au fuseau Europe/Paris, comme les imprimantes.
5. **Pas de confirmation** avant d’archiver : l’archivage se défait par « Restaurer », comme pour les imprimantes et les bobines.
6. **Liste des produits** : seuls les produits actifs ; un produit archivé n’est plus listé (il ne sera pas proposé à un nouveau devis, story 23).
7. **Spec e2e de la story 21** : le test de l’état vide de `e2e/products-add.spec.ts` ne peut plus tourner en parallèle d’une spec qui crée des produits (les fichiers tournent en parallèle sur la même base) ; il est retiré (l’état vide reste prouvé en jsdom), et le refus ne compte plus les cartes de tout le catalogue mais vérifie qu’aucun toast « Produit ajouté. » n’apparaît.
