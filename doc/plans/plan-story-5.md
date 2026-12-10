# Plan · Story 5 · Modifier ou archiver une imprimante

Issue #68. Branche `story-5`, depuis `dev` (stories 1, 2, 4, 6, 8, 10, 11 et 12 fusionnées).

## Périmètre

- **Écran** : `/printers`.
  - Sur chaque carte : les boutons « Modifier » et « Archiver », à côté du modèle.
  - Le dialogue « Modifier : <modèle> » : les sept champs du formulaire d’ajout, préremplis, sans les pièces d’usure habituelles.
  - Le panneau Archives : chaque imprimante archivée, « archivée le 3 sept. », et son bouton « Restaurer ».
- **Entité** : aucune nouvelle ; la table `printers` gagne la date d’archivage `archivedAt` (`null` pour une imprimante active).
- **Ce qui existe** :
  - l’ajout d’une imprimante et ses pièces d’usure (stories 4 et 6), la carte avec ses champs en lecture seule ;
  - `ListPageHeader` avec `onRestore` (story 12), les Archives vides sur l’écran des imprimantes.
- **Ce qui manque** : modifier une imprimante, l’archiver, la restaurer, lister les archivées ; la liste des imprimantes proposables pour un devis.
- **Hors périmètre** :
  - le choix de l’imprimante dans un nouveau devis (stories 13 à 15, encore sur fixtures) ;
  - la devise (`useCurrency()`, story 3) : les formats actuels restent.

## Tâches

### data

- `schema.ts` : `printers.archivedAt` (`timestamp with time zone`, `null` par défaut) ; migration générée (`vp run db:generate`).
- `printers.repository.ts` :
  - `listPrinters` ne rend que les imprimantes actives ;
  - `listArchivedPrinters` : la dernière archivée en tête ;
  - `updatePrinter(id, fields)` ; `archivePrinter(id, at)` ; `restorePrinter(id)`.
  - `NewPrinter` ne contient pas `archivedAt`.
- Le fake suit ; le contrat (real + fake) couvre les nouvelles opérations.

### business

- `printers.service.ts` :
  - `listPrinters` : les imprimantes actives (la vue ne montre pas `archivedAt`) ;
  - `updatePrinter({ id, ...champs })` : l’amortissement est recalculé à la lecture suivante ;
  - `archivePrinter({ id })` : la date vient de l’horloge Effect (`DateTime.now`), figée par `TestClock` en test ;
  - `restorePrinter({ id })` ;
  - `listArchivedPrinters` : id, modèle et jour d’archivage (« 3 sept. »), dans le fuseau Europe/Paris ;
  - `listQuotablePrinters` : id et modèle des imprimantes proposables pour un nouveau devis, sans les archivées.
- `printers.validator.ts` :
  - `printerSchema` ne laisse pas passer `archivedAt` ;
  - `printerIdValidator` (entier de 1 à 2 147 483 647) ;
  - `updatePrinterValidator` (id + champs du formulaire, même schéma que l’ajout).
- `printers.functions.ts` : `listArchivedPrintersFn` (GET) ; `updatePrinterFn`, `archivePrinterFn`, `restorePrinterFn` (POST, avec leur validator).

### ui

- `printer-form-dialog.tsx` (dans `printers/-components`) : le formulaire d’imprimante, sorti de `printers-screen.tsx`, servi à l’ajout (avec les pièces habituelles) et à la modification.
- `printer-card.tsx` : « Modifier » et « Archiver » dans l’en-tête de la carte.
- `printers-screen.tsx` : le dialogue de modification, l’archivage, les Archives branchées sur `onRestore`.
- `/printers` : le `loader` lit aussi les archivées ; la route passe les trois nouvelles mutations.
- Toasts : « Imprimante modifiée. » ; « <modèle> archivée : elle n’est plus proposée pour un nouveau devis. » (prototype) ; « <modèle> restaurée. ».

## Critères et tests

| Critère                                                                              | Tests                                                                                                                                                                                                                                                                                            | Couche                                 |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| C1 · Modifier le prix d’achat et enregistrer → l’amortissement horaire est recalculé | `updatePrinter` (contrat) ; `updatePrinter` puis `listPrinters` : 0,24 €/h, pièces gardées (service) ; `updatePrinterValidator` accepte / refuse (unitaire) ; « Modifier » ouvre le formulaire prérempli, enregistre, confirme, la carte affiche 0,24 €/h ; refus d’un modèle vide (jsdom) ; e2e | contrat, service, unitaire, jsdom, e2e |
| C2 · Archiver → elle quitte la liste et apparaît dans Archives                       | `archivePrinter` / `listPrinters` / `listArchivedPrinters` (contrat) ; date depuis l’horloge, jour dans le fuseau Europe/Paris, dernière archivée en tête (service) ; « Archiver » archive et confirme ; les Archives listent l’imprimante (jsdom) ; e2e                                         | contrat, service, jsdom, e2e           |
| C3 · Restaurer une archivée → elle revient dans la liste                             | `restorePrinter` (contrat, service) ; « Restaurer » dans Archives, confirme (jsdom) ; e2e                                                                                                                                                                                                        | contrat, service, jsdom, e2e           |
| INTENT · Une imprimante archivée n’est plus proposée pour un nouveau devis           | `listQuotablePrinters` ne rend pas l’archivée, la rend après restauration (service)                                                                                                                                                                                                              | service                                |

e2e : `e2e/printers-edit-archive.spec.ts`, en mode serial, sur une imprimante qu’il ajoute (modèle propre au fichier) : modifier le prix d’achat → 0,24 €/h ; archiver → hors de la liste, dans Archives ; restaurer → de retour dans la liste.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Modifier par un dialogue** : le prototype montre des champs saisissables sur la carte, sans bouton pour enregistrer, et le modèle n’y est pas modifiable. Comme pour les clients (story 12), les bobines et les produits, un bouton « Modifier » ouvre le formulaire d’ajout prérempli, titré « Modifier : <modèle> » ; les champs de la carte restent en lecture seule. Les pièces d’usure se modifient toujours sur la carte (story 6) : le dialogue ne les propose pas.
2. **Archivage = date** : une colonne `archivedAt` (`null` = active), comme les clients ; l’imprimante n’est jamais supprimée, ses pièces d’usure restent.
3. **Note des Archives** : « archivée le 3 sept. » (format du prototype, sans année), dans le fuseau Europe/Paris (défaut de `INTENT.md`). Le prototype écrit « vendue, archivée le 3 sept. » ; l’outil n’enregistre pas pourquoi une imprimante est archivée, « vendue » n’est donc pas affiché.
4. **Toasts** : archivage, texte du prototype ; restauration « <modèle> restaurée. » (accord au féminin) ; modification « Imprimante modifiée. ». Erreur : le message générique.
5. **Ordre des Archives** : la dernière archivée en tête, comme les clients.
6. **Proposée pour un nouveau devis** : le nouveau devis est encore sur fixtures (stories 13 à 15). `listQuotablePrinters` (service) rend l’id et le modèle des imprimantes actives ; il est testé au niveau service et sera branché par la story du devis.
7. **Format du jour d’archivage** : le formateur « 15 oct. » de `clients.service.ts` est repris dans `printers.service.ts` (quelques lignes). Le mettre en commun avec les autres archives (bobines, produits) est à faire quand elles arriveront, pour ne pas toucher `clients.service.ts` en parallèle.
8. **Schéma de modification** : le même que l’ajout (`printerSchema`), avec l’id ; `archivedAt` est retiré de `printerSchema`, pour qu’aucun formulaire n’archive.
9. **Seed** : pas d’imprimante archivée ajoutée : l’« Ender 3 V2 » du prototype n’a pas de valeurs (prix, durée de vie…), et elles ne s’inventent pas.
10. **e2e** : un fichier à part, sur sa propre imprimante : les autres fichiers d’imprimantes cherchent leur carte par modèle et ne comptent pas les archives.
