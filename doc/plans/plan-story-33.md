# Plan · Story 33 · Suivre son activité

Issue #96. Branche `story-33`, depuis `story-26` (en review, pas encore fusionnée dans `dev`).

## Périmètre

- **Écran** : `/`, le tableau de bord : les quatre indicateurs du mois comparés au mois précédent, le graphique des 12 derniers mois, les produits et les clients qui rapportent le plus, l’invitation à créer un premier devis.
- **Entités** : aucune nouvelle.
- **Ce qui existe** : l’écran sur fixtures (`dashboard.fixtures.ts`, `dashboard-screen.tsx`, `code-screens`) ; `quotes.decidedAt` et le statut `accepted` (story 26) ; `quoteFigures` et `lineView`, le total HT avec urgence, remise et prix minimum, le bénéfice net et le temps passé (stories 15 à 19) ; `quoteLines.productId` et les produits, actifs et archivés (stories 21 à 23) ; `listQuotes` du repository, tous les devis avec leurs lignes (story 20) ; le fuseau horaire des réglages (`getQuoteSettings`) ; les noms des clients actifs et archivés (`listClients`, `listArchivedClients`).
- **Ce qui manque** : le calcul du tableau de bord, sa server function, le `loader` branché dessus, l’écran nourri par le service, les noms de mois du graphique (`format.ts`).
- **Hors périmètre** : les devis à suivre et l’atelier (story 35, qui dépend des stories 28 et 31) : leurs deux panneaux sortent de l’écran jusqu’à elle. Le chiffre d’affaires de la liste des clients, encore à 0 (`clients.service.ts`) : signalé, pas traité.

## Tâches

### data

- Rien de nouveau : `listQuotes` (tous les devis avec leurs lignes), `listProducts` et `listArchivedProducts` suffisent.

### business

- `dashboard.service.ts` (nouveau) :
  - `acceptedMonth(decidedAt, timeZone)` : le mois (`"2026-12"`) d’une acceptation dans le fuseau des réglages ;
  - `lastMonths(month, 12)` : les 12 mois calendaires qui finissent par ce mois ;
  - `monthFigures(quotes)` : chiffre d’affaires, bénéfice net, marge réelle moyenne et gain horaire d’un ensemble de devis acceptés ;
  - `getDashboard` : le mois en cours (heure du serveur, fuseau des réglages), le précédent, les 12 derniers mois, les classements ; `dashboard: null` sans aucun devis.
- `dashboard.functions.ts` (nouveau) : `getDashboardFn` (GET).

### ui

- `(dashboard)/index.tsx` : le `loader` appelle `getDashboardFn` ; `dashboard.fixtures.ts` est supprimé.
- `dashboard-screen.tsx` : les types viennent du service, montants formatés dans la devise des réglages, hauteurs et largeurs des barres depuis les parts calculées par le service ; panneaux « Devis à suivre » et « Atelier » retirés (story 35).
- `format.ts` (à la fin) : le nom d’un mois avec son année, son abréviation et son initiale.

## Critères et tests

| Critère                                                                             | Tests                                                                                                                                                                                                                                                                                       | Couche              |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| C1 · CA d’un mois = total HT des devis acceptés ce mois-là, sans refusés ni annulés | `getDashboard` : somme des totaux HT (urgence, remise, prix minimum compris) des acceptés du mois ; brouillon, envoyé, refusé, annulé ignorés ; un accepté d’un autre mois compte dans son mois (service) ; spec e2e : l’écart du CA du mois avant et après un devis accepté = son total HT | service, e2e        |
| C2 · Chaque indicateur : valeur du mois et du mois précédent                        | `getDashboard` : valeurs du mois et du précédent pour les quatre indicateurs, évolution du CA en % (service) ; écran : « … en novembre » sous chaque indicateur (jsdom)                                                                                                                     | service, jsdom      |
| C3 · Bénéfice net, marge réelle moyenne, gain horaire du mois                       | `getDashboard` : bénéfice net = somme, marge = bénéfice / CA, gain horaire = bénéfice / temps passé ; sans CA ni temps, pas de valeur (service) ; écran : « — » (jsdom)                                                                                                                     | service, jsdom      |
| C4 · Meilleurs produits et meilleurs clients                                        | `getDashboard` : classement par montant sur les 12 mois, un produit archivé garde son nom, une pièce ponctuelle n’entre pas dans les produits, un client archivé garde son nom, 5 au plus (service) ; écran : noms et montants (jsdom)                                                      | service, jsdom      |
| C5 · Survol ou toucher d’un mois : CA et bénéfice net                               | `getDashboard` : 12 mois du plus ancien au mois en cours, parts des barres (service) ; écran : chaque mois focalisable avec son libellé « Novembre 2026 : chiffre d’affaires …, bénéfice net … » (jsdom) ; spec e2e : survol du mois en cours, son infobulle                                | service, jsdom, e2e |
| C6 · Accepté le dernier jour du mois, placé le mois suivant par le fuseau           | `getDashboard` : accepté le 31 décembre à 23 h 30 UTC → janvier à Paris, décembre à New York (service, `TestClock`)                                                                                                                                                                         | service             |
| C7 · Sans données, invitation à créer un premier devis                              | `getDashboard` : `dashboard: null` sans aucun devis (service) ; écran : « Aucun devis pour l’instant » et deux liens « Nouveau devis » (jsdom)                                                                                                                                              | service, jsdom      |

e2e : `e2e/dashboard.spec.ts`, en série, noms uniques (`Date.now()*10+n`) : lit le CA et le bénéfice net du mois, crée un devis par l’écran (`createDraftQuote`, `sendDraftQuote`, « Marquer accepté »), relit le tableau de bord et compare l’écart au total HT du devis ; survole le mois en cours du graphique.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Mois en cours** : l’heure du serveur, dans le fuseau des réglages ; le mois précédent est le mois calendaire d’avant.
2. **Mois d’un devis** : celui de `decidedAt` dans le fuseau des réglages, au moment du calcul (un changement de fuseau reclasse les devis).
3. **Marge réelle moyenne** : pondérée par le chiffre d’affaires, bénéfice net du mois / CA du mois, au pourcentage entier ; « — » sans CA.
4. **Gain horaire** : bénéfice net du mois / temps passé du mois (impression + main-d’œuvre des devis acceptés) ; « — » sans temps.
5. **Évolution du CA** : « + 269 % (378,95 € en novembre) » comme le prototype, en vert si elle monte ; sans CA le mois précédent, seulement « 0,00 € en novembre ». Les trois autres : « … en novembre ».
6. **Classements** : sur les 12 mois du graphique, 5 au plus chacun, du plus grand montant au plus petit (à égalité, par nom). Un client : la somme des totaux HT de ses devis acceptés. Un produit : la part de ses lignes dans le total HT de chaque devis (prix de la ligne × total HT / somme des prix des lignes), pour que l’urgence, la remise et le prix minimum comptent comme dans le CA. Seules les lignes issues d’un produit du catalogue comptent ; un produit archivé garde son nom actuel. Barre : montant / premier montant.
7. **Graphique** : barres en part du plus grand CA des 12 mois ; un bénéfice négatif fait une barre vide, le montant reste dans l’infobulle. Couleurs `chart-5` (CA), `chart-1` (bénéfice et produits, même valeur que `primary`) et `chart-2` (clients). Les barres sont dessinées en SVG (`<rect>` dont la hauteur ou la largeur est un attribut) : une classe Tailwind calculée ne serait pas générée, et `style` est interdit par le lint (`react/forbid-dom-props`). Infobulle ouverte vers la droite pour les deux premiers mois, vers la gauche pour les deux derniers, comme les fixtures.
8. **Sans données** : aucun devis, quel que soit son statut ; avec des brouillons seulement, le tableau de bord s’affiche à zéro.
9. **Lecture** : tous les devis avec leurs lignes, par `listQuotes` du repository ; pas de nouvelle requête (outil d’un seul utilisateur, quelques centaines de devis).
10. **Devis à suivre et atelier** : leurs panneaux sortent de l’écran ; la story 35 les remet avec leurs données. Le titre de la page garde « Décembre 2026, comparé à novembre ».
