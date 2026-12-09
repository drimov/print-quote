# Plan · Story 28 · Annuler les devis expirés

Issue #91. Branche `story-28`, depuis `story-26` (en review, pas encore fusionnée dans `dev`).

## Périmètre

- **Écrans** : `/quotes` (onglets par statut) et `/quotes/$number` (badge, actions du statut).
- **Entités** : aucune nouvelle ; aucune colonne nouvelle.
- **Ce qui existe** : le statut `cancelled` et son badge « Annulé » (`labels.ts`) ; les onglets de `/quotes`, un par statut (story 20) ; un devis annulé n’a que « Aperçu du PDF » (story 15) ; `decideQuote` refuse un devis qui n’est plus envoyé (`QuoteNotSent`, garde `status = 'sent'` dans la requête, story 26) ; toute modification exige un brouillon (`QuoteNotDraft`) ; la fin de validité = date d’émission + validité (`getQuote`, `validUntil`).
- **Ce qui manque** : le passage en annulé d’un devis envoyé dont la fin de validité est passée.
- **Hors périmètre** : le tableau de bord (story 33) ; « Modifier » un devis envoyé et sa note « remplacé par » (story 27) ; la suppression d’un brouillon (story 29).

## Tâches

### data

- `quotes.repository.ts` (à la fin) : `cancelExpiredQuotes(today)`, une seule requête : passe en annulé chaque devis envoyé dont la fin de validité (`issuedOn + validityDays`) est avant `today` ; donne le nombre de devis annulés. Son fake, et son test de contrat sur les deux.

### business

- `quotes.service.ts` : `cancelExpired` (à la fin) calcule le jour d’aujourd’hui dans le fuseau des réglages et appelle `cancelExpiredQuotes`. Il passe d’abord, en une ligne, dans `getQuote` (détail, PDF, email), `listQuotes`, `listClientQuotes` et `decideQuote`.

### ui

- Rien de nouveau : le badge « Annulé », les actions d’un devis annulé (sans « Marquer accepté ») et l’onglet « Annulés » existent déjà ; ils suivent le statut lu.

## Critères et tests

| Critère                                                                                    | Tests                                                                                                                                                                                                                                                                                                                                                                                                       | Couche               |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| C1 · Un devis envoyé dont la validité est passée sans acceptation est annulé à l’ouverture | `cancelExpiredQuotes` réel et fake : seul un envoyé, seulement après sa fin de validité (contrat) ; `getQuote` : annulé le lendemain de la fin de validité, encore envoyé le dernier jour, la limite dans le fuseau des réglages (Paris, New York), un brouillon, un accepté, un refusé restent tels quels, ses prix ne changent pas (service) ; l’écran du devis expiré montre le badge « Annulé » (jsdom) | data, service, jsdom |
| C2 · Un devis expiré ne peut plus être marqué accepté                                      | `decideQuote` sur un devis expiré : `QuoteNotSent`, il reste annulé, sans date de décision (service) ; l’écran du devis expiré n’a plus « Marquer accepté » ni « Marquer refusé » (jsdom)                                                                                                                                                                                                                   | service, jsdom       |
| C3 · Un onglet de `/quotes` ne montre que les devis de son statut                          | `listQuotes` : le devis expiré est dans « Annulés », plus dans « Envoyés » ; `listClientQuotes` : annulé sur la fiche du client (service) ; l’onglet « Annulés » de l’écran le montre avec son badge, « Envoyés » ne le montre plus (jsdom). Les onglets eux-mêmes viennent de la story 20 (déjà testés)                                                                                                    | service, jsdom       |

e2e : un devis expiré ne se produit pas par l’écran sans attendre (validité d’au moins 1 jour, date d’émission = jour de création). Le service le prouve en unitaire, sous `TestClock`. Ce qui reste faisable par l’écran (C3 avec des brouillons, envoyés, acceptés et refusés) est déjà livré par les stories 20 et 26 : une spec qui le couvre passe avant le code (voir Décisions, 6).

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Quand l’annulation se fait : à la lecture**. `INTENT.md` dit seulement qu’un envoyé « dont la date de validité passe sans acceptation devient annulé », et le critère « when je l’ouvre, then il est annulé » ; le prototype n’a pas de tâche planifiée. Chaque lecture des devis (liste, fiche client, détail, PDF, email) et chaque décision commence par une seule requête qui annule les envoyés expirés : le statut gardé en base reste la seule vérité, pour les onglets, la garde de `decideQuote` et le tableau de bord à venir. Pas de tâche planifiée : rien à lancer ni à surveiller, et un devis n’est jamais vu envoyé après sa fin de validité.
2. **Expiré quand** : le jour d’aujourd’hui, dans le fuseau des réglages, est après la date de fin de validité (date d’émission + validité). Le dernier jour de validité, le devis est encore envoyé.
3. **Seul un envoyé expire** : un brouillon garde son statut (il n’est pas parti) ; un accepté ou un refusé aussi.
4. **Pas de colonne** : aucune donnée nouvelle n’est nécessaire. La story 27 ajoute `cancelledAt` et `replacedById` ; une fois les deux fusionnées, la requête pourra aussi remplir `cancelledAt` (fusion simple, aucune migration en double).
5. **Pas de note « expiré » à l’écran** : le badge « Annulé » et l’en-tête « valable jusqu’au … » disent déjà pourquoi ; une note distincte de celle de la story 27 (« remplacé par ») demanderait de savoir si le devis a été remplacé, ce que seule la story 27 garde.
6. **e2e** : une spec écrite pour C3 par l’écran (brouillon, envoyé, accepté, refusé, chacun dans son onglet) passe sur le code de départ : retirée, comme tout test vert avant le code, et signalée.
7. **Tests existants** : `quotes-list.service.test.ts`, `quotes-list.test.tsx` et `clients.test.tsx` prennent le fake des réglages, que la liste lit désormais (fuseau horaire).
8. **Horloge des tests** : des tests existants créaient un devis le 9 décembre 2026 sous `TestClock`, puis le relisaient à l’heure réelle ; envoyés, ils auraient expiré dès février 2027 (11 tests, vus en avançant la date système à 2028). `runOnFakes` gagne `freezeFakesClock(moment)`, qui fige sous `TestClock` l’heure des services lancés sur les fakes ; les cinq fichiers concernés la figent au 12 décembre 2026. Un service qui fournit son propre `TestClock` le garde.
9. **Un seul service, pas de vérification avant la décision** : `decideQuote` annule d’abord les devis expirés, puis la garde `status = 'sent'` de la requête refuse le devis expiré (`QuoteNotSent`, libellé de la story 26).
10. **Après la fusion de `dev` (story 27)** : la requête d’expiration remplit `cancelledAt` au moment de l’annulation (`replacedById` reste nul) ; `reviseQuote` annule d’abord les devis expirés : un devis expiré ne se modifie plus (`QuoteNotSent`). Le prototype n’a pas de note pour un devis expiré, seulement « Annulé le … : remplacé par … » : aucune note ajoutée.
