# Plan · Story 10 · Peser une bobine

Issue #73. Branche `story-10`, depuis `dev` (stories 1, 4, 8, 11 fusionnées).

## Périmètre

- **Écran** : `/spools`, le dialogue « Peser une bobine » ouvert par « Peser » sur la carte d'une bobine : « Poids pesé (bobine comprise) » et « Poids de la bobine vide ».
- **Entité créée** : `weighing` (table `weighings`) : la bobine pesée, le poids pesé et le poids de la bobine vide en grammes entiers, l'instant d'enregistrement.
- **Ce qui existe** (story 8) : la carte de la bobine (restant, part restante, signalement « à racheter »), le dialogue de pesée sans effet, prérempli en dur à 210 g. Le restant vaut le poids net.
- **Ce qui manque** : la couche données de la pesée, le restant calculé depuis la dernière pesée, la dernière valeur de bobine vide gardée par bobine, la validation partagée formulaire / server function, l'enregistrement depuis le dialogue.
- **Hors périmètre** : les impressions qui déduisent du restant (story 31), les alertes du tableau de bord, l'historique des pesées.

## Tâches

### data

- `src/data/schema.ts` : la table `weighings` (id en identité, `spoolId` vers `spools`, `weighedGrams`, `emptySpoolGrams`, `weighedAt` à l'instant d'enregistrement).
- `src/data/spool.repository.ts` : `insertWeighing(weighing)` et `listLastWeighings` (la dernière pesée de chaque bobine). La pesée appartient à la bobine : ses fonctions vont dans le repository de la bobine (voir Décisions).
- Le fake et le test de contrat de `spool.repository` couvrent les deux fonctions ; le reset réel vide aussi `weighings`.
- La migration générée.

### business

- `src/services/spool.validator.ts` : `weighingSchema` depuis `createInsertSchema(weighings)` (poids pesé > 0, bobine vide ≥ 0, bobine vide au plus le poids pesé), `checkWeighing` pour le formulaire, `weighingValidator` pour la server function.
- `src/services/spool.service.ts` :
  - `remainingGrams` : poids pesé − poids de la bobine vide de la dernière pesée ; le poids net sans pesée ;
  - `listSpools` : le restant, la part restante (bornée à 100 %), le signalement sous le seuil et `emptySpoolGrams` (la dernière valeur gardée, `null` avant la première pesée) ;
  - `weighSpool` : enregistre la pesée.
- `src/services/spool.functions.ts` : `weighSpoolFn` (POST, même schéma que le formulaire).

### ui

- `src/routes/spools/-components/weigh-spool-dialog.tsx` : le dialogue de pesée ; le poids de la bobine vide prérempli avec la dernière valeur gardée, vide à la première pesée ; lit, valide avant l'envoi (erreur sous le champ), enregistre, puis `toast.success` (« Stock recalé : poids pesé moins poids à vide. », le texte du prototype), fermeture et `router.invalidate()`.
- `spools-screen.tsx` : « Peser » ouvre le dialogue pour sa bobine ; la prop `weighSpool`.
- `/spools` : le `loader` reste `listSpoolsFn` ; la route passe `weighSpoolFn`.

### e2e

- `e2e/spools-weigh.spec.ts` (serial) ; `weighings` ajoutée au `truncate` de `e2e/global-setup.ts`.

## Critères et tests

| Critère                                                                                        | Tests                                                                                                                                                                                                                                                                                                | Couche               |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| C1 · 620 g pesés, bobine vide de 210 g → restant 410 g                                         | `weighSpool` enregistre la pesée et `listSpools` donne 410 g (unitaire) ; la dernière pesée l'emporte (unitaire) ; le dialogue envoie `{ spoolId, 620, 210 }` et la carte affiche « 410 g restants » (jsdom) ; la pesée réelle (e2e) ; contrat `insertWeighing` / `listLastWeighings` (réel et fake) | unitaire, jsdom, e2e |
| C2 · Première pesée → le poids de la bobine vide est demandé                                   | `emptySpoolGrams` est `null` sans pesée (unitaire) ; le champ s'ouvre vide (jsdom) ; vide, il est refusé (unitaire, jsdom)                                                                                                                                                                           | unitaire, jsdom      |
| C3 · Pesée déjà faite → prérempli avec la dernière valeur, modifiable, la valeur saisie gardée | `listSpools` donne la bobine vide de la dernière pesée de cette bobine (unitaire) ; le dialogue se rouvre prérempli, la valeur modifiée est enregistrée puis reproposée (jsdom, e2e)                                                                                                                 | unitaire, jsdom, e2e |
| C4 · Restant sous le seuil après pesée → signalée à racheter                                   | `listSpools` marque `belowThreshold` après une pesée sous le seuil (unitaire) ; la carte affiche « à racheter » (jsdom, e2e)                                                                                                                                                                         | unitaire, jsdom, e2e |

Plus : `checkWeighing` (poids pesé > 0, bobine vide ≥ 0 et au plus le poids pesé, nombres entiers) en unitaire.

## Décisions

Points mineurs tranchés d'après `INTENT.md`, le prototype et l'existant (validation déléguée).

1. **Restant calculé, pas stocké** : le restant d'une bobine se déduit de sa dernière pesée (poids pesé − bobine vide), ou du poids net sans pesée. Chaque pesée garde l'instant de son enregistrement (`weighedAt`) : la story 31 retranchera les impressions enregistrées après la dernière pesée (ou depuis l'achat sans pesée), sans changer la table des pesées. Supprimer une impression rend son poids, sans recalcul à faire.
2. **Dernière valeur gardée, par bobine** : la bobine vide est préremplie avec celle de la dernière pesée de cette même bobine ; la première pesée d'une bobine la demande (champ vide, « 210 g » en exemple). Une bobine vide dépend de la bobine pesée, d'où ce choix plutôt qu'une valeur commune à tout le stock.
3. **Repository** : les fonctions de pesée vivent dans `spool.repository.ts`. Un repository séparé aurait son propre fichier de contrat, lancé en parallèle de celui des bobines sur la même base : le `truncate` de l'un viderait les lignes de l'autre en cours de test.
4. **Critères des champs** (repris dans `INTENT.md`, section Pesée) : grammes entiers ; poids pesé supérieur à 0 ; bobine vide 0 ou plus ; une bobine vide plus lourde que le poids pesé est refusée (le restant serait négatif). Un restant au-delà du poids net est accepté (bobine plus remplie qu'annoncé) ; la barre reste bornée à 100 %.
5. **Bobine inconnue** : la clé étrangère la refuse ; c'est une erreur technique (défaut), aucune bobine ne se supprime dans l'outil.
6. **Dialogue** : titre « Peser une bobine » et libellés du prototype ; message de succès du prototype. Le formulaire est lu par `FormData`, comme celui de la bobine.
7. **Seed** : aucune pesée de démonstration ; les bobines du seed gardent leur poids net comme restant.
8. **Tests modifiés** : « returns each spool ready to show » (service) gagne `emptySpoolGrams: null` ; « opens the weighing form » (écran) attendait 210 g en dur, il attend désormais le champ vide de la première pesée (critère C2). Le reset réel du contrat bobine vide aussi `weighings` (clé étrangère).
