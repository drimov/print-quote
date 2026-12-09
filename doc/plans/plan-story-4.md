# Plan · Story 4 · Ajouter une imprimante

Issue #67. Branche `story-4`, depuis `dev`.

## Périmètre

- **Écran** : `/printers`.
  - La liste des imprimantes, en cartes : modèle, puis prix d'achat, améliorations, valeur de revente, durée de vie, puissance moyenne et préchauffage, et le coût horaire.
  - Le formulaire « Nouvelle imprimante », ouvert par « Ajouter une imprimante ».
  - L'état vide « Aucune imprimante. Ajoutez la vôtre… ».
- **Entité créée** : `printer`.
- **Ce qui existe** :
  - l'écran sur ses fixtures (`printers.fixtures.ts`) et son test d'écran `printers.test.tsx` ;
  - le socle posé par la story 1 : `Database`, `runtime.ts`, `run-on-fakes.ts`, `format.ts`, l'e2e.
- **Ce qui manque** : la table, le repository et son fake, le service, le schéma, les server functions, un vrai formulaire dans le dialogue.
- **Hors périmètre** :
  - les pièces d'usure et les remplacements (stories 6 et 7) ;
  - la modification et l'archivage (story 5).

## Tâches

### data

- `src/data/schema.ts` : la table `printers`.
  - `id` : identité générée.
  - `model` : texte.
  - En centimes entiers : `purchasePriceCents`, `upgradesCents`, `resaleValueCents`.
  - En minutes entières : `lifetimeMinutes`, `preheatMinutes`.
  - En watts entiers : `powerWatts`.
  - Toutes les colonnes sont obligatoires et n'ont pas de valeur par défaut en base. Le « 0 par défaut » est appliqué par le formulaire (décision 1).
- `src/data/printers.repository.ts` : `listPrinters` (dans l'ordre d'ajout) et `addPrinter(input)`.
- `printers.repository.fake.ts`, avec les mêmes signatures.
- Le test de contrat `src/data/__tests__/printers.repository.test.ts` (real + fake).
- La migration générée (`vp run db:generate`).
- `printers.seed.ts` : les deux imprimantes des fixtures, ajoutées à `db:seed`.

### business

- `src/services/printers.service.ts` :
  - `hourlyDepreciationCents(printer)` : une fonction pure, (prix d'achat + améliorations − valeur de revente) / durée de vie, au centime par heure. Elle renvoie `Option.none()` sans durée de vie ;
  - `listPrinters` : chaque imprimante avec son amortissement horaire ;
  - `addPrinter`.
- `src/services/printers.validator.ts` : `printerSchema`, construit avec `createInsertSchema(printers)` et les critères de `INTENT.md`.
  - Modèle : obligatoire, 80 caractères au plus.
  - Prix d'achat, durée de vie et puissance : supérieurs à 0.
  - Améliorations, valeur de revente et préchauffage : 0 ou plus.
  - Ce module fournit aussi `checkPrinter` pour le formulaire.
- `src/services/printers.functions.ts` : `listPrintersFn` (GET) et `addPrinterFn` (POST, avec le validator).

### ui

- `/printers` :
  - le `loader` passe à `listPrintersFn` ;
  - le fichier de fixtures est supprimé ;
  - les types de l'écran viennent du service.
- Le dialogue « Nouvelle imprimante » devient un vrai formulaire :
  - les 4 champs obligatoires du prototype, puis les 3 champs facultatifs ;
  - validé avant l'envoi, avec l'erreur sous le champ ;
  - à l'enregistrement : `toast.success("Imprimante ajoutée.")`, fermeture du dialogue, `router.invalidate()` ;
  - en cas d'erreur : `toast.error` avec le message générique.
- `FormDialog` (partagé) reçoit un `onSave` facultatif.
  - Avec `onSave`, « Enregistrer » appelle `onSave` au lieu de fermer le dialogue.
  - Sans `onSave`, les autres écrans ne changent pas.
- `FormField` (partagé) accepte en option un champ contrôlé (`value` et `onChange`) et une erreur.
- `src/lib/format.ts` :
  - les heures se lisent et s'écrivent avec un séparateur de milliers (« 8 000 h ») ;
  - ajout de `formatWholeNumber` et `parseWholeNumber`, pour les watts et les minutes de préchauffage (« 150 W », « 10 min »).

## Critères et tests

| Critère                                                                                | Tests                                                                                                                                                                                                | Couche                        |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · Une imprimante valide enregistrée apparaît dans la liste                          | `addPrinter` puis `listPrinters` la renvoie (contrat, real + fake) ; le service la renvoie (unitaire) ; le formulaire envoie les valeurs lues et confirme (jsdom) ; ajouter puis voir la carte (e2e) | contrat, unitaire, jsdom, e2e |
| C2 · 1 650 € + 250 € − 400 € sur 8 000 h → 0,19 €/h                                    | `hourlyDepreciationCents` = 19 (unitaire) ; la carte affiche « 0,19 €/h » à partir du service (jsdom) ; saisie complète puis « 0,19 €/h » sur la carte (e2e)                                         | unitaire, jsdom, e2e          |
| C3 · Un modèle vide ou de plus de 80 caractères est refusé                             | le schéma refuse "" et 81 caractères, accepte 80 (unitaire) ; l'écran affiche l'erreur et n'envoie rien (jsdom)                                                                                      | unitaire, jsdom               |
| C4 · Prix d'achat, durée de vie ou puissance à 0 ou moins, préchauffage négatif refusé | le schéma refuse 0 et −1 pour chacun, et −1 min de préchauffage (unitaire) ; l'écran affiche l'erreur et n'envoie rien (jsdom)                                                                       | unitaire, jsdom               |
| C5 · Sans imprimante, l'état vide invite à en ajouter une                              | l'écran sans imprimante affiche l'invitation (jsdom, service sur le fake)                                                                                                                            | jsdom                         |

Un fichier e2e pour la story : `e2e/printers-add.spec.ts` (C1 et C2). La table `printers` est ajoutée au `truncate` de `e2e/global-setup.ts`.

## Décisions

1. **Champs du formulaire** : le prototype n'a que les 4 champs obligatoires. Le critère C2 et `INTENT.md` demandent les améliorations, la valeur de revente et le préchauffage à l'ajout. Ils sont donc ajoutés après les 4 champs du prototype. Laissés vides, ils valent 0, la valeur par défaut de `INTENT.md`.
2. **Stockage** :
   - montants en centimes ;
   - durée de vie et préchauffage en minutes, comme les durées de la story 1 ;
   - puissance en watts entiers ;
   - le modèle en `text`, limité à 80 par le schéma. Un `varchar(80)` ajouterait une vérification de drizzle, avec un message anglais, avant la nôtre.
3. **Amortissement horaire** : arrondi au centime par heure, comme le coût des frais fixes de la story 1.
4. **Hors périmètre sur l'écran** : pour une imprimante réelle, on ne montre rien de ce qui n'existe pas encore.
   - Pas d'alerte, pas de tableau des pièces d'usure, pas de bouton « Ajouter une pièce d'usure ». Les dialogues de pièce d'usure et de remplacement sont retirés de l'écran, avec leurs deux tests d'écran ; les stories 6 et 7 les remettent depuis le prototype.
   - Pas de bouton « Archiver » sur la carte. Le bouton « Archives » reste, sur une liste vide, en attendant la story 5.
   - Le coût horaire de la carte est l'amortissement seul : « 0,19 €/h : amortissement 0,19 €/h ». La story 6 ajoutera « + usure ».
5. **Champs de la carte** : les valeurs enregistrées sont affichées en lecture seule (`readOnly`), car la modification relève de la story 5.
6. **Messages d'erreur** : ils sont écrits dans le validator, comme pour la story 1 : ce ne sont pas des erreurs métier taguées.
7. **Ordre de la liste** : l'ordre d'ajout (`id` croissant), donné par le repository.
8. **Pas de valeur par défaut en base** : avec un `default(0)`, `createInsertSchema` rendrait ces champs facultatifs. Le formulaire envoie toujours les 7 valeurs, et le serveur les exige toutes.
9. **Seed** : les deux imprimantes du prototype, insérées seulement si la table est vide. Une imprimante n'a pas de clé naturelle sur laquelle faire un upsert.
10. **e2e** : un seul test, pour C1 et C2 (ajout, rechargement, carte à 0,19 €/h). Les refus (C3, C4) ne passent pas par le serveur : ils sont couverts en jsdom, comme le veut la règle `testing`.

## Points ouverts (mineurs)

- **Revente supérieure au coût** : une valeur de revente supérieure au prix d'achat plus les améliorations donnerait un amortissement négatif. `INTENT.md` ne pose aucun critère : rien n'est refusé, le point est à trancher.
