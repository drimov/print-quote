# Plan · Story 1 · Régler les frais fixes de l'atelier

Issue #64. Branche `story-1`, depuis `dev`.

## Périmètre

- **Écran** : `/settings`, groupe « Frais fixes de l'atelier, par mois ». Ses huit champs :
  - loyer (part de l'atelier) ;
  - taxe foncière (part) ;
  - charges ;
  - assurances ;
  - logiciels ;
  - internet et téléphone ;
  - équipement amorti ;
  - heures d'impression par mois.

  Sous les champs, la note « Soit X € ajoutés par heure d'impression (total ÷ heures) ». Le groupe a son bouton « Enregistrer ».

- **Entité créée** : `settings`, une seule ligne. Cette story n'y met que les colonnes des frais fixes. Les stories 2 et 3 ajouteront les leurs.
- **Ce qui existe** : l'écran et ses fixtures (`settings.fixtures.ts`), et le test d'écran `settings.test.tsx`.
- **Ce qui manque** : toute la couche données, puisque c'est la première story avec une base. Il manque aussi Effect, le service, la server function, la validation et la confirmation.
- **Hors périmètre** : les autres groupes des Réglages. Ils gardent leurs fixtures jusqu'aux stories 2 et 3.

## Tâches

### Socle (première story avec des données)

- PostgreSQL :
  - un `compose.yml` avec un service `postgres` (image officielle `postgres:17`, volume nommé) ;
  - `DATABASE_URL` dans `.env.local`, et la variable vide dans `.env.example` ;
  - une base de test séparée, créée par le même compose.
- Dépendances :
  - `effect` 4.2.1 ;
  - `drizzle-orm` et `drizzle-kit` 1.0.0-rc.6 : c'est la version qui fournit `drizzle-orm/effect-schema`, exigé par la règle `validation`, comme dans le projet pipeline ;
  - `pg` et `@types/pg`.
- `drizzle.config.ts`, et les scripts `db:generate`, `db:migrate`, `db:seed`.
- `src/data/database.ts` : le service Effect `Database` (Drizzle `node-postgres`), fourni une seule fois dans `src/services/runtime.ts`.
- CI : un service `postgres` dans les jobs `check` et `e2e`, puis `vp run db:migrate` avant les tests.

### data

- `src/data/schema.ts` : la table `settings`.
  - Montants en centimes entiers (`integer`) : loyer, taxe foncière, charges, assurances, logiciels, internet et téléphone, équipement.
  - `printMinutesPerMonth` en minutes entières : les heures d'impression se saisissent en heures et minutes.
- `src/data/settings.repository.ts` : `getFixedCosts()` et `saveFixedCosts(input)`. Écrire le groupe ne touche que ses colonnes.
- `settings.repository.fake.ts`, avec les mêmes signatures, et un test de contrat qui tourne contre le vrai repository et contre le fake.
- Une migration générée, et `settings.seed.ts`, qui reprend les valeurs des fixtures, pour le développement.

### business

- `src/services/settings.service.ts` :
  - `fixedCostPerHour(fixedCosts)` : une fonction pure qui renvoie le total divisé par les heures, au centime ;
  - `getFixedCosts` et `saveFixedCosts`.
- `src/services/settings.validator.ts` : un schéma construit avec `createUpdateSchema(settings)`, plus les critères de `INTENT.md`. Chaque frais vaut 0 ou plus, au centime. Le temps d'impression par mois vaut au moins 1 h (60 min).
- `src/services/settings.functions.ts` : `getFixedCostsFn` (GET) et `saveFixedCostsFn` (POST). Elles partagent le schéma avec le formulaire.

### ui

- `/settings` :
  - le `loader` charge les frais fixes depuis la server function ; les autres groupes restent sur leurs fixtures ;
  - le groupe Frais fixes devient un vrai formulaire, validé avant l'envoi ;
  - « Enregistrer » n'envoie que ce groupe, puis `toast.success` et `router.invalidate()` ;
  - une erreur s'affiche sous le champ concerné ;
  - la note « Soit X € ajoutés par heure d'impression » vient du service.
- Rien n'est enregistré en quittant un champ ni la page.

## Critères et tests

| Critère                                                                | Tests                                                                                                                                                                  | Couche               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| C1 · 280,50 € et 200 h, enregistrés → 1,40 € par heure                 | `fixedCostPerHour` = 1,40 € (unitaire) ; l'écran affiche « Soit 1,40 € ajoutés… » à partir des données chargées (jsdom) ; saisir, enregistrer, puis voir 1,40 € (e2e)  | unitaire, jsdom, e2e |
| C2 · Un champ modifié sans « Enregistrer » ne change rien              | Modifier un champ, quitter `/settings`, revenir : l'ancienne valeur est là (e2e)                                                                                       | e2e                  |
| C3 · « Enregistrer » n'enregistre que ce groupe, avec une confirmation | Le clic envoie seulement les champs du groupe et affiche la confirmation (jsdom, service sur le fake) ; `saveFixedCosts` ne modifie que ses colonnes (test de contrat) | jsdom, contrat       |
| C4 · Un frais fixe négatif est refusé                                  | Le schéma refuse −1 (unitaire) ; l'écran affiche l'erreur et n'envoie rien (jsdom)                                                                                     | unitaire, jsdom      |
| C5 · Moins de 1 heure par mois est refusé                              | Le schéma refuse 0 (unitaire) ; l'écran affiche l'erreur (jsdom)                                                                                                       | unitaire, jsdom      |

Un fichier e2e pour la story : `e2e/settings-fixed-costs.spec.ts` (C1 et C2).

## Réponses

1. Heures d'impression par mois : pas forcément entières. Elles se saisissent en heures et minutes, et sont stockées en minutes.
2. Avant le premier enregistrement : les champs sont vides, aucun coût par heure ne s'affiche, et un rappel invite à les remplir. Les valeurs d'exemple ne servent qu'au seed de développement.
3. Pas de maximum, ni pour les frais ni pour les heures.

## Décisions déjà prises

- Montants stockés en centimes entiers, pour éviter les erreurs d'arrondi des nombres à virgule.
- Base PostgreSQL via `compose.yml` (ta consigne).
- Drizzle 1.0.0-rc.6 : vérifié dans le paquet npm, `effect-schema/` existe en rc.6 (pair `effect >=4.0.0`) et pas en 0.45.4 ; la doc officielle installe `drizzle-orm@rc`.
- Pilote `node-postgres` (`pg`), comme la doc « Get Started PostgreSQL ». L'intégration native `drizzle-orm/effect-postgres` (`@effect/sql-pg`) existe, mais elle n'est pas retenue pour l'instant, comme décidé pour pipeline.
