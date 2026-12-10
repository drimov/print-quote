# Plan · Story 27 · Modifier un devis envoyé

> **Historique** : ce plan décrit l’état de la story à son écriture (envoi SMTP seul, `saveSender`, `ensureSender`). L’envoi passe depuis par Resend quand `RESEND_API_KEY` est défini, sinon par SMTP (`src/lib/mailer.ts`) ; voir le code pour l’état actuel.

Issue #90. Branche `story-27`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, le bouton « Modifier » d’un devis envoyé, puis la note d’annulation du devis annulé (« Annulé le 9 déc. : remplacé par D-20261209-02. »), avec le lien vers la version qui le remplace.
- **Entités** : aucune nouvelle ; un devis garde le moment de son annulation (`quotes.cancelledAt`) et la version qui le remplace (`quotes.replacedById`).
- **Ce qui existe** : l’instantané d’un devis et de ses lignes (stories 15 à 19 et 23) ; la numérotation par jour avec `quote_day_counters` ; `markQuoteSent` et `sentAt` (story 25) ; la garde de statut dans le repository ; le bouton « Modifier » du prototype, à l’écran sans action (story 15) ; les panneaux en lecture seule hors brouillon.
- **Ce qui manque** : la copie du devis envoyé en brouillon et son annulation, en une transaction ; l’action « Modifier » ; la note d’annulation et son lien.
- **Hors périmètre** : le recalcul de la copie (story 30) ; l’annulation des devis expirés et sa note (story 28) ; marquer accepté ou refusé (story 26) ; « Renvoyer par email ».

## Tâches

### data

- `schema.ts` : `quotes.cancelledAt` (timestamp avec fuseau, nul tant que le devis n’est pas annulé) et `quotes.replacedById` (le devis qui le remplace, nul sinon) ; migration générée.
- `quotes.repository.ts` (ajouts en fin de fichier) :
  - `replaceSentQuote(id, issuedOn, cancelledAt)` : en une transaction, seulement sur un devis envoyé (verrouillé) : la copie prend le rang suivant du jour `issuedOn`, en brouillon, avec le client, l’objet, la validité, les ajustements et le prix minimum du devis ; ses lignes sont copiées à l’identique (instantané compris) ; le devis passe en annulé, avec `cancelledAt` et `replacedById`. Rend le rang de la copie, ou `undefined` si le devis n’est plus envoyé.
  - `getQuoteDay(id)` : le jour et le rang d’un devis, pour écrire son numéro.
  - Leur fake, et leur test de contrat sur les deux.

### business

- `quotes.service.ts` :
  - (ajouts en fin de fichier) `QuoteNotSent` (`Data.TaggedError`) et `reviseQuote(number)` : vérifie le devis envoyé, numérote la copie au jour du fuseau des réglages, rend le numéro de la copie ; un devis qui n’est plus envoyé, avant ou pendant la copie, échoue en `QuoteNotSent` ; `replacement(quote)` : la note d’annulation (jour d’annulation dans le fuseau des réglages, numéro de la copie).
  - `QuoteView.replacement` : `{ cancelledOn, quoteNumber } | null`, rempli par `getQuote`.
- `quotes.functions.ts` : `reviseQuoteFn` (POST, `quoteNumberValidator`).
- `labels.ts` : libellé de `QuoteNotSent`.

### ui

- `quote-detail-screen.tsx` : « Modifier » appelle `reviseQuote` ; succès → toast « D-… annulé. Brouillon D-… créé pour le modifier, à renvoyer. » puis ouverture du brouillon ; erreur → toast du libellé, puis `router.invalidate()`. La note d’annulation, au-dessus du devis, avec le lien vers la copie.
- `$number.tsx` : la prop `reviseQuote`.

## Critères et tests

| Critère                                                                                            | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Couche                    |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| C1 · Modifier un devis envoyé le passe en annulé et crée un brouillon copié avec un nouveau numéro | `reviseQuote` : copie en brouillon numérotée au jour de la modification (`D-20261210-01`, rang suivant du jour), lignes, ajustements, client, objet, validité et prix copiés à l’identique, sans recalcul même après un changement de réglages ; l’original annulé ; un devis brouillon, accepté, refusé ou annulé refusé (`QuoteNotSent`) ; un devis qui change de statut pendant la copie refusé ; un numéro inconnu meurt (service). `replaceSentQuote` réel et fake : copie, rang du jour, annulation, seulement un devis envoyé (contrat). « Modifier » : toast, ouverture de la copie, original annulé ; erreur affichée (jsdom). Spec e2e. | service, data, jsdom, e2e |
| C2 · Le devis annulé indique la version qui le remplace (et ses prix ne changent plus, issue #90)  | `getQuote` : `replacement` (jour d’annulation dans le fuseau des réglages, numéro de la copie), nul sur un autre devis ; prix de l’original inchangés après la copie et après une modification de la copie ; ajustements refusés (service). `getQuoteDay` (contrat). Note « Annulé le … : remplacé par D-… » et son lien vers la copie (jsdom). Spec e2e : note et lien suivis.                                                                                                                                                                                                                                                                   | service, data, jsdom, e2e |

Libellé : `QuoteNotSent` (unitaire, `labels.test.ts`).

e2e : `e2e/quotes-revise.spec.ts`, en série, noms uniques par exécution (`Date.now()`) : crée le brouillon avec `createDraftQuote`, l’envoie par l’écran (`ensureSender` et `sendDraftQuote` de `e2e/quotes.ts`), clique « Modifier », vérifie le brouillon ouvert avec un nouveau numéro et la même pièce, puis revient sur l’original : badge « Annulé », note et lien vers la copie.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Copie à l’identique, sans recalcul** : lignes (instantané des coûts, minutes, produit d’origine), client, objet, validité, acompte, délai, urgence, remise et prix minimum. Le recalcul avec les réglages du moment relève de la story 30 (« Recalculer »), qui dépend de cette story.
2. **Numéro** : celui du jour de la modification, dans le fuseau des réglages, au rang suivant de `quote_day_counters` (jamais réutilisé). La date d’émission de la copie est ce jour : sa fin de validité repart de là, avec la même validité en jours.
3. **Une transaction dans le repository** : la copie, ses lignes et l’annulation de l’original ensemble, sur le devis verrouillé et revérifié envoyé ; un devis qui change de statut entre-temps (accepté dans un autre onglet, déjà modifié) est gardé tel quel.
4. **Lien** : `quotes.replacedById` sur l’original (la story demande l’original qui indique sa nouvelle version), et `quotes.cancelledAt` pour la date de la note, comme le prototype (« Annulé le 1 déc. : remplacé par D-20261201-01. »). La note ne s’affiche que pour un devis remplacé : celle d’un devis expiré revient à la story 28.
5. **Erreur** : `QuoteNotSent`, partagée avec « Marquer accepté / refusé » (story 26), avec un seul libellé : « Ce devis n’est plus envoyé : rechargez la page. ». Le libellé de `QuoteNotDraft` reste inchangé.
6. **Après « Modifier »** : le toast du prototype, puis l’écran ouvre le brouillon copié, que l’imprimeur vient modifier (le prototype restait sur l’original ; ouvrir la copie évite un clic, le lien de la note y mène aussi).
7. **Note** : un `output` en bordure pointillée `status-cancelled`, comme le badge annulé du prototype, au-dessus des avertissements de stock ; le numéro est un lien vers la copie.
8. **e2e** : `ensureSender` dans `e2e/quotes.ts`, à côté de `saveSender` et `sendDraftQuote` (story 26). Il garde l’adresse d’envoi des réglages et n’en enregistre une que s’il n’y en a aucune : les réglages sont une seule ligne, et changer l’adresse pendant que `quotes-send.spec.ts` tourne en parallèle ferait échouer sa vérification de l’expéditeur.
