# Plan · Story 20 · Retrouver ses devis

Issue #83. Branche `story-20`, depuis `dev`.

## Périmètre

- **Écrans** : `/quotes`, la liste des devis et ses onglets (Tous, Brouillons, Envoyés, Acceptés, Refusés, Annulés) ; `/clients/$id`, la section « Devis du client ».
- **Entités** : aucune nouvelle ; `quote` et `quoteLine` (story 15), `client` et ses archives (stories 11 et 12).
- **Ce qui existe** : la création d’un devis et son numéro `D-AAAAMMJJ-NN`, le devis prêt à afficher et ses chiffres (`lineView`, `quoteFigures`) (story 15) ; la fiche client, son archivage et sa restauration (story 12) ; l’écran de la liste sur fixtures (code-screens) ; la section « Devis du client » vide.
- **Ce qui manque** : la lecture de tous les devis et des devis d’un client, la liste prête à afficher (rangée par onglet), les server functions, la liste branchée et son état vide, les devis sur la fiche client.
- **Hors périmètre** : les passages en envoyé, accepté, refusé, annulé (stories 25 à 28) : la liste range déjà chaque statut dans son onglet, sans créer de transition ; l’expiration d’un devis envoyé (story 28) ; supprimer un brouillon (story 29) ; urgence, remise et prix minimum dans le total (story 18) : la liste prend le total HT que calcule `quoteFigures`, quel qu’il soit.

## Tâches

### data

- `quotes.repository.ts` : `listQuotes` (tous les devis avec leurs lignes, le plus récent d’abord : jour d’émission puis rang, décroissants) ; `listClientQuotes(clientId)` (ceux d’un client, même ordre). Fake et contrat.

### business

- `quotes.service.ts` :
  - `QuoteRow` (numéro, jour d’émission, nom du client, objet, total HT, bénéfice net, statut) et `ClientQuoteRow` (numéro, objet, total HT, statut), montants en centimes ;
  - `quotesByTab(rows)` : les lignes de chaque onglet, « Tous » compris, dans l’ordre reçu ;
  - `listQuotes` : la liste rangée par onglet ; le nom du client vient des clients actifs et archivés (un client archivé garde ses devis) ;
  - `listClientQuotes(clientId)` : les devis d’un client.
- `quotes.functions.ts` : `listQuotesFn`, `listClientQuotesFn` (GET, `clientIdValidator`).

### ui

- `/quotes` : le `loader` lit `listQuotesFn` ; `quotes-list.fixtures.ts` supprimé ; l’écran formate dates et montants (devise des réglages). Sans aucun devis : l’état vide « Aucun devis pour l’instant », qui invite à importer un G-code, avec « Nouveau devis ».
- `/clients/$id` : le `loader` lit aussi `listClientQuotesFn` ; « Devis du client » liste numéro, objet, total HT (caché sur téléphone) et badge, chaque ligne ouvre le devis ; « Aucun devis pour ce client. » sinon.

## Critères et tests

| Critère                                                                           | Tests                                                                                                                                                                                                                                                                                                       | Couche                                 |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Des brouillons → l’onglet des brouillons n’affiche que les brouillons        | `quotesByTab` range chaque statut dans son onglet (unitaire) ; `listQuotes` : lignes prêtes à afficher, plus récent d’abord (service) ; `listQuotes` du repository (contrat) ; l’onglet choisi n’affiche que ses devis, badge (jsdom) ; le brouillon créé apparaît dans « Brouillons » avec son badge (e2e) | unitaire, service, contrat, jsdom, e2e |
| C2 · Un client → sa fiche affiche ses devis                                       | `listClientQuotes` (service, contrat) ; la fiche liste les devis avec lien, objet, total, badge (jsdom) ; la fiche du client du devis créé l’affiche (e2e)                                                                                                                                                  | service, contrat, jsdom, e2e           |
| C3 · Un client qui a des devis → seul l’archivage est possible, ses devis restent | après archivage, ses devis restent dans `listQuotes` et `listClientQuotes`, avec son nom (service) ; sa fiche n’offre qu’« Archiver », aucun « Supprimer » (jsdom) ; archivé, le devis reste sur sa fiche et dans `/quotes` (e2e)                                                                           | service, jsdom, e2e                    |
| C4 · Aucun devis → l’état vide invite à en créer un                               | `listQuotes` sans devis rend des onglets vides (service) ; l’état vide invite à créer un devis, lien « Nouveau devis » (jsdom)                                                                                                                                                                              | service, jsdom                         |

e2e : `e2e/quotes-list.spec.ts`, en série.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Critère C1** : celui de `stories.md` (brouillons) ; l’issue #83 parle encore de plusieurs statuts, ce que reprend la story 28. Les onglets des autres statuts existent déjà (prototype) et `quotesByTab` y range chaque statut de `INTENT.md`, testé en unitaire ; ils restent vides tant qu’aucune transition n’existe.
2. **Ordre** : le plus récent d’abord (jour d’émission, puis rang du jour, décroissants), comme le prototype ; même ordre sur la fiche client.
3. **Total HT et bénéfice net** : ceux du devis ouvert, calculés par `quoteFigures` sur ses lignes ; la liste suit d’elle-même les ajustements de la story 18.
4. **Client archivé** : ses devis restent dans la liste, sous son nom ; sa fiche (accessible depuis les archives) les montre aussi.
5. **Suppression d’un client** : aucune action « Supprimer » n’existe (prototype : « Archiver » seul) ; le critère C3 est prouvé par l’absence de « Supprimer », par les devis gardés après l’archivage, et la base refuse déjà de supprimer un client référencé par un devis (clé étrangère sans `cascade`).
6. **État vide** : sans aucun devis, la liste montre à la place des onglets le panneau du prototype (« Aucun devis pour l’instant », phrase sur l’import du G-code, bouton « Nouveau devis ») ; un onglet vide garde « Aucun devis ici. ». Il n’est testé qu’en jsdom : en e2e, d’autres specs créent des devis en parallèle.
7. **Fiche client** : ligne du prototype (numéro, objet, total HT caché sur téléphone, badge), lien vers le devis.
8. **Tests du service** : dans `quotes-list.service.test.ts`, à part de `quotes.service.test.ts` que les stories 16 et 18 modifient en même temps ; les devis y sont ajoutés par le repository fake.
9. **Spec e2e** : la création d’un devis par les écrans (imprimante, bobine, client, « Calculer le devis ») devient `createQuote` dans `e2e/helpers.ts`, avec des noms propres à l’exécution ; `e2e/quotes-one-off-part.spec.ts` n’est pas touché (il vérifie chaque étape de la création).
