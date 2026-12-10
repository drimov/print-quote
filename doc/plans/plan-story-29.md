# Plan · Story 29 · Supprimer un brouillon

Issue #92. Branche `story-29`, depuis `story-28` (en review, pas encore fusionnée dans `dev`).

## Périmètre

- **Écrans** : `/quotes/$number` (actions du statut) ; `/quotes` (le brouillon supprimé n’y est plus).
- **Entités** : aucune nouvelle ; aucune colonne nouvelle. La référence `quotes.replaced_by_id` passe à `on delete set null` (migration générée).
- **Ce qui existe** : les actions de chaque statut sur `/quotes/$number` ; toute modification exige un brouillon (`QuoteNotDraft`, garde `status = 'draft'` dans la requête) ; les lignes référencent leur devis avec `on delete cascade` ; le compteur du jour `quote_day_counters` donne les numéros (story 15) ; « Modifier » un devis envoyé crée un brouillon que l’original référence par `replacedById` (story 27).
- **Ce qui manque** : supprimer un brouillon, et l’action qui le fait.
- **Hors périmètre** : les impressions (story 31, elles ne visent que des devis acceptés) ; « Recalculer » (story 30).

## Tâches

### data

- `schema.ts` : `quotes.replacedById` référence `quotes.id` avec `onDelete: "set null"` ; `vp run db:generate`.
- `quotes.repository.ts` (à la fin) : `deleteDraftQuote(id)`, une seule requête `delete … where id = ? and status = 'draft'` : ses lignes partent avec lui (cascade), un devis annulé qu’il remplaçait ne pointe plus vers lui (set null) ; dit s’il a supprimé un devis. Le compteur du jour n’est pas touché.
- `quotes.repository.fake.ts` : `deleteDraftQuote` ; les ids viennent d’un compteur, comme une identité de la base, pour ne jamais redonner l’id d’un devis ou d’une ligne supprimés.

### business

- `quotes.service.ts` (à la fin) : `deleteQuote(number)` lit le devis, puis appelle `deleteDraftQuote` ; un devis qui n’est pas un brouillon échoue avec `QuoteNotDraft` (garde dans la requête).
- `quotes.functions.ts` (à la fin) : `deleteQuoteFn`.

### ui

- `quote-detail-screen.tsx` : l’action « Supprimer le brouillon » (variante `destructive`), seulement sur un brouillon ; au succès, `toast.success("D-… supprimé.")` et retour à `/quotes` ; à l’échec, le libellé de l’erreur.
- `$number.tsx` : passe `deleteQuote` à l’écran.

## Critères et tests

| Critère                                                                   | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Couche                    |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| C1 · Un brouillon supprimé disparaît de la liste                          | `deleteDraftQuote` réel et fake : le brouillon et ses lignes partent, les autres devis restent ; le numéro du jour n’est jamais redonné ; un brouillon qui remplace un devis annulé se supprime, l’annulé ne pointe plus vers lui (contrat) ; `deleteQuote` : le devis n’est plus lu ni listé, le devis suivant du jour prend un nouveau numéro, l’annulé qu’il remplaçait n’a plus de note « remplacé par » (service) ; « Supprimer le brouillon » supprime, l’annonce et ramène à `/quotes` (jsdom) ; e2e : supprimé depuis son écran, il n’est plus dans `/quotes` | data, service, jsdom, e2e |
| C2 · Un devis envoyé, accepté, refusé ou annulé ne peut pas être supprimé | `deleteDraftQuote` : un envoyé reste (contrat) ; `deleteQuote` : `QuoteNotDraft` pour chacun des quatre statuts, le devis reste (service) ; l’écran de chacun n’a pas « Supprimer le brouillon », et une page restée ouverte sur un brouillon envoyé entre-temps affiche l’erreur (jsdom) ; e2e : un devis envoyé n’a pas l’action                                                                                                                                                                                                                                    | data, service, jsdom, e2e |

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Pas de confirmation** : le prototype n’a pas d’action de suppression d’un brouillon, et ses suppressions (pièce d’usure, impression) partent au clic, sans confirmation ; l’existant (pièces d’usure) fait de même. L’action est un bouton `destructive` « Supprimer le brouillon », en dernier dans les actions du brouillon : jamais l’action principale de la barre du bas.
2. **Après la suppression** : retour à la liste `/quotes`, avec « D-… supprimé. » ; la page du devis n’existe plus.
3. **Numéro jamais réutilisé** : la suppression ne touche pas `quote_day_counters` ; le devis suivant du jour prend le rang d’après. Prouvé par le contrat et le service.
4. **Lignes** : supprimées avec le brouillon par la cascade existante. Aucune impression ne vise une ligne de brouillon (story 31 : devis acceptés seulement), et la garde `status = 'draft'` est dans la même requête `delete`.
5. **Brouillon issu de « Modifier »** : il se supprime ; le devis annulé qu’il remplace reste annulé, garde sa date d’annulation et perd son lien (`on delete set null`, dans la même requête, par la base). Sa note « remplacé par » disparaît.
6. **Erreur** : un devis qui n’est plus un brouillon échoue avec `QuoteNotDraft`, libellé existant.
7. **Tests existants** : les écrans de `quote-detail.test.tsx`, `quote-adjustments.test.tsx`, `quote-decision.test.tsx`, `quote-edit.test.tsx`, `quote-prints.test.tsx` et `quote-recalculate.test.tsx` reçoivent la nouvelle prop `deleteQuote` (`vi.fn()`).
8. **Fake des devis** : ses ids venaient du nombre de lignes, et auraient redonné l’id d’un devis supprimé ; ils viennent désormais d’un compteur, comme l’identité de la base.
9. **e2e** : la spec `e2e/quotes-delete.spec.ts` est rouge sur les écrans de départ (pas d’action « Supprimer le brouillon »), verte après.
