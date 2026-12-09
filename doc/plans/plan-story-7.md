# Plan · Story 7 · Noter le remplacement d'une pièce d'usure

Issue #70. Branche `story-7`, depuis `dev` (stories 4, 5, 6 et 9 fusionnées).

## Périmètre

- **Écran** : `/printers`.
  - Sur chaque ligne du tableau des pièces d'usure, entre « Modifier » et « Supprimer », le bouton « Noter le remplacement de Buse » (titre « Noter un remplacement »), comme le prototype.
  - Le dialogue « Remplacement : Buse » : date, prix payé, et la note du prototype (« Le compteur de la pièce repart de 0 h. Sa durée de vie réelle est recalculée avec les heures imprimées depuis le remplacement précédent. »).
  - La confirmation « Remplacement noté : compteur remis à 0 h. » (texte du prototype).
- **Entité créée** : `wearPartReplacement`.
- **Ce qui existe** : la table `wear_parts`, ses opérations, son service (usure horaire, état de chaque pièce), son dialogue et la carte de l'imprimante (story 6).
- **Ce qui manque** : la table `wear_part_replacements`, l'opération de remplacement (enregistrement + compteur à 0, dans une transaction) et la liste des remplacements, la durée de vie réelle dans le service, le schéma du formulaire, la server function, le bouton et le dialogue.
- **Hors périmètre** :
  - les heures imprimées qui font avancer le compteur (story 31) ;
  - l'historique des remplacements à l'écran (aucun écran du prototype ne l'affiche) ;
  - l'alerte au tableau de bord.

## Tâches

### data

- `src/data/schema.ts` : la table `wear_part_replacements`.
  - `id` : identité générée.
  - `wearPartId` : référence `wear_parts.id`, `on delete cascade` (une pièce supprimée emporte ses remplacements).
  - `replacedOn` : date (`date`, mode chaîne `AAAA-MM-JJ`).
  - `priceCents` : prix payé, en centimes.
  - `usedMinutes` : le compteur de la pièce remplacée au moment du remplacement (décision 1).
- `src/data/printers.repository.ts` (même repository que les pièces, décision 1 de la story 6) :
  - `replaceWearPart(wearPartId, { replacedOn, priceCents })` : dans une transaction, enregistre le remplacement avec le compteur actuel de la pièce, puis remet son compteur à 0 ;
  - `listWearPartReplacements` : tous les remplacements, dans l'ordre où ils ont été notés.
- Le fake, avec les mêmes signatures (`resetPrintersFake` prend aussi des remplacements initiaux).
- Le test de contrat couvre les deux opérations (le `truncate … cascade` de `printers` vide aussi la nouvelle table).
- La migration générée (`vp run db:generate`).

### business

- `src/services/printers.service.ts` :
  - `realLifetimeMinutes(replacements)` : fonction pure, la moyenne des heures imprimées entre deux remplacements, `null` tant qu'il n'y en a pas (décisions 2 et 3) ;
  - `listPrinters` : chaque pièce porte `shownLifetimeMinutes`, la durée de vie réelle si elle existe, sinon celle saisie ; heures restantes, état, alerte et usure horaire en partent ;
  - `replaceWearPart(input)`.
- `src/services/printers.validator.ts` :
  - `wearPartReplacementSchema` (`createInsertSchema(wearPartReplacements)`, sans `id` ni `usedMinutes`) : date réelle du calendrier, prix 0 ou plus (comme le prix d'une pièce) ;
  - `wearPartReplacementFieldsSchema` (sans `wearPartId`) et `checkWearPartReplacement` pour le formulaire.
- `src/services/printers.functions.ts` : `replaceWearPartFn` (POST, avec son validator).

### ui

- `/printers` : la route passe `replaceWearPart` à l'écran.
- La carte : le bouton de remplacement sur chaque ligne ; l'usage et l'alerte affichent `shownLifetimeMinutes`.
- `replacement-dialog.tsx` : `FormDialog` avec `onSave`, champs contrôlés ; date en `<input type="date">` préremplie avec le jour (Europe/Paris), prix payé prérempli avec le prix de la pièce ; validé avant l'envoi, erreur sous le champ.
- Après l'enregistrement : `toast.success("Remplacement noté : compteur remis à 0 h.")`, `router.invalidate()` ; en cas d'erreur, le message générique.

## Critères et tests

| Critère                                                                                           | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Couche                        |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1 · Une pièce d'usure, un remplacement noté (date, prix) → son compteur repart de 0 h            | `replaceWearPart` enregistre date, prix et compteur, remet le compteur à 0, sans toucher les autres pièces ; `listWearPartReplacements` (contrat) ; le service note le remplacement, la pièce affiche 0 h restant à sa durée de vie (unitaire) ; `checkWearPartReplacement` refuse une date inexistante et un prix négatif (unitaire) ; le dialogue prérempli envoie date et prix, la carte rechargée affiche « 0 / 480 h » sans alerte ; erreur sous le champ sans envoi (jsdom) ; e2e | contrat, unitaire, jsdom, e2e |
| C2 · Plusieurs remplacements → la durée de vie affichée est la moyenne réelle entre remplacements | `realLifetimeMinutes` : `null` avant deux remplacements, moyenne des intervalles, intervalles de 0 h ignorés, arrondi à la minute (unitaire) ; `listPrinters` : usage, état et usure horaire avec la moyenne (unitaire) ; la carte affiche « 0 / 350 h » (jsdom) ; e2e                                                                                                                                                                                                                  | unitaire, jsdom, e2e          |
| C3 · Un remplacement enregistré → une confirmation s'affiche                                      | `toast.success("Remplacement noté : compteur remis à 0 h.")` après l'enregistrement, message générique en cas d'échec (jsdom) ; e2e                                                                                                                                                                                                                                                                                                                                                     | jsdom, e2e                    |

Un fichier e2e : `e2e/printers-wear-part-replacement.spec.ts` (C1, C2, C3, en mode serial, sur une imprimante qu'il ajoute). La table `wear_part_replacements` est ajoutée au `truncate` de `e2e/global-setup.ts`.

## Décisions

1. **Heures imprimées entre deux remplacements** : chaque remplacement garde le compteur de la pièce au moment où il est noté (`usedMinutes`), puis le compteur repart de 0. Le compteur est aujourd'hui les heures déjà faites saisies (modifiables) ; quand les impressions le feront avancer (story 31), chaque remplacement gardera les heures réellement imprimées depuis le précédent, sans autre changement.
2. **Moyenne réelle « entre deux remplacements »** : au sens strict d'`INTENT.md`, une durée de vie réelle est un intervalle entre deux remplacements, soit le compteur gardé par le 2ᵉ remplacement et les suivants. Le compteur gardé par le 1ᵉʳ remplacement compte depuis la pose de la pièce, souvent avant l'outil (heures estimées) : il est écarté. Il faut donc au moins deux remplacements (« plusieurs ») pour une moyenne ; avant, la durée de vie saisie (indicative) s'affiche.
3. **Intervalle de 0 h écarté** : tant que les impressions ne font pas avancer le compteur, deux remplacements notés à la suite donnent 0 h, qui n'est pas une durée de vie (et rendrait l'usure horaire impossible). Seuls les intervalles de plus de 0 h entrent dans la moyenne, arrondie à la minute.
4. **La moyenne remplace la valeur indicative partout où la durée de vie sert** : usage (« 0 / 350 h »), heures restantes, état, alerte et usure horaire. La durée de vie saisie reste en base et se modifie toujours dans « Modifier : Buse » ; elle ne s'affiche plus tant qu'une moyenne existe.
5. **Prix payé** : prérempli avec le prix de la pièce, 0 ou plus (même règle que le prix d'une pièce). Il est enregistré avec le remplacement ; il ne modifie pas le prix de la pièce, qui reste celui saisi (`INTENT.md` ne dit pas que le remplacement le change).
6. **Date** : `<input type="date">` du navigateur, préremplie avec le jour dans le fuseau de l'atelier (Europe/Paris, comme l'archivage) ; vérifiée comme date réelle du calendrier. Aucune borne : `INTENT.md` n'en donne pas. L'ordre des remplacements est celui où ils sont notés (le compteur est remis à 0 à chaque fois), la date est informative.
7. **Pas d'historique ni de mention « moyenne réelle » à l'écran** : le prototype ne les affiche pas (sa donnée « moyenne réelle de 2 remplacements » n'est pas rendue).
8. **Pas de seed de remplacements** : les données de développement restent celles de la story 6.
9. **Une pièce inconnue** : le remplacement ne fait rien (la pièce a pu être supprimée entre-temps) ; pas d'erreur métier.
