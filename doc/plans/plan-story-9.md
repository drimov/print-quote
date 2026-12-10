# Plan · Story 9 · Modifier, archiver ou restaurer une bobine

Issue #72. Branche `story-9`, depuis `dev` (stories 1, 2, 4, 6, 8, 10, 11, 12 fusionnées).

## Périmètre

- **Écran** : `/spools`.
  - La carte d'une bobine : « Modifier » ouvre le formulaire prérempli (« Modifier : <bobine> ») et enregistre ; « Archiver » archive la bobine.
  - Le panneau Archives : chaque bobine archivée, « archivée le 2 déc. » (« vide, archivée le 2 déc. » pour une bobine vide), et son bouton « Restaurer ».
- **Entité** : aucune nouvelle ; la table `spools` gagne la date d'archivage `archivedAt` (`null` pour une bobine au stock).
- **Ce qui existe** : la liste, l'ajout (story 8) et la pesée (story 10) ; « Modifier » ouvre le formulaire prérempli sans enregistrer ; « Archiver » est sans effet ; les Archives sont vides. Le prix au kg et le restant sont déjà calculés par `listSpools`. `ListPageHeader` accepte `onRestore` (story 12).
- **Ce qui manque** : modifier, archiver, restaurer une bobine, lister les archivées ; le stock sans les archivées ; l'écran branché.
- **Hors périmètre** : la bobine d'un devis (le nouveau devis reste sur ses fixtures) ; l'historique des pesées ; la devise (story 3).

## Tâches

### data

- `schema.ts` : `spools.archivedAt` (`timestamp with time zone`, `null` par défaut) ; migration générée.
- `spool.repository.ts` : `listSpools` ne rend que les bobines au stock ; `listArchivedSpools` (la dernière archivée en tête) ; `updateSpool(id, fields)` ; `archiveSpool(id, at)` ; `restoreSpool(id)`. Le fake suit, le contrat les couvre.
- `spool.seed.ts` : « PLA Sunlu rouge », archivée le 2 décembre (la bobine archivée du prototype).

### business

- `spool.validator.ts` : le schéma du formulaire ne laisse pas passer `archivedAt` ; `spoolIdValidator` (entier de 1 à 2 147 483 647) ; `updateSpoolValidator` (id + bobine, même schéma que l'ajout).
- `spool.service.ts` :
  - `updateSpool(id, input)` : mêmes défauts que l'ajout (1 000 g, 150 g) ; le prix au kg se recalcule à la lecture ;
  - `archiveSpool(id)` : la date du jour vient de l'horloge Effect (`Clock`), figée par `TestClock` en test ;
  - `restoreSpool(id)` ;
  - `listArchivedSpools` : nom, jour d'archivage (« 2 déc. », fuseau Europe/Paris) et `empty` (restant à 0 ou moins).
- `spool.functions.ts` : `listArchivedSpoolsFn` (GET) ; `updateSpoolFn`, `archiveSpoolFn`, `restoreSpoolFn` (POST).

### ui

- `spool-form-dialog.tsx` (partagé) : un message de succès `done` facultatif (« Bobine ajoutée. » par défaut).
- `spools-screen.tsx` : « Modifier » enregistre (« Bobine modifiée. ») ; « Archiver » archive (toast du prototype) ; les Archives depuis la base, « Restaurer » branché ; chaque mutation finit par `router.invalidate()`, une erreur par `toast.error` générique.
- `/spools` : le `loader` lit aussi les archivées ; la route passe les nouvelles server functions.

### e2e

- `e2e/spools-edit-archive.spec.ts` (serial) ; `spools` est déjà dans le `truncate` de `e2e/global-setup.ts`.

## Critères et tests

| Critère                                                           | Tests                                                                                                                                                                                                                                        | Couche                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1 · Modifier le prix et enregistrer → prix au kg recalculé       | `updateSpool` (contrat) ; `updateSpool` recalcule le prix au kg, applique les défauts (service) ; le schéma de modification, `spoolIdValidator` (unitaire) ; « Modifier » enregistre et la carte affiche le nouveau prix au kg (jsdom) ; e2e | contrat, service, unitaire, jsdom, e2e |
| C2 · Bobine vide → reste au stock tant qu'elle n'est pas archivée | `listSpools` garde une bobine pesée à 0 g restant (service) ; la carte affiche « 0 g restants » et les Archives restent vides (jsdom)                                                                                                        | service, jsdom                         |
| C3 · Archiver → disparaît du stock, apparaît dans Archives        | `archiveSpool` / `listSpools` / `listArchivedSpools` (contrat) ; date depuis l'horloge, jour Europe/Paris, bobine vide signalée (service) ; « Archiver » confirme, la carte part, les Archives la listent (jsdom) ; e2e                      | contrat, service, jsdom, e2e           |
| C4 · Restaurer une archivée → revient dans le stock               | `restoreSpool` (contrat, service) ; « Restaurer » dans Archives confirme et la carte revient (jsdom) ; e2e                                                                                                                                   | contrat, service, jsdom, e2e           |

## Décisions

Points mineurs tranchés par l'agent (validation déléguée), d'après `INTENT.md`, le prototype et l'existant :

1. **Archivage = date** : une colonne `archivedAt` (`null` = au stock), comme les clients (story 12) ; les Archives affichent la date (prototype « archivée le 2 déc. »). La bobine et ses pesées ne sont jamais supprimées.
2. **Toute bobine s'archive**, vide ou non : `INTENT.md` dit « l'imprimeur l'archive à la main », et le critère C3 porte sur « une bobine ».
3. **« vide, » dans les Archives** : repris du prototype (« vide, archivée le 2 déc. ») quand le restant de la bobine est à 0 g ou moins ; sinon « archivée le 2 déc. ». Le service rend `empty`, l'écran compose le texte.
4. **Messages** : modification « Bobine modifiée. » (prototype) ; archivage « <bobine> archivée : elle reste dans Archives, et peut revenir. » (prototype) ; restauration « <bobine> restaurée. » (le prototype écrit « restauré. » pour tous les écrans ; accordé au féminin pour la bobine).
5. **Pas de confirmation** avant d'archiver : le prototype archive au clic, et la restauration rattrape une erreur.
6. **Modification** : même schéma et mêmes défauts que l'ajout (un poids ou un seuil vidé reprend 1 000 g / 150 g). Les pesées restent : le restant d'une bobine pesée ne change pas ; sans pesée, il suit le nouveau poids net.
7. **Ordre des Archives** : la dernière archivée en tête ; jour dans le fuseau Europe/Paris (défaut de `INTENT.md`), sans année, comme les clients.
8. **Id de bobine** : entier de 1 à 2 147 483 647 (colonne `integer`), défini dans `spool.validator.ts` pour ne pas toucher `clients.validator.ts` ; un helper commun pourra être extrait à l'intégration. Un id inconnu ne change rien (comme les clients).
9. **`SpoolView`** ne porte pas `archivedAt` : le stock ne montre que des bobines au stock.
10. **Seed** : « PLA Sunlu rouge » (prix du « PLA Sunlu blanc »), archivée le 2 décembre 2026, ajoutée seulement à une table vide (comme les autres).
11. **Spec e2e** : un fichier à elle, `e2e/spools-edit-archive.spec.ts`, sur une bobine de nom unique : les autres specs bobine ne comptent ni les cartes ni les Archives, elles tournent sans se gêner.
12. **Tests modifiés** : le contrat « returns the added spool with its id » et deux tests `addSpool` du service attendent `archivedAt: null` sur la ligne ; le test d'écran « opens the edit form filled with the spool, without saving it yet » devient « saves the edited spool… » (la story 9 fait enregistrer « Modifier ») ; l'aide `spool()` du test d'écran ajoute `archivedAt: null`.
13. **Test écarté** : « le schéma du formulaire ignore `archivedAt` » passait avant le code (une clé inconnue est déjà ignorée) ; il n'est pas gardé. L'omission est tenue par le type (`NewSpool` sans `archivedAt`) et le test « checks the edited spool with the spool form schema ».
