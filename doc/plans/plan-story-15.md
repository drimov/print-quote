# Plan · Story 15 · Créer un devis pour une pièce ponctuelle

Issue #78. Branche `story-15`, depuis `dev`.

## Périmètre

- **Écrans** : `/quotes/new`, le formulaire du devis à côté de la fiche du fichier tranché (client, objet, désignation, marge réelle, quantité, « Calculer le devis ») ; `/quotes/$number`, le devis calculé (badge, pièces, détail du coût de revient, main-d’œuvre par étape, récapitulatif).
- **Entités** : `quote` (table `quotes`) et `quoteLine` (table `quote_lines`), plus le compteur des numéros du jour (`quote_day_counters`).
- **Ce qui existe** : l’import du G-code, l’imprimante reconnue ou choisie, la bobine reconnue, choisie ou créée (stories 13 et 14) ; les réglages : frais fixes et coût par heure (story 1), taux de main-d’œuvre, électricité et consommables (story 2), valeurs par défaut d’un devis, devise et fuseau (story 3) ; les imprimantes, leur amortissement et leur usure horaire (stories 4 à 7) ; les bobines et leur prix au kg (story 8) ; le formulaire de client (story 11) ; les minutes préremplies d’un produit (story 21) ; les écrans du devis sur fixtures (code-screens).
- **Ce qui manque** : les tables et leur repository, le calcul d’une ligne et du devis, le numéro du jour, le schéma partagé formulaire / serveur, les server functions, le formulaire branché (client créé depuis le devis, bobine et imprimante retenues), le devis lu en base.
- **Hors périmètre** (valeur neutre ici) : échecs, préchauffage, coefficient d’usure de la buse, arrondi du temps (story 16) ; modifier une ligne, ses minutes, le client, l’objet, la validité (story 17) ; urgence, remise, prix minimum (story 18) ; plusieurs pièces (story 19) ; la liste des devis (story 20) ; le produit du catalogue (story 23) ; PDF et envoi (stories 24, 25) ; impressions (story 31) ; « Recalculer » (story 30) ; prix au kg de la dernière bobine de la référence et stock du devis (story 34).

## Tâches

### data

- `schema.ts` :
  - `quotes` : `issuedOn` (date du jour dans le fuseau des réglages), `dayNumber` (rang du jour, unique avec `issuedOn`), `clientId`, `subject`, `status` (`draft` à la création), `validityDays`, `depositPercent`, `leadTimeBusinessDays` (repris des réglages) ;
  - `quote_lines` : `quoteId`, `slicedFileId`, `spoolId`, `printerId`, `name`, `quantity`, `realMarginPercent`, les minutes des six étapes, `otherCostsCents`, et l’instantané du calcul : nom de la bobine, modèle de l’imprimante, filament compté, plateaux, temps d’un plateau, montants filament / électricité / usure machine / consommables / frais fixes, taux horaire de chaque étape ;
  - `quote_day_counters` : dernier rang donné pour chaque jour.
  - Migration générée (`vp run db:generate`).
- `quotes.repository.ts` : `addQuote(quote, line)` (une transaction : rang du jour, devis, ligne ; rend le rang) ; `getQuote(issuedOn, dayNumber)` (le devis et ses lignes). Fake et contrat.
- Tests de contrat : un projet vitest `data` qui lance les fichiers de contrat l’un après l’autre (les tables se référencent) ; les `truncate` des clients et des bobines passent en `cascade`.

### business

- `quotes.validator.ts` : `newQuoteSchema` depuis les tables : client, objet (obligatoire, 80 caractères au plus), fichier tranché, bobine, imprimante, désignation (obligatoire, 80 caractères au plus), quantité (1 à 999), marge réelle (0 à 95 %) ; `checkNewQuote` pour le formulaire ; `quoteNumberValidator`.
- `quotes.service.ts` :
  - `quoteNumber(issuedOn, dayNumber)` (« D-20261209-01 ») et sa lecture ;
  - `calculateLine` : plateaux, filament compté, temps, chaque coût, coût de revient, prix de vente, prix d’une pièce ;
  - `createQuote(input)` : lit fichier tranché, bobine, imprimante, réglages, date du jour (horloge Effect, fuseau des réglages) ; enregistre l’instantané ; rend le numéro ;
  - `getQuote(number)` : le devis prêt à afficher (lignes calculées, total HT, coût de revient, bénéfice net, marge réelle, temps passé, gain horaire, acompte et solde).
- `quotes.functions.ts` : `createQuoteFn` (POST), `getQuoteFn` (GET).

### ui

- `/quotes/new` : le `loader` lit les clients (`listClientsFn`) ; fixtures supprimées. Formulaire : client (« Nouveau client… » ouvre le formulaire de client partagé, le client créé est choisi), objet et désignation préremplis du nom de la pièce, marge réelle, quantité ; « Calculer le devis » contrôle avec le schéma partagé, crée le devis, ouvre `/quotes/$number`. La bobine et l’imprimante reconnues ou choisies sont celles de la ligne.
- `client-form-dialog.tsx` passe dans `src/routes/-components/` (partagé par les clients et le devis).
- `/quotes/$number` : le `loader` lit `getQuoteFn` (introuvable → page 404) ; fixtures supprimées ; l’écran affiche le devis calculé.
- `lib/format.ts` : dates d’un devis (« 9 déc. », « 8 janv. 2027 »).

## Critères et tests

| Critère                                                                                                                                       | Tests                                                                                                                                                                                                                                    | Couche                          |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| C1 · Deux devis le 9 décembre 2026 → D-20261209-01 et D-20261209-02                                                                           | `quoteNumber` (unitaire) ; `createQuote` sous `TestClock`, jour dans le fuseau des réglages, rang jamais réutilisé (service) ; `addQuote` rend 1 puis 2, compteur par jour (contrat) ; numéro au format attendu après « Calculer » (e2e) | unitaire, service, contrat, e2e |
| C2 · G-code importé → désignation et objet préremplis du nom de la pièce                                                                      | le formulaire préremplit objet et désignation (jsdom, e2e)                                                                                                                                                                               | jsdom, e2e                      |
| C3 · Client créé depuis le formulaire → choisi, et dans la liste des clients                                                                  | « Nouveau client… » ouvre le formulaire, le client enregistré est choisi et envoyé (jsdom) ; le client créé apparaît dans `/clients` (e2e)                                                                                               | jsdom, e2e                      |
| C4 · Coût de revient 60 €, marge 75 % → 240 €                                                                                                 | `salePriceCents` (unitaire) ; ligne calculée (service)                                                                                                                                                                                   | unitaire, service               |
| C5 · 10 pièces de 20 g à 4 copies → 200 g sur 3 plateaux                                                                                      | `calculateLine` : plateaux, filament compté, coût du filament (service) ; « 200 g », « 3 plateaux » sur le devis (jsdom) ; filament et plateaux du devis créé (e2e)                                                                      | service, jsdom, e2e             |
| C6 · Devis calculé → brouillon (badge), coût de revient détaillé, bénéfice net, marge réelle, temps passé, gain horaire ; minutes préremplies | chaque coût selon les formules, main-d’œuvre par unité, totaux du devis (service) ; `getQuote` (service) ; écran : badge, détail, récapitulatif, minutes (jsdom) ; devis ouvert après « Calculer » puis après rechargement (e2e)         | service, jsdom, e2e             |
| C7 · Objet vide ou > 80, quantité hors 1–999, marge > 95 % → refusé                                                                           | schéma (unitaire) ; le formulaire refuse et n’envoie rien (jsdom, e2e)                                                                                                                                                                   | unitaire, jsdom, e2e            |

e2e : `e2e/quotes-one-off-part.spec.ts`, en série ; `quote_lines`, `quotes`, `quote_day_counters` ajoutées au `truncate` de `e2e/global-setup.ts`.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Valeurs neutres** : sans échecs (la ligne « Échecs » n’apparaît qu’avec la story 16), sans préchauffage, coefficient de la buse à 1, temps exact ; total HT = somme des prix des lignes, sans urgence, remise ni prix minimum (story 18), urgence et remise affichées à 0 % ; prix au kg de la bobine choisie (story 34).
2. **Taux tels qu’affichés** : le calcul part des taux que l’outil affiche au centime : prix au kg de la bobine, amortissement et usure horaires de l’imprimante, coût des frais fixes par heure. Chaque coût est arrondi au centime, le coût de revient est leur somme, le prix de vente = coût de revient / (1 − marge), arrondi au centime ; prix d’une pièce = prix de la ligne / quantité, au centime.
3. **Main-d’œuvre** : les minutes d’une étape comptent une fois par lot, à chaque plateau ou à chaque pièce (minutes × plateaux, minutes × quantité), comme le prototype (« 12 min » par pièce × 4 = 24 €).
4. **Réglage jamais enregistré** : il compte 0 (taux horaires, kWh, consommables, frais fixes, acompte, délai) ; la validité vaut 30 jours ; un devis reste calculable sur une installation neuve.
5. **Instantané** : la ligne garde les montants et taux du calcul, le nom de la bobine et le modèle de l’imprimante ; le devis garde validité, acompte et délai. Un réglage modifié ensuite ne change pas le devis (story 30 proposera « Recalculer »).
6. **Numéro** : `D-` + date d’émission dans le fuseau des réglages + rang du jour sur deux chiffres au moins ; le rang vient d’un compteur par jour, jamais réutilisé, même après la suppression d’un brouillon (story 29). Un numéro mal formé ou une date impossible donne la page introuvable.
7. **Client obligatoire** (« Choisissez le client. ») : un devis s’adresse à un client. « Nouveau client… », dernier choix de la liste comme sur le prototype, ouvre le formulaire de client de la story 11, sorti dans `src/routes/-components/` ; le client enregistré est choisi.
8. **Désignation** : obligatoire, 80 caractères au plus, comme un nom de produit (aucune limite dans `INTENT.md` pour la désignation ; le prototype la borne à 80).
9. **Marge réelle** : vide au départ (`INTENT.md` la dit saisie, sans valeur par défaut), exemple « 55 % » en indication ; quantité 1 au départ.
10. **Bobine et imprimante** : celles reconnues, ou choisies dans la fiche ; sans l’une ou l’autre, « Choisissez la bobine. » / « Choisissez l’imprimante. » et rien n’est envoyé.
11. **Minutes** : préremplies à la création (0, 10, 5, 3, 5, 2, comme un nouveau produit) ; sur le brouillon, les champs du prototype les montrent par unité, avec leur montant ; leur enregistrement vient avec la story 17.
12. **« Cette pièce est »** : le choix produit / pièce ponctuelle est retiré jusqu’à la story 23 ; le formulaire chiffre une pièce ponctuelle.
13. **Écran du devis** : branché sur la base ; ce qui n’existe pas encore est retiré jusqu’à sa story : « Réglages modifiés » et « Recalculer » (30), note d’annulation (27, 28), alerte de stock (34), impressions et leur fiche (31). Les fiches « Envoyer au client » et « Aperçu du PDF » restent celles du prototype, remplies depuis le devis (envoi et PDF réels : stories 24 et 25). Le champ « Autres coûts » et la ligne « Autres coûts » du détail montrent le montant de la ligne (0 à la création).
14. **Dates** : émis le « 9 déc. », valable jusqu’au « 8 janv. 2027 » (date d’émission + validité), comme le prototype.
15. **Gain horaire et marge** : sans temps passé ou sans total, « — » au lieu d’une division par zéro ; marge réelle en pourcentage entier.
16. **Liste des devis et tableau de bord** : restent sur fixtures (stories 20 et 33) ; leurs liens vers les devis du prototype mènent à la page introuvable. Les trois devis du prototype sortent de `e2e/responsive.spec.ts` ; le débordement du devis créé est vérifié dans la spec de la story.
17. **Tests de contrat en série** : `quote_lines` référence clients, bobines, imprimantes et fichiers tranchés ; les contrats qui vident ces tables (en `cascade`) videraient les devis d’un contrat lancé en parallèle. Les fichiers de `src/data/**` passent dans un projet vitest `data`, un fichier à la fois.
18. **Spec e2e et clients** : un devis crée forcément un client ; `e2e/clients.spec.ts` vérifie la liste vide. Il tourne dans un projet Playwright à lui (`empty-tables`), avant les autres specs, pour garder son état vide.
