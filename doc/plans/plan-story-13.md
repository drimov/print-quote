# Plan · Story 13 · Importer un G-code

Issue #76. Branche `story-13`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/new`, la zone « Déposez le G-code exporté d’OrcaSlicer » (bouton « Choisir un fichier » et dépôt du fichier), puis la fiche du fichier tranché : miniature, nom du fichier, slicer, filament (g) et matériau, supports, temps d’impression, bobine, imprimante, pièces sur le plateau, réglages d’impression (« 0,20 mm · 25 % · 4 parois ») ; la désignation du formulaire préremplie avec le nom de la pièce.
- **Entité créée** : `slicedFile` (table `sliced_files`) : les valeurs lues dans le G-code et la plus grande miniature, pas le fichier (`INTENT.md`, Fichier tranché).
- **Ce qui existe** : l’écran sur fixtures (`new-quote.fixtures.ts`), son test d’écran ; les imprimantes en base (story 4).
- **Ce qui manque** : la lecture du G-code (règle métier pure), le refus d’un fichier de plus de 50 Mo (client et serveur), l’envoi du fichier par une server function, l’enregistrement du fichier tranché, la reconnaissance de l’imprimante par son modèle et son choix sinon.
- **Hors périmètre** : la reconnaissance ou la création de la bobine (story 14 : la ligne « Bobine » et « Créer la bobine » restent sur fixtures) ; le devis lui-même, le client, l’objet prérempli, la marge, la quantité, « Calculer le devis » (story 15 : le formulaire reste sur fixtures, sauf la désignation) ; la devise (story 3).

## Tâches

### data

- `schema.ts` : la table `sliced_files` (id en identité ; nom du fichier, slicer, nom de la pièce, copies ; filament en centièmes de mm, de cm³ et de g ; temps en secondes ; matériau, marque, code couleur ; diamètre en centièmes de mm, densité en millièmes de g/cm³ ; modèle d’imprimante ; supports activés et type ; hauteur de couche en µm, remplissage en %, parois ; miniature en data URL, `null` sans miniature). Migration générée.
- `sliced-file.repository.ts` : `addSlicedFile(values)` (rend la ligne créée), `getSlicedFile(id)` (`undefined` s’il n’existe pas). Le fake suit ; le test de contrat couvre les deux.

### business

- `sliced-file.validator.ts` : `gcodeMaxBytes` (50 Mo) et `isGcodeTooLarge(bytes)`, partagés par l’écran et le service ; `gcodeUploadValidator` (Standard Schema) : un `FormData` dont le champ `file` est un fichier.
- `sliced-file.service.ts` :
  - `readGcode(fileName, text)` : lit les valeurs du G-code d’OrcaSlicer ; `UnreadableGcode` s’il en manque une ou qu’une valeur est illisible ;
  - `importSlicedFile(file)` : `GcodeTooLarge` au-delà de 50 Mo, sinon lit, enregistre le fichier tranché, reconnaît l’imprimante par son modèle et rend la fiche avec la liste des imprimantes à choisir.
- `sliced-file.functions.ts` : `importSlicedFileFn` (POST, `FormData`), qui rend `{ ok: true, value }` ou `{ ok: false, error: <tag> }` via `toResult` (nouveau, `src/services/result.ts`, réutilisé par `runResultOnFakes` dans les tests).
- `labels.ts` : les libellés de `GcodeTooLarge`, `UnreadableGcode` et des types de supports.

### ui

- `format.ts` : `formatDuration` (« 1 h 12 min 55 s »), `formatHundredths` (« 16,65 g »), `formatLayerHeight` (« 0,20 mm »).
- `/quotes/new` : le `loader` garde les fixtures pour le reste de l’écran ; l’écran reçoit `importGcode` (la server function) ; « Choisir un fichier » ouvre le sélecteur, le dépôt d’un fichier marche aussi ; un fichier de plus de 50 Mo est refusé avant l’envoi (`toast.error`) ; une erreur du serveur s’affiche par son libellé.
- La fiche affiche les valeurs lues, la miniature à la place de l’icône ; l’imprimante reconnue par son modèle, sinon un choix « Imprimante » parmi les imprimantes, avec le modèle lu.
- `new-quote.fixtures.ts` perd le fichier tranché (gardé pour la bobine et le formulaire).

## Critères et tests

| Critère                                                                                                                                            | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Couche                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · G-code d’OrcaSlicer → filament (g), temps, matériau, imprimante, copies, miniature                                                            | `readGcode` lit chaque valeur du G-code synthétique, compte les copies, garde la plus grande miniature, refuse un G-code incomplet ou illisible (service) ; `importSlicedFile` enregistre le fichier tranché (service) ; `addSlicedFile` / `getSlicedFile` (contrat) ; `formatDuration`, `formatHundredths` (unitaire) ; la fiche affiche les valeurs et la miniature après le choix du fichier, une erreur de lecture par son libellé (jsdom) ; importer le G-code synthétique (e2e) | service, contrat, unitaire, jsdom, e2e |
| C2 · Fichier > 50 Mo refusé avec un message                                                                                                        | `isGcodeTooLarge` (unitaire) ; `importSlicedFile` rend `GcodeTooLarge` sans rien enregistrer (service) ; l’écran refuse le fichier sans l’envoyer, avec le message (jsdom)                                                                                                                                                                                                                                                                                                            | unitaire, service, jsdom               |
| C3 · Modèle d’imprimante connu → reconnue ; sinon je la choisis                                                                                    | `importSlicedFile` reconnaît l’imprimante (casse et espaces ignorés), ou rend `null` et les imprimantes à choisir (service) ; la fiche affiche l’imprimante reconnue, ou le choix parmi les imprimantes (jsdom) ; sans l’imprimante, la choisir ; après l’avoir ajoutée, la voir reconnue (e2e)                                                                                                                                                                                       | service, jsdom, e2e                    |
| C4 · Supports et réglages d’impression (« 0,20 mm · 25 % · 4 parois »)                                                                             | `readGcode` lit supports, type, couche, remplissage, parois (service) ; `formatLayerHeight` (unitaire) ; la fiche affiche « Oui, arborescents (auto) » et « 0,20 mm · 25 % · 4 parois » (jsdom) ; importer, les voir (e2e)                                                                                                                                                                                                                                                            | service, unitaire, jsdom, e2e          |
| Désignation préremplie avec le nom de la pièce (`INTENT.md` : le nom de la pièce préremplit la désignation et l’objet ; l’objet passe en story 15) | `readGcode` lit le nom de la pièce sans son extension (service) ; la désignation est préremplie (jsdom, e2e)                                                                                                                                                                                                                                                                                                                                                                          | service, jsdom, e2e                    |

e2e : `e2e/quotes-import-gcode.spec.ts`, en série ; `sliced_files` ajouté au `truncate` de `e2e/global-setup.ts`.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype, du G-code réel et de l’existant :

1. **Clés lues** (format réel d’OrcaSlicer 2.4.2) : pied `; filament used [mm|cm3|g] = …`, `; estimated printing time (normal mode) = 1h 12m 55s` ; config `; filament_type`, `filament_vendor`, `filament_colour`, `filament_density`, `filament_diameter`, `printer_model`, `enable_support`, `support_type`, `layer_height`, `sparse_infill_density`, `wall_loops` (`; clé = valeur`) ; en-tête `; generated by OrcaSlicer 2.4.2 on …` ; objets `; printing object <nom>.stl id:<n> copy <n>` ; miniatures `; thumbnail begin LxH taille` (PNG) ou `; thumbnail_JPG begin` (JPG).
2. **G-code illisible** : une valeur requise absente ou illisible (un G-code d’un autre slicer, un fichier quelconque) → erreur métier `UnreadableGcode`, « Ce fichier n’est pas un G-code d’OrcaSlicer lisible… ». Seule la miniature est facultative (icône du prototype à la place).
3. **Plusieurs filaments** (valeurs séparées par `;`) : le premier profil ; les quantités de filament séparées par des virgules sont additionnées. Une pièce utilise un seul filament (`INTENT.md`).
4. **Copies** : le nombre d’instances distinctes (`id`, `copy`) des lignes `; printing object` ; 1 sans étiquette d’objet. **Nom de la pièce** : celui du premier objet, sans son extension 3D (`.stl`, `.3mf`, `.obj`, `.step`, `.stp`, `.amf`) ; sans objet, le nom du fichier sans `.gcode`.
5. **Miniature** : la plus grande seulement, gardée en data URL (`data:image/png;base64,…`), affichée à la place de l’icône de la fiche, avec « miniature lue » après le slicer (prototype).
6. **50 Mo** = 50 × 1 024 × 1 024 octets (la taille que les systèmes affichent « 50 Mo »). Refusé côté client avant l’envoi et côté serveur (`GcodeTooLarge`), message par `toast.error`.
7. **Unités** : entiers à l’échelle (centièmes, millièmes, µm, secondes), comme les centimes du projet ; lus depuis le texte sans passer par un flottant.
8. **Imprimante reconnue** : modèle identique, sans tenir compte de la casse ni des espaces en trop. Non reconnue : la ligne « Imprimante » devient un choix parmi les imprimantes, avec « Modèle du G-code : … non reconnu, choisissez l’imprimante. » ; le choix reste à l’écran (il appartient à la ligne de devis, story 15).
9. **Matériau** : affiché avec le filament (« 11,34 g · PETG »), la ligne « Bobine » restant aux fixtures de la story 14.
10. **Enregistrement** : le fichier tranché est enregistré dès l’import (l’entité de la story) ; la ligne de devis s’y rattachera en story 15. Un import abandonné laisse sa ligne.
11. **Envoi** : `FormData` (champ `file`) vers une server function POST ; le résultat est `{ ok, value }` ou `{ ok: false, error: <tag> }`, pour que l’écran affiche le libellé du tag (`toResult`, `src/services/result.ts`, avant `run`). Le schéma Effect décode le `FormData` en `File` (`gcodeUploadSchema`, Standard Schema pour la server function, `decodeGcodeUpload` pour les tests).
12. **Objet du devis** : reste sur fixtures (critère déplacé en story 15) ; seule la désignation est préremplie dans cette story (l’objet suit en story 15, décision 12).
13. **Supports** : « Oui, arborescents (auto) » (prototype), « Oui, normaux (auto) », « … (manuels) », « Non » ; un type inconnu affiche « Oui ».
14. **Échantillon** : un G-code synthétique versionné (`src/services/__tests__/fixtures/sample.gcode`), avec les clés et le format du G-code réel d’OrcaSlicer 2.4.2 (non versionné). Le G-code réel a été vérifié lisible par `readGcode` (test local non versionné).
15. **Modèle d’imprimante vide ou absent** (profil d’imprimante personnalisé dans OrcaSlicer) : le G-code est lu, le modèle gardé vide, aucune imprimante n’est reconnue et l’imprimeur la choisit (`INTENT.md` : « L’imprimante est reconnue par son modèle ; sinon l’imprimeur la choisit. »). Message : « Imprimante non indiquée dans le G-code. Choisissez l’imprimante. ».
16. **Choix de l’imprimante** : un `Select` dans la ligne « Imprimante » (`aria-label` « Imprimante »), placeholder « Choisir ».
