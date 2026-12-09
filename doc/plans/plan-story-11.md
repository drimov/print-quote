# Plan · Story 11 · Ajouter un client

Issue #74. Branche `story-11`, depuis `dev`.

## Périmètre

- **Écran** : `/clients`, la liste des clients et le formulaire « Nouveau client » (dialog ouvert par « Ajouter un client »). Ses cinq champs :
  - société (facultative, 100 caractères au plus) ;
  - nom du contact et prénom du contact (facultatifs, 2 à 20 caractères chacun) ;
  - email (obligatoire, format email) ;
  - adresse (facultative).

  Sous les champs, la note « Société ou nom du contact : au moins l’un des deux. ». Chaque ligne de la liste montre le nom du client, son email et son chiffre d’affaires, avec un lien vers sa fiche.

- **Entité créée** : `client` (table `clients`).
- **Ce qui existe** : l’écran et ses fixtures (`clients.fixtures.ts`), le test d’écran `clients.test.tsx`, le dialog partagé `FormDialog` (son « Enregistrer » ferme le dialog sans rien envoyer).
- **Ce qui manque** : la table, le repository et son fake, le service, la validation, la server function, le formulaire réel et sa confirmation.
- **Hors périmètre** : la fiche `/clients/$id` et les Archives (story 12) restent sur leurs fixtures ; le client créé depuis un nouveau devis (story 15) ; le calcul du chiffre d’affaires (stories des devis).

## Tâches

### data

- `src/data/schema.ts` : la table `clients` : `id` (identity), `company`, `contactLastName`, `contactFirstName`, `email` (obligatoire), `address`. Les champs facultatifs sont `null` quand ils sont vides.
- `src/data/clients.repository.ts` : `listClients` (dans l’ordre de création) et `addClient(input)` (renvoie l’id créé).
- `clients.repository.fake.ts`, mêmes signatures, et le test de contrat `src/data/__tests__/clients.repository.test.ts` (réel et fake).
- La migration générée ; `clients.seed.ts` (les clients du prototype), ajouté à `db:seed` seulement si la table est vide.

### business

- `src/services/clients.service.ts` :
  - `clientName(client)` : fonction pure, la société, sinon « Prénom Nom » du contact ;
  - `listClients` : les lignes prêtes à afficher (id, nom, email, chiffre d’affaires) ;
  - `addClient(input)`.
- `src/services/clients.validator.ts` : schéma `createInsertSchema(clients)` avec les critères de `INTENT.md`, plus le contrôle « société ou nom du contact » sur l’ensemble ; `checkClient` pour le formulaire.
- `src/services/clients.functions.ts` : `listClientsFn` (GET) et `addClientFn` (POST, même schéma que le formulaire).

### ui

- `/clients` : le `loader` charge les clients depuis la server function ; les Archives gardent leurs fixtures jusqu’à la story 12.
- Le formulaire « Nouveau client » devient réel : saisie contrôlée, validation avant l’envoi, erreur sous le champ concerné, puis `toast.success("Client ajouté.")`, fermeture du dialog et `router.invalidate()`.
- `FormDialog` et `FormField` (partagés) gagnent des props facultatives (`onSave`, `saving` ; `value`/`onChange`, `error`, `type`) : les autres écrans, encore sur fixtures, ne changent pas.

## Critères et tests

| Critère                                                                         | Tests                                                                                                                                                                                                                                           | Couche                        |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · Société ou nom de contact + email valide, enregistré → le client est listé | Le schéma accepte la société seule et le nom seul (unitaire) ; `addClient` puis `listClients` (contrat, service) ; saisir, enregistrer, voir la confirmation et le client enregistré (jsdom) ; saisir, enregistrer, le voir dans la liste (e2e) | unitaire, contrat, jsdom, e2e |
| C2 · Ni société ni nom de contact → refusé                                      | Le schéma refuse (unitaire) ; l’écran affiche l’erreur et n’enregistre rien (jsdom)                                                                                                                                                             | unitaire, jsdom               |
| C3 · Email au mauvais format → refusé                                           | Le schéma refuse `contact@` et l’email vide (unitaire) ; l’écran affiche l’erreur et n’enregistre rien (jsdom)                                                                                                                                  | unitaire, jsdom               |
| C4 · Nom ou prénom < 2 ou > 20 caractères, société > 100 caractères → refusé    | Le schéma refuse 1 et 21 caractères pour le nom et le prénom, 101 pour la société, et accepte 2, 20 et 100 (unitaire) ; l’écran affiche l’erreur d’un nom trop court (jsdom)                                                                    | unitaire, jsdom               |
| C5 · Aucun client → l’état vide invite à en ajouter un                          | Sans client, l’écran affiche l’état vide et le bouton « Ajouter un client » (jsdom) ; la page vide (e2e)                                                                                                                                        | jsdom, e2e                    |

Un fichier e2e pour la story : `e2e/clients.spec.ts` (C5 puis C1, en série : la table `clients` est partagée ; ajoutée au `truncate` de `e2e/global-setup.ts`).

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Chiffre d’affaires** : la colonne reste, comme dans le prototype, et affiche 0,00 € : un client nouvellement ajouté n’a encore aucun devis. Le service renvoie `revenueCents: 0` ; le calcul viendra avec les devis.
2. **Nom affiché** : la société, sinon « Prénom Nom » du contact (prototype : « Thomas Rey », « Laura Petit »).
3. **« Nom du contact »** dans la règle « au moins la société ou le nom du contact » = le champ « Nom du contact » (nom de famille). Un prénom seul ne suffit pas.
4. **Champs vides** : les textes sont saisis sans les espaces de début et de fin ; un champ facultatif vide est enregistré comme absent (`null`), il n’est donc pas soumis au minimum de 2 caractères.
5. **Longueur maximale de l’email** : 254 caractères, la limite standard d’une adresse email (RFC 5321) ; `INTENT.md` n’en donne pas, la règle `security` en exige une.
6. **Longueur maximale de l’adresse** : 200 caractères. `INTENT.md` n’en donne pas, la règle `security` en exige une : valeur choisie par l’agent, **à confirmer** (et à reporter dans `INTENT.md`).
7. **Format email** : l’expression régulière de la norme HTML (WHATWG, `input type="email"`), plutôt qu’une règle maison. Le champ est en `type="email"` (clavier adapté sur téléphone).
8. **Ordre de la liste** : l’ordre de création, comme le prototype (non alphabétique).
9. **Colonnes en `text`** : les longueurs sont vérifiées par le schéma partagé (formulaire et serveur). Une colonne `varchar(n)` ajoute un contrôle de longueur au message générique en anglais, qui passerait avant le message en français.
10. **Erreur « ni société ni nom »** : affichée sous le champ Société.
11. **État vide** : le texte du prototype est gardé (« Aucun client. Un client se crée aussi depuis un nouveau devis. »), à côté du bouton « Ajouter un client » toujours visible.
12. **Fiche client** : un client créé a un lien vers `/clients/<id>`, mais la fiche reste sur ses fixtures jusqu’à la story 12 (page introuvable pour un vrai client d’ici là).
13. **Archives** : la liste des archives garde ses fixtures (`archivedClientsFixture`) jusqu’à la story 12 ; le reste du fichier de fixtures est supprimé.
