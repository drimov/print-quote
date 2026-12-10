# Plan · Story 6 · Suivre les pièces d'usure d'une imprimante

Issue #69. Branche `story-6`, depuis `dev` (stories 1, 4, 8 et 11 fusionnées).

## Périmètre

- **Écran** : `/printers`.
  - Sur chaque carte d'imprimante : les alertes de fin de vie, le tableau des pièces d'usure (pièce, prix, usage « 444 / 480 h », actions Modifier et Supprimer), le bouton « Ajouter une pièce d'usure », et le coût horaire « 0,28 €/h : amortissement 0,19 €/h + usure 0,09 €/h ».
  - Le dialogue « Nouvelle pièce d'usure » / « Modifier : Buse » : pièce, prix, durée de vie, heures déjà faites, et la note du prototype.
  - Le dialogue « Nouvelle imprimante » propose les pièces d'usure habituelles, avec un prix et une durée de vie indicatifs modifiables.
- **Entité créée** : `wearPart`.
- **Ce qui existe** :
  - la table `printers`, son repository, son service, son validator et ses server functions (story 4) ;
  - l'écran `/printers` réel, sans pièces d'usure : la story 4 a retiré le tableau et les dialogues, à remettre depuis le prototype (`git show 1671942^:src/routes/printers/-components/printers-screen.tsx`).
- **Ce qui manque** : la table `wear_parts`, les opérations du repository et leur fake, l'usure horaire et l'état de chaque pièce dans le service, les schémas, les server functions, l'écran.
- **Hors périmètre** :
  - le remplacement d'une pièce et la durée de vie réelle (story 7) : pas de bouton « Noter le remplacement » ;
  - le coefficient d'usure de la buse, appliqué au calcul d'un devis (story 16) ;
  - l'alerte au tableau de bord (story du tableau de bord) ;
  - les heures imprimées qui font avancer l'usage (story des impressions).

## Tâches

### data

- `src/data/schema.ts` : la table `wear_parts`.
  - `id` : identité générée.
  - `printerId` : référence `printers.id`, `on delete cascade`.
  - `name` : texte.
  - `priceCents` : centimes entiers.
  - `lifetimeMinutes`, `usedMinutes` : minutes entières, comme la durée de vie d'une imprimante.
  - Toutes obligatoires, sans valeur par défaut en base (décision 8 de la story 4).
- `src/data/printers.repository.ts` (décision 1) :
  - `addPrinter(printer, wearParts)` : l'imprimante et ses pièces, dans une transaction ;
  - `listWearParts` : toutes les pièces, dans l'ordre d'ajout ;
  - `addWearPart(part)`, `updateWearPart(id, fields)`, `deleteWearPart(id)`.
- Le fake, avec les mêmes signatures.
- Le test de contrat `printers.repository.test.ts` (real + fake) couvre les nouvelles opérations ; son `truncate` inclut `wear_parts`.
- La migration générée (`vp run db:generate`).
- `printers.seed.ts` : les pièces d'usure du prototype pour les deux imprimantes, ajoutées à `db:seed`.

### business

- `src/services/printers.service.ts` :
  - `hourlyWearCents(parts)` : fonction pure, somme des prix / durées de vie, au centime par heure ; échoue avec `MissingWearPartLifetime` si une pièce n'a pas de durée de vie ;
  - `wearPartStatus(part)` : `ok`, `endOfLife` (10 % de la durée de vie ou moins restants, décision 3) ou `toChange` (durée de vie atteinte ou dépassée) ;
  - `listPrinters` : chaque imprimante avec ses pièces (heures restantes, état), son usure horaire et son coût horaire (amortissement + usure) ;
  - `addPrinter` avec ses pièces ; `addWearPart`, `updateWearPart`, `deleteWearPart`.
- `src/services/printers.validator.ts` :
  - `wearPartSchema` (`createInsertSchema(wearParts)`) : nom obligatoire, 80 caractères au plus ; prix 0 ou plus ; durée de vie supérieure à 0 ; heures déjà faites 0 ou plus ;
  - `wearPartFieldsSchema` (sans `printerId`) et `checkWearPart` pour les formulaires ;
  - `newPrinterSchema` : `printerSchema` plus ses pièces d'usure ;
  - `wearPartUpdateSchema` (id + champs), `wearPartIdSchema` ;
  - `usualWearParts` : les pièces habituelles proposées (décision 2).
- `src/lib/labels.ts` : le libellé de `MissingWearPartLifetime`.
- `src/services/printers.functions.ts` : `addPrinterFn` prend `newPrinterSchema` ; `addWearPartFn`, `updateWearPartFn`, `deleteWearPartFn` (POST, avec leur validator).

### ui

- `/printers` : la route passe les quatre mutations à l'écran.
- La carte : alertes (`output`, une par pièce en fin de vie ou à changer), tableau des pièces, « Ajouter une pièce d'usure », coût horaire avec l'usure.
- Le dialogue de pièce (`FormDialog` avec `onSave`, champs contrôlés), validé avant l'envoi, erreur sous le champ. Heures déjà faites vides = 0.
- Le dialogue « Nouvelle imprimante » : sous ses champs, « Pièces d'usure habituelles », une ligne par pièce (prix et durée de vie modifiables, bouton « Retirer »).
- Après chaque mutation : `toast.success` (« Pièce d'usure ajoutée. », « Pièce d'usure modifiée. », « Buse supprimée de la liste des pièces d'usure. »), `router.invalidate()` ; en cas d'erreur, `toast.error` avec le message générique.
- `src/lib/format.ts` : `formatUsage(used, lifetime)` → « 444 / 480 h ».

## Critères et tests

| Critère                                                                              | Tests                                                                                                                                                                                                                        | Couche                        |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · À l'ajout d'une imprimante, les pièces habituelles sont proposées, modifiables  | `addPrinter` avec pièces puis `listWearParts` (contrat) ; le service enregistre les pièces avec l'imprimante (unitaire) ; le dialogue propose les pièces, envoie les valeurs modifiées, sans celle retirée (jsdom) ; e2e     | contrat, unitaire, jsdom, e2e |
| C2 · 444 h faites sur 480 h → « 444 / 480 h » et une alerte de fin de vie            | `wearPartStatus` = `endOfLife` à 444/480, à la limite de 10 %, `ok` juste avant (unitaire) ; `formatUsage` (unitaire) ; le formulaire de pièce envoie 444 h / 480 h, la carte affiche l'usage et l'alerte (jsdom) ; e2e      | unitaire, jsdom, e2e          |
| C3 · Une pièce qui a dépassé sa durée de vie est signalée à changer                  | `wearPartStatus` = `toChange` à 480/480 et 500/480 (unitaire) ; la carte affiche « Buse à changer : … » (jsdom)                                                                                                              | unitaire, jsdom               |
| C4 · L'usure horaire affichée = somme des prix / durées de vie                       | `hourlyWearCents` des pièces du prototype = 9, d'aucune pièce = 0, échec typé sans durée de vie (unitaire) ; `listPrinters` (unitaire) ; « amortissement 0,19 €/h + usure 0,09 €/h » et « 0,28 €/h » sur la carte (jsdom)    | unitaire, jsdom               |
| C5 · Prix négatif, durée de vie de 0 ou moins, nom de plus de 80 caractères : refusé | `checkWearPart` refuse −1 €, 0 et −60 min, 81 caractères, des heures faites négatives ; accepte 0 € et 80 caractères (unitaire) ; le formulaire de pièce et le dialogue d'imprimante affichent l'erreur sans envoyer (jsdom) | unitaire, jsdom               |
| C6 · Une pièce supprimée quitte le tableau et l'usure horaire est recalculée         | `deleteWearPart` (contrat) ; `listPrinters` après suppression (unitaire) ; « Supprimer Buse » supprime, confirme, et la carte rechargée n'a plus la buse et affiche la nouvelle usure (jsdom) ; e2e                          | contrat, unitaire, jsdom, e2e |

Modification d'une pièce (« l'imprimeur en ajoute, modifie, supprime ») : `updateWearPart` (contrat, unitaire) et le dialogue « Modifier : Buse » prérempli qui envoie les valeurs (jsdom).

Un fichier e2e pour la story : `e2e/printers-wear-parts.spec.ts` (C1, C2, C6, en mode serial). La table `wear_parts` est ajoutée au `truncate` de `e2e/global-setup.ts`.

## Décisions

1. **Un seul repository** : la pièce d'usure appartient à son imprimante (suppression en cascade, ajout avec l'imprimante dans une transaction). Ses opérations vont dans `printers.repository.ts`, son service, son validator et ses functions dans les fichiers `printers.*`. Un repository à part aurait obligé deux fichiers de contrat à vider les mêmes tables en parallèle.
2. **Pièces habituelles et valeurs indicatives** : celles d'`INTENT.md` (buse, plateau, courroies, ventilateurs, hotend), avec les « valeurs indicatives » du prototype : buse 15 € / 500 h, plateau PEI 45 € / 1 500 h, courroies 30 € / 3 000 h, ventilateurs 25 € / 2 000 h, hotend 60 € / 4 000 h. Le prix et la durée de vie se modifient dans le dialogue ; « Retirer » écarte une pièce. Elles vivent dans `printers.validator.ts`, module partagé client/serveur (comme les valeurs par défaut d'une bobine).
3. **Seuil de l'alerte de fin de vie** : `INTENT.md` ne chiffre pas « approche ». Alerte quand il reste 10 % de la durée de vie ou moins. Cohérent avec le prototype : 455/480 et 444/480 alertent ; 620/1 500, 1 840/3 000, 980/1 500 n'alertent pas. À la durée de vie atteinte (0 h restante) ou dépassée, la pièce est « à changer ».
4. **Textes d'alerte** : fin de vie « Buse à changer dans environ 36 h (444 h sur 480 h). » (celui du prototype) ; dépassée « Buse à changer : 500 h sur 480 h, durée de vie dépassée. ». Une alerte par pièce concernée, au-dessus du tableau ; l'usage de ces pièces s'affiche en couleur d'alerte.
5. **Usure horaire** : arrondie au centime par heure une seule fois, sur la somme. Le coût horaire de la carte = amortissement arrondi + usure arrondie, pour que la carte s'additionne (0,19 + 0,09 = 0,28, comme le prototype). Le coefficient de la buse n'intervient pas ici (story 16).
6. **Suppression sans confirmation** : comme le prototype, un clic sur « Supprimer » supprime et confirme par un toast.
7. **Stockage** : prix en centimes, durée de vie et heures déjà faites en minutes ; nom en `text`, limité à 80 par le schéma (décision 2 de la story 4).
8. **Pas de bouton de remplacement** : la story 7 l'ajoutera, avec son dialogue.
9. **Erreur métier** : `MissingWearPartLifetime` ne peut pas arriver depuis l'écran (le schéma l'empêche) ; comme pour l'amortissement, `listPrinters` affiche alors « — ».
10. **Découpage de l'écran** : la carte (`printer-card.tsx`), le dialogue de pièce (`wear-part-dialog.tsx`) et les pièces habituelles du dialogue d'imprimante (`usual-wear-parts.tsx`) ont chacun leur component dans `src/routes/printers/-components/`.
11. **Responsive des pièces habituelles** : une ligne par pièce (nom, prix, durée de vie, « Retirer »), champs de 80 px sur téléphone et 100 px au-delà, pour tenir à 360 px (à confirmer par `e2e/responsive.spec.ts` à l’intégration).
