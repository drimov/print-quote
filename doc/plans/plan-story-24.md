# Plan · Story 24 · Voir le PDF d’un devis

Issue #87. Branche `story-24`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, la fiche « Aperçu du PDF » (dialogue ouvert par « Aperçu du PDF »).
- **Entités** : aucune.
- **Ce qui existe** : la story 15 a posé la fiche du prototype, remplie depuis le `QuoteView` (avec ses coûts), l’en-tête de l’atelier et les mentions légales en texte de remplacement (« [Nom de votre atelier] ») ; la story 18 donne au devis urgence, remise, prix minimum, acompte et solde ; la story 3 garde dans les réglages l’en-tête (nom, adresse, SIRET, email d’envoi, téléphone, logo en champ texte, issue #132) et les mentions légales.
- **Ce qui manque** : un contenu du PDF préparé côté serveur, sans aucun coût ; l’en-tête et les mentions légales des réglages ; les lignes d’urgence et de remise quand il y en a.
- **Hors périmètre** : l’envoi par email (story 25) ; le logo en fichier (issue #132).

## Tâches

### business

- `quote-pdf.service.ts` (nouveau fichier, pour ne pas toucher `quotes.service.ts`) :
  - `QuotePdf` : ce que le PDF affiche, prêt à montrer (textes et montants formatés), et rien d’autre : en-tête de l’atelier, client, titre, dates et objet, lignes (désignation, quantité, PU HT, total HT), totaux, conditions, zone « Bon pour accord », nom du fichier ;
  - `quotePdf(quote, settings)` : fonction pure, depuis le `QuoteView` et les réglages (en-tête, mentions légales, devise) ;
  - `getQuotePdf(number)` : le devis et les réglages lus, puis `quotePdf` ; `undefined` sans devis.
- `quote-pdf.functions.ts` : `getQuotePdfFn` (GET), qui appelle `getQuotePdf`.

### ui

- `$number.tsx` : le loader charge aussi le contenu du PDF.
- `quote-detail-screen.tsx` : reçoit `pdf` et le passe à la fiche.
- `quote-detail-dialogs.tsx` : `PdfDialog` affiche le `QuotePdf`, sans plus rien lire du `QuoteView`.

### data

- Rien.

## Critères et tests

| Critère                                                                                                                                                                           | Tests                                                                                                                                                                            | Couche                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · Le PDF contient l’en-tête, le client, le numéro, les dates, les lignes, les ajustements, le total HT, l’acompte et le solde, le délai, les conditions et « Bon pour accord » | `quotePdf` (unitaire) ; `getQuotePdf` sur les fakes, en-tête et mentions des réglages (service) ; la fiche affiche ce contenu (jsdom) ; le devis créé ouvert dans l’aperçu (e2e) | unitaire, service, jsdom, e2e |
| C2 · Le PDF ne montre jamais le détail des coûts, la marge ni le bénéfice                                                                                                         | `quotePdf` : ni champ ni texte de coût, de marge ou de bénéfice, ni leurs montants (unitaire) ; la fiche ne les affiche pas (jsdom, e2e)                                         | unitaire, jsdom, e2e          |
| C3 · Une urgence ou une remise nulle n’a pas de ligne                                                                                                                             | `quotePdf` avec et sans urgence, avec et sans remise (unitaire) ; la fiche d’un devis sans ajustement (jsdom)                                                                    | unitaire, jsdom               |

e2e : `e2e/quotes-pdf.spec.ts`, en série, noms uniques par exécution (`Date.now()`) ; il crée son devis avec `createDraftQuote` de `e2e/quotes.ts`, ouvre l’aperçu et y lit l’en-tête, le client, le numéro, les lignes, le total HT, l’acompte, le solde et « Bon pour accord », sans « Bénéfice » ni « Marge ».

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Un contenu préparé, deux rendus** : `quotePdf` prépare côté serveur tout ce que le PDF affiche, en textes prêts à montrer ; il ne reçoit pas les coûts dans sa sortie, si bien qu’aucun rendu (l’aperçu aujourd’hui, le fichier PDF joint à l’email ensuite) ne peut les montrer (C2). Les tests portent sur cette fonction pure, pas sur des octets.
2. **Aperçu en HTML dans le dialogue**, comme la fiche du prototype : un PDF dans un `iframe` ne s’affiche pas sur Chrome Android ni bien sur Safari iOS (l’outil vise aussi téléphone et tablette), et la CSP prévue (`frame-ancestors 'none'`) l’interdirait.
3. **Nouveau service** `quote-pdf.service.ts` plutôt qu’un ajout dans `quotes.service.ts`, partagé avec les stories en cours ; il réutilise `getQuote` et `getQuoteSettings`.
4. **En-tête** : le nom de l’atelier en gras, puis l’adresse, « SIRET … », l’email d’envoi et le téléphone ; un champ vide des réglages n’a pas de ligne. Le logo n’est pas montré : c’est encore un champ texte, son fichier vient avec l’issue #132.
5. **Totaux**, d’après le prototype : « Sous-total HT » quand une urgence, une remise ou le prix minimum change le total ; « Majoration urgence (20 %) » ; « Remise (10 %) » avec « − » devant le montant ; « Minimum de commande » quand le prix minimum s’applique ; puis « Total HT », « Acompte à la commande (30 %) » et « Solde à la livraison ».
6. **Conditions** : « Délai de réalisation : 5 jours ouvrés. », « Conditions de paiement : acompte à la commande, solde à la livraison. », puis les mentions légales des réglages quand il y en a.
7. **Mentions légales et en-tête** : ceux des réglages au moment de l’aperçu. Le devis ne garde pas ses mentions légales à la création ; si elles doivent être figées par devis comme l’acompte, il faudra une colonne (à décider plus tard).
8. **Dates** au format de l’écran (« 9 déc. 2026 »), montants avec `formatCents` dans la devise des réglages.
9. **Fichier PDF** : `INTENT.md` parle d’un vrai PDF joint à l’email (story 25). La génération retenue est `@react-pdf/renderer` 4.9.2 (vérifiée sur npm, modifiée le 26/11/2026 ; API `renderToBuffer` vérifiée sur react-pdf.org/node ; React 19 pris en charge depuis 4.1), rendue côté serveur depuis `QuotePdf`. Son ajout (`pnpm add`) a été refusé par les permissions de l’agent : le bouton « Télécharger le PDF » reste celui du prototype, et la génération du fichier est un point ouvert (voir le rapport).
