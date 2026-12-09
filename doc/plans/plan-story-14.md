# Plan · Story 14 · Reconnaître ou créer la bobine du G-code

Issue #77. Branche `story-14`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/new`, la ligne « Bobine » de la fiche du fichier tranché, le message sous la fiche et « Créer la bobine » (fiche « Nouvelle bobine » partagée, préremplie depuis le G-code) ; la ligne « Filament » montre le poids recalculé quand la densité de la bobine diffère de celle du profil.
- **Entités** : aucune nouvelle. La bobine (`spools`) garde en plus la densité du profil du G-code dont elle a été créée (voir Décisions).
- **Ce qui existe** : l’import du G-code (story 13) et la fiche du fichier tranché ; la ligne « Bobine » et « Créer la bobine » sur fixtures (`new-quote.fixtures.ts`) ; les bobines, leur restant depuis la dernière pesée et leur formulaire partagé (`spool-form-dialog.tsx`, stories 8 à 10).
- **Ce qui manque** : la reconnaissance de la bobine (3 cas de `INTENT.md`), la création de la bobine depuis le G-code et sa reconnaissance aux imports suivants, l’avertissement de stock calculé, le recalcul du poids depuis le volume.
- **Hors périmètre** : le reste du formulaire du devis et la quantité saisie (story 15) ; le changement de bobine d’une ligne de devis (story 15).

## Tâches

### data

- `schema.ts` : colonne `densityThousandths` (entier, `null` permis) sur `spools`. Migration générée.
- `spool.repository.ts` : `NewSpool` porte la densité ; `updateSpool` ne la change pas. Le fake suit ; le test de contrat couvre la densité gardée à l’ajout et à la modification.
- `spool.seed.ts` : bobines de démonstration sans densité.

### business

- `spool.service.ts` : `SpoolInput` accepte une densité facultative (`null` par défaut) ; `SpoolView` la porte.
- `sliced-file.service.ts` :
  - `filamentHundredthsGrams(file, density)` : le poids du G-code, ou volume × densité de la bobine quand elle diffère du profil ;
  - `matchSpool(file, stock, quantity)` : les 3 cas (`recognized`, `choose`, `unknown`), chaque bobine proposée avec son poids pour ce fichier et son manque de stock pour la quantité ;
  - `importSlicedFile` rend aussi la bobine reconnue (`spool`) ;
  - `addSpoolFromSlicedFile(slicedFileId, spool)` : ajoute la bobine avec la densité du profil du fichier, puis rend la nouvelle reconnaissance.
- `sliced-file.validator.ts` : `spoolFromSlicedFileValidator` (id du fichier tranché + schéma de la bobine).
- `sliced-file.functions.ts` : `addSpoolFromSlicedFileFn` (POST).

### ui

- `/quotes/new` : la ligne « Bobine » affiche la bobine reconnue (pastille et nom, icône d’avertissement si le stock manque) ; « Choisir » parmi les bobines de même matériau et même marque ; « Aucune bobine en stock » sinon. Message et « Créer la bobine » sous la fiche dans les deux derniers cas. La fiche « Nouvelle bobine » est préremplie (matériau, marque, teinte du G-code) ; une fois enregistrée, la bobine est reconnue.
- `new-quote.fixtures.ts` perd la bobine (gardé pour le formulaire du devis).

## Critères et tests

| Critère                                                                                                               | Tests                                                                                                                                                                                                                                                                                           | Couche                                 |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Même matériau, marque et code couleur → la bobine est choisie                                                    | `matchSpool` reconnaît la bobine (casse et espaces ignorés, archivée exclue, la dernière ajoutée parmi plusieurs) (service) ; `importSlicedFile` rend la bobine reconnue (service) ; la fiche affiche la bobine et « Bobine et imprimante reconnues… » (jsdom)                                  | service, jsdom                         |
| C2 · Même matériau et marque, autre code couleur → choisir parmi elles ou créer                                       | `matchSpool` rend les bobines à choisir, seulement celles du matériau et de la marque (service) ; la fiche propose « Bobine » parmi elles et « Créer la bobine » (jsdom) ; choisir la bobine (e2e)                                                                                              | service, jsdom, e2e                    |
| C3 · Aucune bobine de ce matériau et de cette marque → « Créer la bobine » préremplie ; un G-code suivant la retrouve | `matchSpool` rend `unknown` (service) ; `addSpoolFromSlicedFile` ajoute la bobine avec la densité du profil et la reconnaît (service) ; `densityThousandths` gardée (contrat) ; validateur (unitaire) ; fiche préremplie, enregistrée, reconnue, puis retrouvée à l’import suivant (jsdom, e2e) | service, contrat, unitaire, jsdom, e2e |
| C4 · Stock insuffisant pour la quantité → icône d’avertissement, détail au survol ou au toucher                       | `matchSpool` signale le manque (poids d’une pièce × quantité contre le restant) et pas à égalité (service) ; icône, détail au toucher et au survol (jsdom) ; après une pesée, l’icône apparaît (e2e)                                                                                            | service, jsdom, e2e                    |
| C5 · Densité de la bobine différente du profil → poids recalculé depuis le volume                                     | `filamentHundredthsGrams` (service) ; `matchSpool` donne le poids recalculé (service) ; la ligne « Filament » affiche le poids recalculé et la note (jsdom, e2e)                                                                                                                                | service, jsdom, e2e                    |

e2e : `e2e/quotes-spool.spec.ts`, en série, sur un matériau et une marque propres à la spec (le G-code synthétique modifié en mémoire), pour ne pas croiser les bobines des autres specs lancées en parallèle.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Densité de la bobine** : la bobine n’a pas de champ densité (« Rien d’autre n’est saisi »). Elle garde la densité du profil du G-code dont elle a été créée par « Créer la bobine » (valeur lue, jamais saisie ni affichée) ; une bobine saisie à la main n’en a pas (`null`) et prend celle du profil, donc aucun recalcul. Le critère C5 s’applique quand un G-code suivant a un profil d’une autre densité.
2. **Poids recalculé** = volume (centièmes de cm³) × densité (millièmes de g/cm³), arrondi au centième de gramme. Une note « Poids recalculé depuis le volume, à la densité de la bobine. » l’indique sous la fiche.
3. **Comparaison** : matériau et marque sans tenir compte de la casse ni des espaces en trop (comme le modèle d’imprimante) ; code couleur sans tenir compte de la casse (`#F2701D` = `#f2701d`). Seules les bobines non archivées comptent.
4. **Plusieurs bobines identiques** (même référence) : la dernière ajoutée est choisie, comme le prix au kg pris sur « la dernière bobine achetée de cette référence ».
5. **Quantité** : 1, la valeur du formulaire sur fixtures (la quantité saisie vient avec la story 15). Besoin = poids d’une pièce (poids du fichier / copies par plateau) × quantité (`INTENT.md`, Ligne de devis), comparé au restant de la bobine ; à égalité le stock suffit.
6. **Avertissement** : « Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock » (texte du prototype), dans le popover existant, au survol ou au toucher ; aussi à côté de la bobine choisie dans le cas 2.
7. **Cas 2** (absent du prototype) : la ligne « Bobine » devient un choix (`aria-label` « Bobine », « Choisir »), comme l’imprimante ; sous la fiche, « Le G-code demande PETG Prusament, couleur #F2701D : aucune bobine de cette couleur. Choisissez la bobine ou créez-la. » avec « Créer la bobine ». Le choix reste à l’écran (il appartient à la ligne, story 15).
8. **Fiche préremplie** : matériau, marque, et la teinte du G-code (en minuscules pour le sélecteur de couleur) ; si elle est dans la palette, son nom vient avec, sinon seul le nom de la couleur reste à saisir. Une fois enregistrée (« Bobine ajoutée. »), la reconnaissance est refaite par le serveur et la bobine s’affiche.
9. **Fichier tranché introuvable** à la création (id inconnu) : défaut technique (message générique), pas une erreur métier : l’écran envoie toujours l’id qu’il vient de recevoir.
