# Plan · Story 12 · Modifier ou archiver un client

Issue #75. Branche `story-12`, depuis `dev`.

## Périmètre

- **Écrans** :
  - `/clients/$id`, la fiche client : nom en titre, fil d’Ariane « Clients / … », bloc Contact (contact, email, adresse), bloc « Devis du client », boutons « Modifier » et « Archiver » (« Restaurer » pour un client archivé) ;
  - `/clients`, le panneau Archives : chaque client archivé, « archivé le 15 oct. », et son bouton « Restaurer ».
- **Entité** : aucune nouvelle ; la table `clients` gagne la date d’archivage `archivedAt` (`null` pour un client actif).
- **Ce qui existe** : la liste et le formulaire « Nouveau client » (story 11), la fiche et les Archives sur fixtures, `ListPageHeader` (son « Restaurer » ne fait rien).
- **Ce qui manque** : lire un client, le modifier, l’archiver, le restaurer, lister les archivés ; la fiche et les Archives sur la base ; le formulaire de modification.
- **Hors périmètre** : les devis du client (story 15 et suivantes) ; « un client qui a des devis ne se supprime pas » (story 20) ; le choix du client dans un nouveau devis (story 15).

## Tâches

### data

- `schema.ts` : `clients.archivedAt` (`timestamp with time zone`, `null` par défaut) ; migration générée.
- `clients.repository.ts` : `listClients` ne rend que les clients actifs ; `listArchivedClients` (le dernier archivé en tête) ; `getClient(id)` (actif ou archivé, `undefined` s’il n’existe pas) ; `updateClient(id, fields)` ; `archiveClient(id, at)` ; `restoreClient(id)`. Le fake suit, le contrat les couvre.
- `clients.seed.ts` : « Garage Moreau », archivé le 15 octobre (le client archivé du prototype).

### business

- `clients.service.ts` :
  - `getClient(id)` : la fiche prête à afficher (nom, contact « Prénom Nom », email, adresse, date d’archivage, champs du formulaire), `undefined` s’il n’existe pas ;
  - `updateClient(id, fields)` ;
  - `archiveClient(id)` : la date du jour vient de l’horloge Effect (`Clock`), figée par `TestClock` en test ;
  - `restoreClient(id)` ;
  - `listArchivedClients` : nom et jour d’archivage (« 15 oct. »), dans le fuseau Europe/Paris.
- `clients.validator.ts` : le schéma du formulaire ne laisse pas passer `archivedAt` ; `clientIdSchema` (entier de 1 à 2 147 483 647) et `parseClientId` pour le paramètre d’URL ; `updateClientValidator` (id + champs, même schéma que la création).
- `clients.functions.ts` : `getClientFn`, `listArchivedClientsFn` (GET) ; `updateClientFn`, `archiveClientFn`, `restoreClientFn` (POST).

### ui

- `client-form-dialog.tsx` (dans `clients/-components`) : le formulaire client, sorti de `clients-screen.tsx`, servi à la création et à la modification.
- `/clients/$id` : le `loader` lit le client (page introuvable pour un id invalide ou inconnu) ; la fiche, son formulaire « Modifier : <nom> », l’archivage (toast du prototype puis retour à la liste) et la restauration. Fixtures supprimées.
- `/clients` : les Archives depuis la base, « Restaurer » branché. Fixtures supprimées.
- `ListPageHeader` (partagé) : `ArchivedItem` gagne `id` et `onRestore` facultatifs ; sans `onRestore`, rien ne change pour les autres écrans.

## Critères et tests

| Critère                                                                         | Tests                                                                                                                                                                                                                                                                                                                                                           | Couche                                 |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Ouvrir la fiche → contact, email, adresse                                  | `getClient` lit un client et rend `undefined` pour un id inconnu (contrat) ; `getClient` met en forme nom et contact (service) ; `parseClientId` (unitaire) ; la fiche affiche contact, email, adresse (jsdom) ; ouvrir la fiche depuis la liste (e2e)                                                                                                          | contrat, service, unitaire, jsdom, e2e |
| C2 · Modifier l’email et enregistrer → la fiche affiche le nouvel email         | `updateClient` (contrat, service) ; le schéma de modification refuse un email invalide (unitaire) ; « Modifier » ouvre le formulaire prérempli, enregistre et confirme, refuse un email invalide (jsdom) ; modifier l’email, le voir sur la fiche (e2e)                                                                                                         | contrat, service, unitaire, jsdom, e2e |
| C3 · Archiver → disparaît des listes, apparaît dans Archives, ses devis restent | `archiveClient` / `listClients` / `listArchivedClients` / `getClient` (contrat) ; date d’archivage depuis l’horloge, jour dans le fuseau Europe/Paris, client toujours lisible (service) ; « Archiver » archive, confirme et revient à la liste ; les Archives listent le client (jsdom) ; archiver, ne plus le voir dans la liste, le voir dans Archives (e2e) | contrat, service, jsdom, e2e           |
| C4 · Restaurer un archivé → il revient dans la liste                            | `restoreClient` (contrat, service) ; « Restaurer » dans Archives et sur la fiche d’un archivé (jsdom) ; restaurer depuis Archives, le revoir dans la liste (e2e)                                                                                                                                                                                                | contrat, service, jsdom, e2e           |

e2e : deux tests ajoutés à la fin de `e2e/clients.spec.ts`, en série (table `clients`, déjà dans le `truncate` de `e2e/global-setup.ts`). Voir la décision 13.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Archivage = date** : une colonne `archivedAt` (`null` = actif) plutôt qu’un booléen : les Archives affichent « archivé le 15 oct. » (prototype). Le client n’est jamais supprimé : ses devis (à venir) gardent leur client.
2. **« Ses devis restent »** : les devis n’existent pas encore (story 15). Le critère est tenu par la ligne du client gardée et toujours lisible (`getClient` rend un client archivé) ; le bloc « Devis du client » affiche « Aucun devis pour ce client. » jusqu’aux stories des devis.
3. **Bouton « Modifier »** : absent du prototype sur la fiche ; ajouté à côté d’« Archiver », comme sur les cartes produit et bobine. Il ouvre le formulaire de création, prérempli, titré « Modifier : <nom> » (comme « Modifier : <bobine> » du prototype), confirmé par « Client modifié. ».
4. **Après l’archivage** : toast du prototype (« <nom> archivé : masqué des listes, ses devis restent. ») et retour à `/clients`, comme le prototype.
5. **Après la restauration** : toast du prototype (« <nom> restauré. ») ; la liste se recharge.
6. **Fiche d’un client archivé** : toujours accessible par son URL (les devis y renverront), avec « Restaurer » à la place d’« Archiver » et la ligne « Archivé le 15 oct. : masqué des listes, ses devis restent. ».
7. **Jour d’archivage** : « 15 oct. » (format du prototype, sans année), dans le fuseau Europe/Paris, celui par défaut de `INTENT.md` ; le réglage du fuseau n’existe pas encore. Calculé par le service.
8. **Ordre des Archives** : le dernier archivé en tête.
9. **Id d’URL** : un entier de 1 à 2 147 483 647 (la colonne `integer`) ; tout autre paramètre, ou un id inconnu, donne la page introuvable.
10. **Schéma de modification** : le même que la création (`createInsertSchema`, les cinq champs du formulaire sont tous renvoyés), avec l’id ; `archivedAt` est retiré du schéma du formulaire, pour qu’aucun formulaire n’archive.
11. **Seed** : « Garage Moreau » archivé le 15 octobre 2026, ajouté seulement à une table vide (comme les autres).
12. **`e2e/responsive.spec.ts`** ne garde plus `/clients/c1` (page introuvable : la base des e2e est vide à ce moment) : le contrôle du débordement de la fiche client est dans `e2e/clients.spec.ts`.
13. **Spec e2e** : la story 12 complète `e2e/clients.spec.ts` au lieu d’un fichier à elle. Les fichiers e2e tournent en parallèle (`fullyParallel`) ; un second fichier qui crée des clients casserait le test « aucun client » de la story 11, qui suppose la table vide.
