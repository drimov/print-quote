# Plan · Story 17 · Modifier une ligne d'un brouillon

Issue #80. Branche `story-17`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, le panneau de la pièce (bobine, imprimante, autres coûts ; minutes de main-d'œuvre), la fiche du client et de l'objet en tête des pièces, la validité dans « Ajustements du devis ».
- **Entités** : aucune nouvelle ; aucune colonne nouvelle (pas de migration).
- **Ce qui existe** : `quotes` et `quote_lines` avec l'instantané du calcul (stories 15 et 16) ; `calculateLine`, `lineView` et `quoteFigures` ; `createQuote`, qui lit fichier tranché, bobine, imprimante et réglages ; `adjustQuote`, `updateQuoteAdjustments` et `QuoteNotDraft` (story 18), modèle d'enregistrement d'un brouillon ; à l'écran, le client, l'objet, la bobine, l'imprimante, les autres coûts et les minutes affichés en champs qui n'enregistrent rien, la validité en lecture seule.
- **Ce qui manque** : l'enregistrement de chacun de ces champs, le recalcul de la ligne quand sa bobine ou son imprimante change, les choix proposés (clients, bobines, imprimantes).
- **Hors périmètre** : la quantité et la marge réelle d'une ligne (ajoutées depuis par l'issue #214, décision 6) ; les minutes d'une ligne de produit, affichées sans se saisir (story 23) ; le prix au kg de la dernière bobine d'une référence et l'alerte de stock (story 34) ; « Recalculer » après un changement de réglages (story 30) ; ajouter une pièce (story 19) ; modifier un devis envoyé (story 27).

## Tâches

### data

- `quotes.repository.ts` :
  - `QuoteAdjustments` gagne `validityDays` : `updateQuoteAdjustments` l'enregistre avec les autres ajustements ;
  - `updateQuoteDetails(id, { clientId, subject })` ;
  - `updateQuoteLine(id, changes)` : les colonnes données d'une ligne.
- Fake et contrat.

### business

- `quotes.validator.ts` :
  - `quoteAdjustmentsSchema` gagne la validité, de 1 à 365 jours ;
  - `quoteDetailsSchema` depuis la table `quotes` : client choisi, objet obligatoire, 80 caractères au plus ; `checkQuoteDetails`, `editQuoteValidator` ;
  - `quoteLineChangesSchema` depuis la table `quote_lines` : bobine et imprimante choisies, autres coûts de 0 ou plus ; `checkQuoteLineChanges`, `editQuoteLineValidator` ;
  - `laborMinutesSchema` : les six étapes en minutes entières de 0 ou plus ; `checkLaborMinutes`, `setLineMinutesValidator`.
- `quotes.service.ts` :
  - `priceLine` (interne) : ce que `createQuote` calculait déjà depuis le fichier tranché, la bobine, l'imprimante et les réglages du moment, sorti pour servir aussi à la modification ; `calculateLine` reste tel quel ;
  - `editQuote(number, { clientId, subject })` ;
  - `editQuoteLine(number, lineId, { spoolId, printerId, otherCostsCents })` : bobine ou imprimante changée → la ligne est recalculée ; autres coûts enregistrés ;
  - `setLineMinutes(number, lineId, minutes)` ;
  - `listQuoteChoices` : clients, bobines et imprimantes en service ;
  - `getQuote` rend aussi l'id du client, de la bobine et de l'imprimante ;
  - un devis qui n'est plus un brouillon → `QuoteNotDraft`.
- `quotes.functions.ts` : `editQuoteFn`, `editQuoteLineFn`, `setLineMinutesFn` (POST), `listQuoteChoicesFn` (GET).
- `labels.ts` : le libellé de `QuoteNotDraft` vaut pour toute modification.

### ui

- `$number.tsx` : le `loader` lit aussi les choix ; les server functions passées à l'écran.
- `quote-details-panel.tsx` : client et objet, « Enregistrer ».
- `quote-line-panel.tsx` : bobine, imprimante et autres coûts, « Enregistrer » ; minutes de main-d'œuvre, « Enregistrer ». Quantité et marge en lecture seule.
- `quote-adjustments-panel.tsx` : la validité se saisit et s'enregistre avec les ajustements.
- Après chaque enregistrement : `toast.success` ou `toast.error` avec le libellé du tag, puis `router.invalidate()`. Hors brouillon : champs désactivés, sans bouton.

## Critères et tests

| Critère                                                                                               | Tests                                                                                                                                                                                                                                                                     | Couche                                 |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Bobine, imprimante ou autres coûts changés sur un brouillon → coût de revient et prix recalculés | `editQuoteLine` : autre bobine, autre imprimante, autres coûts, refus hors brouillon, erreurs typées (service) ; `updateQuoteLine` (contrat) ; le panneau envoie bobine, imprimante et autres coûts, refuse un montant négatif (jsdom) ; prix relevé puis recalculé (e2e) | service, contrat, jsdom, e2e           |
| C2 · Minutes d'une pièce ponctuelle modifiées → main-d'œuvre recalculée                               | `setLineMinutes` (service) ; le panneau envoie les minutes, la main-d'œuvre suit (jsdom) ; main-d'œuvre relevée puis recalculée (e2e)                                                                                                                                     | service, jsdom, e2e                    |
| C3 · Minutes négatives ou non entières → refusées                                                     | schéma (unitaire) ; le panneau refuse et n'envoie rien (jsdom, e2e)                                                                                                                                                                                                       | unitaire, jsdom, e2e                   |
| C4 · Client, objet ou validité d'un brouillon modifiés → devis mis à jour                             | schémas (unitaire) ; `editQuote`, `adjustQuote` avec la validité (service) ; `updateQuoteDetails`, `updateQuoteAdjustments` (contrat) ; fiches envoyées, refus d'un objet vide ou d'une validité hors 1–365 (jsdom) ; en-tête mis à jour (e2e)                            | unitaire, service, contrat, jsdom, e2e |

e2e : `e2e/quotes-edit-line.spec.ts`, en série ; il crée son propre devis avec `createDraftQuote`, puis une seconde imprimante, une seconde bobine et un second client de l'exécution, et compare des valeurs relatives à ce devis.

## Décisions

Points mineurs tranchés par l'agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l'existant :

1. **Recalcul d'une ligne** : changer sa bobine ou son imprimante recalcule toute la ligne comme à sa création, avec les réglages du moment (« Calculé avec les réglages du moment ») : filament, électricité, usure machine, échecs, consommables, frais fixes, taux de main-d'œuvre, nom de la bobine et modèle de l'imprimante. Sans changement de bobine ni d'imprimante, rien d'autre ne bouge : les autres coûts et les minutes s'enregistrent seuls, la main-d'œuvre se recompte avec les taux gardés (rien ne change sans « Recalculer », story 30).
2. **Deux boutons dans le panneau de la pièce** : « Enregistrer » sous bobine, imprimante et autres coûts ; « Enregistrer » sous les minutes ; comme un groupe de réglages, rien n'est enregistré en quittant un champ. Confirmations « Pièce enregistrée. » et « Minutes enregistrées. ».
3. **Client et objet** : leur fiche, en tête des pièces comme sur le prototype, gagne « Enregistrer » ; confirmation « Devis enregistré. ». Mêmes règles qu'à la création : client obligatoire (« Choisissez le client. »), objet obligatoire, 80 caractères au plus.
4. **Validité** : saisie dans « Ajustements du devis », où le prototype la place, et enregistrée avec les ajustements ; de 1 à 365 jours (« La validité va de 1 à 365 jours. »), lue comme dans les réglages (« 30 », « 30 jours ») ; la date de fin de validité suit.
5. **Choix proposés** : les clients, bobines et imprimantes en service (non archivés), comme à la création. Un client archivé depuis reste affiché par son nom sur son brouillon (« ses devis restent ») ; une bobine ou une imprimante archivée depuis laisse son choix vide, et l'imprimeur en choisit une en service avant d'enregistrer la pièce : le recalcul demande une bobine et une imprimante en service.
6. **Quantité et marge réelle** (remplacée par l'issue #214) : elles se modifient dans le panneau de la pièce, avec le même « Enregistrer » que la bobine, l'imprimante et les autres coûts, aux règles de la création (quantité de 1 à 999, marge de 0 à 95 %, mêmes messages). Une autre marge ne change que le prix. Une autre quantité recalcule la ligne (plateaux, filament, électricité, usure, échecs, consommables, frais fixes ; main-d'œuvre recomptée avec les taux gardés) avec les réglages qu'elle garde : la ligne ne garde que ses montants, pas les taux qui les donnent ; elle est donc recalculée tant que les réglages du moment redonnent exactement ce qu'elle a gardé, sinon la quantité est refusée (`LineSettingsChanged`, « Les réglages ont changé depuis le calcul de cette pièce : recalculez le devis avant de changer sa quantité. »), sans rien changer. Avec une autre bobine ou imprimante, la ligne prend les réglages du moment, comme en décision 1. L'alerte de stock suit le filament de la nouvelle quantité. Une ligne de produit garde la marge du produit, affichée sans se saisir ; une autre marge envoyée pour elle est un défaut (l'écran ne la propose pas). Hors brouillon : `QuoteNotDraft`, vérifié par la mise à jour elle-même.
7. **Autres coûts** : un montant au centime, 0 ou plus (« Les autres coûts valent 0 ou plus. »), lu comme les montants des réglages (« 12,50 € », « 12.5 ») ; montant illisible : « Montant invalide, par exemple 12,50 €. ».
8. **Minutes** : lues comme sur un produit (« 10 », « 10 min ») ; un texte illisible ou à virgule : « Nombre de minutes invalide, par exemple 10 min. » ; un nombre négatif : « Les minutes valent 0 ou plus, en nombre entier. ». Le schéma refuse aussi une valeur non entière côté serveur.
9. **`QuoteNotDraft`** : son libellé devient « Ce devis n'est plus un brouillon : il ne se modifie plus. », pour les ajustements comme pour les lignes, le client, l'objet et la validité.
10. **Ligne inconnue** : une ligne qui n'est pas celle du devis est un défaut (l'écran ne peut pas l'envoyer), comme un devis inconnu.
11. **Fusion avec les stories 23 et 34** : une ligne recalculée prend le prix au kg de la dernière bobine de sa référence, et l'alerte de stock suit la bobine choisie. Une ligne de produit garde son produit et ses minutes ; ses minutes ne se saisissent pas, et `setLineMinutes` sur une ligne de produit est un défaut (l'écran ne les propose pas). Comme les ajustements, le client, l'objet et la ligne ne s'enregistrent que tant que le devis est un brouillon, vérifié par la mise à jour elle-même (`QuoteNotDraft` pour un devis envoyé entre-temps).
