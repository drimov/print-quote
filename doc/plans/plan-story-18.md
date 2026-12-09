# Plan · Story 18 · Ajuster le total d’un brouillon

Issue #81. Branche `story-18`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, la fiche « Ajustements du devis » (urgence, remise sur le total, acompte demandé, délai de réalisation, « Enregistrer ») et le récapitulatif (colonne de droite et barre du bas sous `lg`).
- **Entités** : aucune nouvelle ; la table `quotes` gagne l’urgence, la remise et le prix minimum du devis.
- **Ce qui existe** (story 15) : `quotes` garde acompte, validité et délai repris des réglages ; `quoteFigures` calcule le total HT (somme des prix des lignes), le bénéfice net, la marge réelle, l’acompte et le solde ; l’écran montre les ajustements en lecture seule, urgence et remise à 0 % ; la barre du bas reste visible sous `lg` avec le total HT, le bénéfice net et la marge réelle. Les réglages (story 3) portent le prix minimum par défaut.
- **Ce qui manque** : l’urgence, la remise et le prix minimum dans le total ; l’enregistrement des ajustements d’un brouillon ; le récapitulatif qui détaille sous-total, urgence, remise, prix minimum, acompte et solde.
- **Hors périmètre** : la validité, le client et l’objet (story 17) ; les lignes de l’urgence et de la remise dans le PDF (story 24) ; l’avertissement de stock (story 34) ; « Recalculer » (story 30) ; le calcul d’une ligne (story 16).

## Tâches

### data

- `schema.ts`, table `quotes` : `rushSurchargePercent`, `discountPercent` (0 à la création), `minimumPriceCents` (repris des réglages à la création), entiers non nuls, 0 par défaut pour les devis déjà créés. Migration générée.
- `quotes.repository.ts` : `updateQuoteAdjustments(id, adjustments)` (urgence, remise, acompte, délai). Fake (avec `setFakeQuoteStatus` pour les tests) et contrat.

### business

- `quotes.validator.ts` : `quoteAdjustmentsSchema` depuis la table : urgence, remise et acompte de 0 à 100 %, délai de 0 à 365 jours ouvrés, entiers ; `checkQuoteAdjustments` pour le formulaire ; `adjustQuoteValidator` (le numéro du devis et les ajustements).
- `quotes.service.ts` :
  - `quoteFigures(lines, adjustments)` : sous-total des pièces, urgence, remise, prix minimum, total HT, puis bénéfice net, marge réelle, acompte et solde depuis le total ;
  - `createQuote` garde le prix minimum des réglages (0 s’il n’a jamais été enregistré), urgence et remise à 0 ;
  - `getQuote` rend les ajustements du devis ;
  - `adjustQuote(number, adjustments)` : enregistre les ajustements d’un brouillon ; un devis qui n’est plus un brouillon → `QuoteNotDraft`.
- `quotes.functions.ts` : `adjustQuoteFn` (POST), qui rend un `Result`.
- `labels.ts` : le libellé de `QuoteNotDraft`.

### ui

- `quote-adjustments-panel.tsx` : la fiche « Ajustements du devis » ; les textes saisis sont lus (« 20 % », « 10 jours ouvrés »), contrôlés avec le schéma partagé, puis envoyés ; message sous le champ refusé ; succès → `toast.success`, erreur → `toast.error` avec le libellé du tag, puis `router.invalidate()`. Hors brouillon, champs désactivés et sans bouton.
- `quote-detail-screen.tsx` : la fiche branchée ; le récapitulatif montre le sous-total, l’urgence et la remise quand il y en a, le prix minimum quand il s’applique, l’acompte et le solde.

## Critères et tests

| Critère                                                                                                  | Tests                                                                                                                                                                                                                                         | Couche                                 |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Urgence et remise enregistrées → l’urgence majore et la remise réduit le total HT                   | `quoteFigures` (unitaire) ; `adjustQuote` puis `getQuote` (service) ; `updateQuoteAdjustments` (contrat) ; la fiche envoie les ajustements, le récapitulatif montre sous-total, urgence et remise (jsdom) ; total relevé puis recalculé (e2e) | unitaire, service, contrat, jsdom, e2e |
| C2 · Total sous le prix minimum → il vaut le prix minimum                                                | `quoteFigures` (unitaire) ; prix minimum des réglages gardé à la création (service) ; « Prix minimum » au récapitulatif (jsdom)                                                                                                               | unitaire, service, jsdom               |
| C3 · Total HT 1 000 € et 30 % d’acompte → acompte 300 €, solde 700 €                                     | `quoteFigures` (unitaire) ; acompte enregistré (service) ; acompte et solde au récapitulatif (jsdom)                                                                                                                                          | unitaire, service, jsdom               |
| C4 · Urgence, remise ou acompte hors de 0 à 100 % → refusé                                               | schéma (unitaire) ; la fiche refuse et n’envoie rien (jsdom, e2e)                                                                                                                                                                             | unitaire, jsdom, e2e                   |
| C5 · Délai hors de 0 à 365 jours ouvrés → refusé                                                         | schéma (unitaire) ; la fiche refuse et n’envoie rien (jsdom, e2e)                                                                                                                                                                             | unitaire, jsdom, e2e                   |
| C6 · Sur tablette et téléphone, total HT, bénéfice net, marge réelle et avertissements de stock visibles | la barre du bas montre le total ajusté (jsdom) ; après défilement à 768 et 390 px, la barre reste visible avec le total ajusté (e2e)                                                                                                          | jsdom, e2e                             |

e2e : `e2e/quotes-adjustments.spec.ts`, en série ; il crée son propre devis (imprimante, bobine, client et pièce de l’exécution, 999 pièces pour rester au-dessus de tout prix minimum) avec `createDraftQuote` du module partagé `e2e/quotes.ts`, et compare des valeurs relatives à ce devis ; il vérifie aussi l’absence de débordement du devis ajusté.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Arrondi du total** : total HT = max(arrondi au centime de sous-total × (1 + urgence) × (1 − remise), prix minimum), en un seul arrondi (« au centime, sans autre arrondi »). Les montants affichés de l’urgence et de la remise s’en déduisent (urgence = sous-total majoré arrondi − sous-total ; remise = sous-total majoré arrondi − total avant minimum) : sous-total + urgence − remise = total, au centime.
2. **Prix minimum gardé sur le devis** : repris des réglages à la création, comme l’acompte et le délai (`INTENT.md`, « Par défaut sur un nouveau devis ») ; un réglage modifié ensuite ne change pas le devis (story 30). Il ne se saisit pas sur le devis (`INTENT.md` ne le compte pas dans les ajustements). Jamais enregistré, il vaut 0.
3. **Bénéfice, marge, acompte et solde** partent du total HT ajusté.
4. **Une fiche, un bouton** : urgence, remise, acompte et délai s’enregistrent ensemble avec « Enregistrer », comme un groupe de réglages ; rien n’est enregistré en quittant un champ. Confirmation « Ajustements enregistrés. ».
5. **Validité** : reste affichée dans la fiche, en lecture seule ; sa modification vient avec la story 17.
6. **Seul un brouillon s’ajuste** : hors brouillon, la fiche est désactivée et sans bouton ; côté serveur, un devis qui n’est plus un brouillon est refusé (`QuoteNotDraft`, « Ce devis n’est plus un brouillon : ses ajustements ne changent plus. »), le cas d’une page restée ouverte après l’envoi.
7. **Saisie** : pourcentages entiers (« 20 », « 20 % ») et jours ouvrés entiers (« 10 », « 10 jours ouvrés »), lus comme dans les réglages, avec les mêmes messages pour un texte illisible ; messages de plage : « L’urgence va de 0 à 100 %. », « La remise va de 0 à 100 %. », « L’acompte va de 0 à 100 %. », « Le délai de réalisation va de 0 à 365 jours ouvrés. ». Un nombre à virgule est arrêté par la lecture du formulaire ; le schéma le refuse aussi côté serveur. Chaque champ fait 20 caractères au plus (« 365 jours ouvrés » en fait 16 ; `INTENT.md` ne donne pas de longueur).
8. **Récapitulatif**, comme le prototype : « Sous-total des pièces » puis « Urgence » (« + 20 %, soit 8,53 € ») quand il y a une urgence ; « Remise » (« − 10 %, soit 4,27 € ») quand il y a une remise ; « Prix minimum appliqué » quand il s’applique ; puis « Acompte de 30 % » et « Solde ». Le solde s’ajoute au prototype, qui ne le montrait que dans le PDF.
9. **C6** : la barre du bas (total HT, bénéfice net, marge réelle) existe depuis la story 15 et reste visible ; la story vérifie qu’elle suit les ajustements. L’avertissement de stock vient avec la story 34, qui l’ajoutera à la barre.
10. **Tests de l’écran** dans `quote-adjustments.test.tsx`, sur un devis sans préchauffage : leurs montants se lisent sur le devis calculé et ne dépendent pas du calcul d’une ligne (story 16) ; les montants exacts sont prouvés par `quoteFigures`.
11. **Liste des devis et fiche client** (story 20, intégrée depuis `dev`) : elles montrent le total ajusté (urgence, remise, prix minimum de chaque devis).
