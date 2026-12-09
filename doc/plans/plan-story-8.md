# Plan · Story 8 · Ajouter une bobine

Issue #71. Branche `story-8`, depuis `dev`.

## Périmètre

- **Écran** : `/spools`.
  - La liste des bobines : une carte par bobine, avec sa pastille de teinte, son nom affiché (« PETG Prusament orange »), le restant sur le poids net, le prix au kg et le seuil d'alerte.
  - Le formulaire « Nouvelle bobine », dans le dialogue partagé `src/routes/-components/spool-form-dialog.tsx` : matériau, marque, poids de filament, prix d'achat, seuil d'alerte, puis la couleur (palette ou « Autre » avec un nom saisi).
- **Entité créée** : `spool` (table `spools`) : matériau, marque, nom de la couleur, teinte (code hex), poids net en grammes, prix d'achat en centimes, seuil d'alerte en grammes.
- **Ce qui existe** : l'écran, le dialogue et leurs fixtures (`spools.fixtures.ts`), le test d'écran `spools.test.tsx`. Le dialogue sert aussi au nouveau devis (« Créer la bobine »), qui reste sur ses fixtures.
- **Ce qui manque** : la couche données de la bobine, le service (prix au kg, défauts, signalement sous le seuil), la validation partagée formulaire / server function, l'enregistrement depuis le dialogue.
- **Hors périmètre** : modifier, archiver, restaurer (story 9), peser (story 10), le choix de la bobine dans un devis.

## Tâches

### data

- `src/data/schema.ts` : la table `spools` (id en identité, montants en centimes, poids en grammes entiers ; poids net 1 000 g et seuil 150 g par défaut).
- `src/data/spool.repository.ts` : `listSpools` (par ordre d'ajout) et `insertSpool(spool)` (renvoie la ligne créée).
- `spool.repository.fake.ts` (mêmes signatures) et le test de contrat `src/data/__tests__/spool.repository.test.ts`, contre le vrai et le fake.
- `spool.seed.ts` (les bobines du prototype), ajouté à `db:seed` ; la migration générée.

### business

- `src/services/spool.validator.ts` : `spoolSchema` depuis `createInsertSchema(spools)` avec les critères de `INTENT.md`, `spoolName`, `checkSpool` pour le formulaire, `spoolValidator` pour la server function.
- `src/services/spool.service.ts` :
  - `pricePerKgCents` : prix d'achat / poids net, au centime ; rien sans poids ;
  - `addSpool` : applique les défauts (1 000 g, 150 g) puis enregistre ;
  - `listSpools` : les bobines prêtes à afficher (nom, restant, part restante, prix au kg, signalement sous le seuil), triées par nom.
- `src/services/spool.functions.ts` : `listSpoolsFn` (GET) et `addSpoolFn` (POST, même schéma que le formulaire).

### ui

- `src/lib/format.ts` : `formatGrams` / `parseGrams` (« 1 000 g »).
- `/spools` : le `loader` appelle `listSpoolsFn` ; `spools.fixtures.ts` est supprimé. La palette et les champs du formulaire passent dans `spool-form-dialog.tsx` (le nouveau devis les importe de là) ; le formulaire de pesée passe dans l'écran, sans effet jusqu'à la story 10.
- `FormDialog` : un `onSubmit` facultatif ; sans lui, rien ne change pour les autres écrans. `FormField` : un message d'erreur facultatif.
- Le dialogue « Nouvelle bobine » : lit le formulaire, le valide avant l'envoi (erreur sous le champ), enregistre, puis `toast.success`, fermeture et `router.invalidate()`.
- La carte d'une bobine sous son seuil : restant en rouge (prototype) et le texte « à racheter » pour les lecteurs d'écran.

## Critères et tests

| Critère                                                                      | Tests                                                                                                                                                                                                                                    | Couche               |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| C1 · 29,99 € sans poids saisi → poids net 1 000 g, prix au kg 29,99 €        | `pricePerKgCents` = 2 999 (unitaire) ; `addSpool` sans poids enregistre 1 000 g (unitaire) ; le formulaire au poids vidé envoie la bobine sans poids et la carte affiche « 29,99 € le kg » et « sur 1 000 g » (jsdom) ; ajout réel (e2e) | unitaire, jsdom, e2e |
| C2 · Couleur de la palette → son nom sert de nom de couleur, teinte affichée | Choisir « Bleu » enregistre `colorName` « bleu » et la teinte `#1e66d0` (jsdom) ; la carte montre « … bleu » et la pastille de la teinte (jsdom, e2e)                                                                                    | jsdom, e2e           |
| C3 · Couleur libre et son nom → teinte et nom affichés                       | « Autre » + nom saisi enregistre la teinte et le nom (jsdom) ; sans nom c'est refusé (unitaire, jsdom) ; la carte les affiche (e2e)                                                                                                      | unitaire, jsdom, e2e |
| C4 · Nom > 80 caractères, prix ou seuil à 0 → refusé                         | `checkSpool` refuse 81 caractères au total, un prix à 0, un seuil à 0 (unitaire) ; l'écran affiche l'erreur et n'envoie rien (jsdom) ; le refus d'un prix à 0 dans le navigateur (e2e)                                                   | unitaire, jsdom, e2e |
| C5 · Une bobine sous son seuil → signalée à racheter                         | `listSpools` marque `belowThreshold` sous le seuil, pas au seuil (unitaire) ; la carte affiche « à racheter » (jsdom) ; une bobine de 100 g avec un seuil de 150 g est signalée (e2e)                                                    | unitaire, jsdom, e2e |

Plus : le test de contrat du repository (vrai et fake), `formatGrams` / `parseGrams`, et le nouveau devis qui ouvre toujours son dialogue prérempli.

Un fichier e2e pour la story : `e2e/spools-add.spec.ts`.

## Décisions

Points mineurs tranchés d'après `INTENT.md`, le prototype et l'existant (validation déléguée).

1. **80 caractères « en tout »** : c'est le nom affiché, matériau, marque et couleur réunis avec leurs espaces (« un nom (matériau, marque, couleur) de plus de 80 caractères »). L'erreur s'affiche sous le matériau. Chaque champ garde aussi `maxLength` 80.
2. **Nom de la couleur de la palette** : le nom de la pastille en minuscules (« Orange » → « orange »), comme « PETG Prusament orange » dans `INTENT.md` et les noms du prototype.
3. **Poids et seuil vides** : un champ vidé prend la valeur par défaut (1 000 g, 150 g), appliquée par le service. Le formulaire s'ouvre prérempli avec ces valeurs, comme sur le prototype.
4. **Poids de filament** : un entier de grammes supérieur à 0. `INTENT.md` ne donne pas de minimum, mais le prix au kg divise par ce poids (une règle métier ne renvoie jamais `Infinity`).
5. **Restant** : sans pesée (story 10) ni impression, le restant d'une bobine est son poids net. Aucune colonne de restant n'est ajoutée : la story 10 décidera de son calcul. « Sous le seuil » = restant strictement inférieur au seuil ; dans cette story, cela arrive quand le seuil dépasse le poids net (ex. 100 g pour un seuil de 150 g).
6. **Signalement « à racheter »** : le restant en rouge et gras, comme le prototype, plus le texte « à racheter » pour les lecteurs d'écran (la couleur seule ne suffit pas).
7. **Ordre de la liste** : par nom affiché (ordre alphabétique français), puis par ordre d'ajout.
8. **Teinte** : stockée telle que choisie (code hex `#rrggbb`, vérifié par le schéma). La palette reste celle du prototype (12 teintes).
9. **Hors périmètre** : « Modifier » ouvre toujours le formulaire prérempli, mais « Enregistrer » le ferme sans rien changer (story 9) ; « Archiver » reste sans effet ; « Archives » n'a plus de liste (vide jusqu'à la story 9) ; « Peser » ouvre toujours son dialogue sans effet (story 10). Le test d'écran « opens the archives » est retiré pour cette raison.
10. **Nouveau devis** : son dialogue « Créer la bobine » reste sur fixtures, sans enregistrer ; il importe désormais la palette et les champs depuis `spool-form-dialog.tsx`.
11. **Vérification du formulaire** : `checkSpool` reprend la forme de `checkFixedCosts` (story 1) sans toucher `settings.validator.ts`, pour ne pas croiser les autres stories en cours ; un helper commun pourra être extrait à l'intégration.
12. **Sélecteur de couleur du navigateur** (« à vérifier à l'implémentation ») : gardé tel quel (`input type="color"`, déjà dans les maquettes) ; le test sur téléphone reste à faire à la main à l'intégration.
13. **Ordre des erreurs** : la limite des 80 caractères en tout se vérifie sur l'ensemble de la bobine, donc une fois les champs valides ; un formulaire qui cumule les deux erreurs montre d'abord celles des champs. Le test d'écran du critère C4 est séparé en deux (nom ; prix et seuil).
