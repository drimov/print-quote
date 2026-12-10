# Plan · Story 16 · Compter les échecs, le préchauffage, l'usure et l'arrondi

Issue #79. Branche `story-16`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, le détail du coût de revient d'une ligne : la ligne « Échecs » apparaît, entre « Usure machine » et « Consommables », comme sur le prototype ; électricité, usure machine, temps des plateaux comptent préchauffage, coefficient de la buse et arrondi.
- **Entités** : aucune nouvelle. La ligne de devis garde en plus le montant des échecs (`quote_lines.failuresCents`).
- **Ce qui existe** : le calcul d'une ligne et son instantané (story 15), avec échecs, préchauffage, coefficient de la buse et arrondi à leur valeur neutre ; les réglages des taux d'échec, des coefficients d'usure et de l'arrondi du temps (story 2) ; le préchauffage de l'imprimante (story 4) ; l'usure horaire des pièces d'usure, sur leur durée de vie réelle (stories 6 et 7).
- **Ce qui manque** : le taux d'échec et le coefficient d'usure du matériau de la bobine ; la part de la buse multipliée par ce coefficient ; le préchauffage à chaque plateau ; le temps d'un plateau arrondi à l'heure supérieure quand le réglage le demande ; le coût des échecs, gardé avec la ligne.
- **Hors périmètre** : modifier une ligne (story 17) ; urgence, remise, prix minimum et total (story 18) ; « Recalculer » après un changement de réglage (story 30) ; la liste des devis (story 20).

## Tâches

### data

- `schema.ts` : `quote_lines.failuresCents` (entier, 0 par défaut pour les lignes déjà calculées). Migration générée.
- Contrat de `quotes.repository` : la ligne de test porte le montant des échecs.

### business

- `printers.service.ts` :
  - `isNozzle(part)` : la pièce d'usure est la buse ;
  - `hourlyWearCents(parts, nozzleWearFactorHundredths = 100)` : la part de la buse multipliée par le coefficient, la somme arrondie une fois au centime par heure. L'imprimante affiche toujours son usure horaire au coefficient 1.
- `quotes.service.ts` :
  - `failurePercent(material, failureRates)` : le taux d'échec du matériau ;
  - `wearFactorHundredths(spool, wearFactors)` : le coefficient d'usure du filament ;
  - `calculateLine` : temps d'un plateau arrondi au besoin, préchauffage à chaque plateau dans l'électricité, échecs = (filament + électricité + usure machine) × (1 / (1 − taux) − 1) ;
  - `lineView` : le coût « failures » dans le détail ;
  - `createQuote` : lit taux d'échec, coefficients et arrondi dans les réglages, le préchauffage et les pièces d'usure de l'imprimante.

### ui

- `labels.ts` : `costItem.failures` = « Échecs ».
- `quote-line-panel.tsx` : sa pastille (`chart-3`, comme le prototype).

## Critères et tests

| Critère                                                                   | Tests                                                                                                                                                                            | Couche                        |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · 10 € de filament, électricité et usure, 10 % d'échec → échecs 1,11 € | `calculateLine` (unitaire) ; `failurePercent` par matériau (unitaire) ; `createQuote` avec le taux du PETG des réglages (service) ; ligne « Échecs » dans le détail (jsdom, e2e) | unitaire, service, jsdom, e2e |
| C2 · 2 plateaux, préchauffage 10 min → 20 min de plus dans l'électricité  | `calculateLine` (unitaire) ; `createQuote` avec le préchauffage de l'imprimante (service)                                                                                        | unitaire, service             |
| C3 · Coefficient d'usure 5 → part de la buse × 5                          | `hourlyWearCents` avec coefficient, `isNozzle` (unitaire) ; `wearFactorHundredths` par filament (unitaire) ; `createQuote` avec une bobine abrasive (service)                    | unitaire, service             |
| C4 · Arrondi activé, plateau de 1 h 13 → 2 h                              | `calculateLine` (unitaire) ; `createQuote` avec l'arrondi des réglages : temps d'un plateau et coûts horaires (service)                                                          | unitaire, service             |

Les montants exacts restent dans les tests unitaires : les réglages sont partagés par les specs e2e lancées en parallèle.

e2e : `e2e/quotes-failures-wear.spec.ts`, en série : un devis calculé depuis le navigateur montre la ligne « Échecs » de son détail, après rechargement.

## Décisions

Points mineurs tranchés par l'agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l'existant :

1. **Matériau → taux d'échec** : le premier mot du matériau de la bobine, en majuscules (« PETG-CF » → PETG, « PLA+ » → PLA) : PLA, PETG, ABS ou ASA, TPU, les quatre matériaux des réglages. Un autre matériau (PA, PC…) ou des taux jamais enregistrés comptent 0 % : comme tout réglage jamais enregistré (plan de la story 15, décision 4).
2. **Filament → coefficient d'usure** : abrasif quand le matériau contient le mot CF ou GF (« PLA-CF », « PETG-GF ») ; phosphorescent quand le matériau ou le nom de la couleur contient « glow », « phospho » ou « lumin » ; TPU quand le matériau commence par TPU ; normal sinon. L'abrasif l'emporte, puis le phosphorescent. Un coefficient jamais enregistré vaut 1 (story 2).
3. **La buse** : une pièce d'usure dont le nom commence par « Buse » (« Buse », « Buse acier trempé »), sans tenir compte de la casse ; le nom proposé par l'outil à l'ajout d'une imprimante. Plusieurs buses : chacune est multipliée.
4. **Usure horaire d'un devis** : calculée sur les durées de vie affichées (moyenne réelle après plusieurs remplacements), avec le coefficient, puis arrondie une fois au centime par heure, comme l'usure affichée de l'imprimante. La fiche de l'imprimante garde l'usure au coefficient 1.
5. **Arrondi du temps** : le temps d'un plateau compté est arrondi à l'heure supérieure (1 h 13 → 2 h, 2 h pile reste 2 h) ; c'est lui que la ligne garde et affiche (« 3 plateaux de 2 h »), et qui compte partout : temps d'impression, électricité, usure machine, consommables, frais fixes, temps passé.
6. **Préchauffage** : compté dans l'électricité seulement, à chaque plateau (`INTENT.md`, formule 2) ; ni dans le temps d'impression, ni dans l'usure machine.
7. **Échecs** : calculés depuis les montants au centime de filament, électricité et usure machine, puis arrondis au centime ; la ligne les garde dans son instantané. La ligne « Échecs » s'affiche toujours, même à 0,00 €, comme les autres coûts.
8. **Lignes déjà calculées** : la nouvelle colonne vaut 0 pour elles ; elles ne sont pas recalculées (rien ne change sans « Recalculer », story 30).
9. **Tests existants** : l'imprimante des tests du service passe à 0 min de préchauffage, pour garder leurs montants ; le préchauffage a ses propres tests. La spec e2e de la story 15 accepte « 2 h 05 » ou « 3 h » pour le temps d'un plateau : l'arrondi est un réglage qu'une autre spec active en parallèle.
