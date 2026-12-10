# Plan · Story 2 · Régler les coûts de production

Issue #65. Branche `story-2`, depuis `dev` (story 1 fusionnée).

## Périmètre

- **Écran** : `/settings`, cinq groupes :
  - « Taux de main-d'œuvre par étape » : un taux horaire pour chacune des six étapes, regroupées par lot, plateau et pièce ;
  - « Électricité et consommables » : prix du kWh (4 décimales), consommables par heure d'impression ;
  - « Impressions ratées, par matériau » : un taux d'échec par ligne de matériau du prototype (PLA, PETG, ABS et ASA, TPU) ;
  - « Usure de la buse, selon le filament » : un coefficient par ligne du prototype (normale, TPU, abrasif, phosphorescent) ;
  - « Temps d'impression » : temps exact ou arrondi à l'heure supérieure.

  Chaque groupe a son bouton « Enregistrer ».

- **Entité créée** : aucune. Les colonnes de ces groupes s'ajoutent à la ligne unique `settings` de la story 1.
- **Ce qui existe** : la table `settings` et ses frais fixes, le repository, son fake et son test de contrat, le service, le validateur, les server functions, le panneau des frais fixes. Les cinq groupes s'affichent déjà sur leurs fixtures.
- **Ce qui manque** : les colonnes, la lecture et l'enregistrement de chaque groupe, leur validation, les formulaires.
- **Hors périmètre** : l'usage de ces réglages dans le calcul d'un devis (stories 15 et 16), les groupes de la story 3 (en-tête, valeurs par défaut, devise et fuseau), qui gardent leurs fixtures.

## Tâches

### data

- `src/data/schema.ts` : les colonnes des cinq groupes, toutes nullables (`null` = groupe jamais enregistré) :
  - taux de main-d'œuvre en centimes par heure : `laborRateDesignCents`, `laborRateSlicerCents`, `laborRateLaunchCents`, `laborRateRemovalCents`, `laborRateFinishingCents`, `laborRateQualityCents` ;
  - `kwhPriceTenThousandths` (prix du kWh en dix-millièmes d'euro : 0,1948 € → 1948) et `consumablesCentsPerHour` ;
  - taux d'échec en pourcentage entier : `failurePercentPla`, `failurePercentPetg`, `failurePercentAbsAsa`, `failurePercentTpu` ;
  - coefficients d'usure en centièmes : `wearFactorNormalHundredths`, `wearFactorTpuHundredths`, `wearFactorAbrasiveHundredths`, `wearFactorGlowHundredths` ;
  - `roundPrintTimeUp` (booléen).
- Les colonnes des frais fixes deviennent nullables : enregistrer un autre groupe en premier crée la ligne sans frais fixes.
- `src/data/settings.repository.ts` :
  - `getFixedCosts` ne renvoie rien tant que les frais fixes n'ont pas été enregistrés ;
  - `getProductionCosts` lit les colonnes des cinq groupes ;
  - `saveLaborRates`, `saveElectricity`, `saveFailureRates`, `saveWearFactors`, `savePrintTimeRounding` : chacun n'écrit que ses colonnes.
- Le fake, avec les mêmes signatures, fusionne chaque groupe enregistré dans sa ligne en mémoire.
- Le test de contrat (réel et fake) prouve que l'enregistrement d'un groupe ne touche pas les colonnes des autres groupes, frais fixes compris (commentaire de l'issue #65).
- La migration, générée par `vp run db:generate`. Le seed de développement reprend les valeurs du prototype.

### business

- `src/services/settings.service.ts` : `getProductionCosts` renvoie chaque groupe prêt à afficher :
  - un groupe jamais enregistré vaut `null` (champs vides) ;
  - un coefficient d'usure jamais saisi vaut 1 ;
  - l'arrondi jamais choisi vaut « temps exact ».
- Les fonctions d'enregistrement de chaque groupe.
- `src/services/settings.validator.ts` : un schéma par groupe, construit avec `createUpdateSchema(settings)` et les critères de `INTENT.md`. Les champs du groupe sont obligatoires :
  - taux horaires, prix du kWh et consommables : 0 ou plus ;
  - taux d'échec : entier de 0 à 99 % ;
  - coefficient d'usure : 0 ou plus.
- `src/services/settings.functions.ts` : `getProductionCostsFn` (GET), et une server function POST par groupe, qui partage son schéma avec le formulaire.

### ui

- `src/lib/format.ts` : affichage et saisie d'un taux horaire (« 30,00 €/h »), d'un prix du kWh (« 0,1948 € »), d'un pourcentage (« 3 % ») et d'un coefficient (« × 1,2 »).
- `/settings` :
  - le `loader` charge aussi les coûts de production depuis la server function ; les fixtures de ces cinq groupes sont retirées ;
  - les quatre groupes de champs deviennent de vrais formulaires, validés avant l'envoi, avec l'erreur sous le champ ;
  - « Temps d'impression » garde ses deux boutons et reçoit un bouton « Enregistrer » ;
  - après « Enregistrer » : `toast.success`, puis `router.invalidate()`.

## Critères et tests

| Critère                                                                   | Tests                                                                                                                                                                                      | Couche                        |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| C1 · Un taux horaire, un prix du kWh ou un consommable négatif est refusé | Les schémas refusent −1 sur un taux, le kWh et les consommables (unitaire) ; l'écran affiche l'erreur sous le champ et n'envoie rien, pour un taux et pour le kWh (jsdom)                  | unitaire, jsdom               |
| C2 · Un prix du kWh à 4 décimales garde ses 4 décimales                   | « 0,1948 » se lit 1948 et s'affiche « 0,1948 € » (unitaire) ; l'écran envoie 1948 (jsdom) ; le repository rend 1948 (contrat) ; saisir 0,1948, enregistrer, recharger : « 0,1948 € » (e2e) | unitaire, jsdom, contrat, e2e |
| C3 · Un taux d'échec hors de 0 à 99 % est refusé                          | Le schéma accepte 0 et 99, refuse −1 et 100 (unitaire) ; l'écran affiche l'erreur pour 100 % et n'envoie rien (jsdom)                                                                      | unitaire, jsdom               |
| C4 · Un matériau sans coefficient d'usure saisi vaut 1                    | Le service rend 1 (100 centièmes) pour un coefficient jamais saisi (unitaire) ; l'écran affiche « × 1 » sur une ligne vide (jsdom)                                                         | unitaire, jsdom               |
| C5 · L'arrondi du temps choisi est gardé à l'enregistrement               | L'écran envoie le choix (jsdom, service sur le fake) ; le repository le rend (contrat) ; choisir l'arrondi, enregistrer, recharger : le bouton reste pressé (e2e)                          | jsdom, contrat, e2e           |
| Issue #65 · Un groupe enregistré ne touche pas les colonnes des autres    | Enregistrer chaque groupe laisse les frais fixes et les autres groupes intacts, et inversement ; des coûts de production seuls ne créent pas de frais fixes (contrat, réel et fake)        | contrat                       |

Un fichier e2e pour la story : `e2e/settings-production-costs.spec.ts` (C2 et C5). La spec écrit dans `settings`, déjà vidée par `e2e/global-setup.ts` : aucune table à ajouter au `truncate`.

## Décisions

1. **Matériaux** : les lignes des groupes « Impressions ratées » et « Usure de la buse » sont celles du prototype, fixes (PLA, PETG, ABS et ASA, TPU ; normale, TPU, abrasif, phosphorescent). La story ne crée pas d'entité et la bobine n'existe pas encore (story 8). Le rattachement d'une bobine à une ligne viendra avec le calcul (story 16).
2. **Coefficient d'usure non saisi** : il vaut 1 et s'affiche « × 1 », comme le veut `INTENT.md` (« 1 par défaut »).
3. **Groupes jamais enregistrés** : champs vides, comme les frais fixes de la story 1 (sauf l'usure, à 1, et l'arrondi, à « temps exact »).
4. **Stockage** : entiers, comme les centimes de la story 1. Le prix du kWh en dix-millièmes d'euro (4 décimales gardées), les coefficients en centièmes (« × 1,2 » → 120), les taux d'échec en pourcentage entier (`INTENT.md` : pourcentages entiers).
5. **Coefficient d'usure** : 2 décimales au plus, 0 ou plus. `INTENT.md` ne donne pas de bornes : seul le négatif, qui n'a pas de sens, est refusé.
6. **Temps d'impression** : le prototype n'a pas de bouton « Enregistrer » sur ce groupe. Il en reçoit un, car `INTENT.md` veut que chaque groupe s'enregistre avec son propre bouton et le critère C5 parle d'enregistrer.
7. **Colonnes nullables** : les colonnes des frais fixes perdent leur `NOT NULL` pour que n'importe quel groupe puisse créer la ligne. Un groupe est enregistré quand ses colonnes sont remplies. Les schémas de validation rendent les champs du groupe obligatoires.
8. **Taux horaire** affiché « 30,00 €/h », comme le « 30 €/h » du prototype, au centime.
