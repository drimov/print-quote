# Plan · Story 26 · Marquer un devis accepté ou refusé

Issue #89. Branche `story-26`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, les actions « Marquer accepté » et « Marquer refusé » d’un devis envoyé.
- **Entités** : aucune nouvelle ; le devis garde le moment où il a été accepté ou refusé (`quotes.decidedAt`).
- **Ce qui existe** : les statuts `accepted` et `declined` dans `schema.ts` et leurs badges dans `labels.ts` ; les boutons « Marquer accepté » et « Marquer refusé » à l’écran, sans action (story 15) ; `markQuoteSent` et `sentAt` (story 25) ; la garde de statut revérifiée dans la requête de mise à jour (stories 17, 19, 25) ; les onglets de `/quotes` par statut (story 20) ; l’alerte de stock limitée aux brouillons et aux envoyés (story 34) ; toute modification refusée hors brouillon (`QuoteNotDraft`).
- **Ce qui manque** : le passage d’un devis envoyé en accepté ou refusé, la date de la décision, l’erreur d’un devis qui n’est plus envoyé, les actions de l’écran.
- **Hors périmètre** : le calcul du chiffre d’affaires au tableau de bord (story 33, qui lira `decidedAt`) ; l’expiration (story 28) ; « Modifier » (story 27) ; « Enregistrer une impression » (story 31).

## Tâches

### data

- `schema.ts` : colonne `quotes.decidedAt` (timestamp avec fuseau, nulle tant que le devis n’est ni accepté ni refusé) ; migration générée.
- `quotes.repository.ts` (à la fin) : `markQuoteDecided(id, decision, decidedAt)`, une seule requête, seulement sur un devis envoyé ; dit si le devis a changé. Son fake, et son test de contrat sur les deux.

### business

- `quotes.service.ts` (à la fin) : `decideQuote(number, decision)` passe un devis envoyé en accepté ou refusé, à l’heure du serveur ; donne le mois de la décision dans le fuseau des réglages (`"2026-12"`). Un devis qui n’est pas envoyé : `QuoteNotSent`.
- `quotes.validator.ts` : `decideQuoteValidator` (numéro et décision).
- `quotes.functions.ts` : `decideQuoteFn` (POST).
- `labels.ts` : libellé de `QuoteNotSent`.
- `format.ts` : `formatMonth("2026-12")` → « décembre ».

### ui

- `quote-detail-screen.tsx` : « Marquer accepté » et « Marquer refusé » appellent `decideQuote` ; succès → toast du prototype ; erreur → toast du libellé ; puis `router.invalidate()`. Le badge suit au rechargement des données.
- `$number.tsx` : la prop `decideQuote`.

## Critères et tests

| Critère                                                                     | Tests                                                                                                                                                                                                                                                                                                               | Couche                        |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · Un devis envoyé marqué accepté ou refusé change de badge               | `decideQuote` : accepté, refusé ; seul un envoyé, sinon `QuoteNotSent` (service) ; `markQuoteDecided` réel et fake (contrat) ; les boutons appellent la décision, le toast, l’erreur, le badge à la relecture (jsdom) ; libellé (unitaire) ; spec e2e : un devis accepté, un autre refusé, badge après rechargement | service, data, jsdom, e2e     |
| C2 · Accepté, il compte dans le chiffre d’affaires du mois de l’acceptation | `decideQuote` : moment de la décision gardé, mois dans le fuseau des réglages (31 décembre 23 h 30 UTC → janvier à Paris) (service) ; toast « … il compte dans le chiffre d’affaires de décembre. » (jsdom, e2e) ; `formatMonth` (unitaire). Le calcul du tableau de bord vient avec la story 33.                   | service, jsdom, unitaire, e2e |
| C3 · Accepté ou refusé, ses prix ne changent plus                           | `decideQuote` puis `adjustQuote` : `QuoteNotDraft`, total inchangé (service) ; déjà couvert depuis les stories 17, 19 et 34 : aucune modification hors brouillon, pas d’alerte de stock sur un accepté                                                                                                              | service                       |

e2e : `e2e/quotes-decision.spec.ts`, en série, noms uniques par exécution (`Date.now()`) : deux devis créés par `createDraftQuote`, envoyés par l’écran (`sendDraftQuote`, module partagé `e2e/quotes.ts`), l’un marqué accepté, l’autre refusé.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Critères** : ceux de l’issue #89 (trois), plus complets que `stories.md` (un seul) ; aucun ne contredit `INTENT.md`.
2. **Date de la décision** : une seule colonne `decidedAt`, pour accepté comme pour refusé (le statut dit laquelle). Gardée dès maintenant : le chiffre d’affaires du mois (story 33) se calcule sur elle, dans le fuseau des réglages.
3. **Garde** : seul un devis envoyé se marque accepté ou refusé, revérifié dans la requête (`status = 'sent'`), comme `markQuoteSent`. Sinon `QuoteNotSent` (« Ce devis n’est plus en attente de réponse : il ne se marque plus accepté ni refusé. »), une erreur que l’imprimeur comprend (page restée ouverte). Pas de vérification avant la requête : la requête suffit.
4. **Sans confirmation** : un clic marque le devis, comme le prototype.
5. **Toasts** : ceux du prototype, « D-… accepté : il compte dans le chiffre d’affaires de décembre. » et « D-… refusé. ». Le mois vient du service (mois de la décision dans le fuseau des réglages), l’écran l’écrit (« de » / « d’ » devant une voyelle : avril, août, octobre).
6. **Prix figés** : rien de nouveau ; toute modification exige déjà un brouillon (`QuoteNotDraft`), et l’alerte de stock ne vise que brouillons et envoyés.
7. **Expiration** : un envoyé dont la validité est passée reste marquable ici ; la story 28 le passera en annulé et la garde `status = 'sent'` le refusera alors.
8. **Helper e2e** : l’enregistrement de l’adresse d’envoi (`saveSender`) passe de `e2e/quotes-send.spec.ts` dans `e2e/quotes.ts`, avec `sendDraftQuote` qui envoie un brouillon par l’écran.
