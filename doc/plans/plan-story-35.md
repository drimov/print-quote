# Plan · Story 35 · Suivre son atelier

Issue #115. Branche `story-35`, depuis `story-31` (en review, pas encore fusionnée dans `dev`).

## Périmètre

- **Écran** : `/`, le tableau de bord : les panneaux « Devis à suivre » et « Atelier ce mois-ci » du prototype (`Main.dc.html`), retirés par la story 33 jusqu’à cette story.
- **Entités** : aucune.
- **Ce qui existe** : `getDashboard` et l’écran du tableau de bord (story 33) ; les impressions, `listMonthPrints` et `monthFailedPrintsCostCents` (story 31) ; l’annulation des devis expirés à la lecture, `cancelExpired` (story 28) ; `stockShortages`, le manque de stock d’un brouillon ou d’un envoyé (story 34) ; `listSpools` et `belowThreshold`, le seuil d’alerte des bobines (stories 10, 11) ; `listPrinters` et le statut des pièces d’usure, `endOfLife` à 10 % restants ou moins, `toChange` une fois la durée de vie atteinte (stories 6, 7) ; `sentAt` d’un devis (story 25).
- **Ce qui manque** : les devis à suivre et l’atelier du mois dans `getDashboard`, et leurs deux panneaux à l’écran.
- **Hors périmètre** : supprimer une impression (story 32, en parallèle).

## Tâches

### data

- Rien : `listQuotes`, `listMonthPrints`, `listSpools`, `listArchivedSpools` et `listPrinters` suffisent.

### business

- `quotes.service.ts` (à la fin) : exporte `cancelExpired` et `addDays`, pour que le tableau de bord annule les devis expirés avant de lire et calcule la fin de validité comme le détail du devis.
- `dashboard.service.ts` :
  - `getDashboard` appelle d’abord `cancelExpired` ;
  - `quotesToFollow` : brouillons et envoyés, avec leur total HT, le jour d’envoi, les jours sans réponse, la fin de validité quand elle est proche, les bobines dont le stock manque ;
  - `workshop` : heures d’impression, filament consommé, nombre et coût des impressions ratées du mois ; nombre de bobines à racheter ; pièces d’usure à changer, avec leur imprimante.

### ui

- `dashboard-screen.tsx` : panneaux « Devis à suivre » (numéro, note, total HT, badge du statut ; lien vers le devis) et « Atelier ce mois-ci » (quatre lignes, lien vers `/spools` ; une alerte par pièce d’usure, lien vers `/printers`), repris du code d’avant la story 33.

## Critères et tests

| Critère                                                                                                                                                        | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Couche              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| C1 · Avec des impressions enregistrées, les heures d’impression, le filament consommé et le nombre d’impressions ratées du mois s’affichent                    | `getDashboard` : somme des minutes et des grammes des impressions du mois, réussies et ratées ; nombre et coût des ratées ; une impression d’un autre mois ne compte pas ; le mois du fuseau des réglages (service, `TestClock`) ; écran : les lignes « Heures d’impression », « Filament consommé », « Impressions ratées » (jsdom) ; spec e2e : l’écart avant et après une impression ratée                                                                                                                                                                                                                           | service, jsdom, e2e |
| C2 · Devis à suivre (brouillons à envoyer, envoyés sans réponse ou proches de l’expiration, stock insuffisant), bobines à racheter et pièces d’usure à changer | `getDashboard` : brouillons et envoyés seulement, ordre, total HT, jour d’envoi et jours sans réponse, fin de validité proche (7 jours) ou non, devis expiré annulé avant la lecture et absent, bobines en manque ; nombre de bobines sous leur seuil (archivées exclues) ; pièces en fin de vie ou à changer d’imprimantes en service, les plus usées d’abord (service) ; écran : notes des devis, liens, badge, « Aucun devis à suivre. », nombre de bobines, alertes des pièces (jsdom) ; spec e2e : le brouillon puis l’envoyé dans la liste, la bobine sous son seuil compte, la pièce d’usure à changer s’affiche | service, jsdom, e2e |

e2e : `e2e/dashboard-workshop.spec.ts`, en série, dans le projet Playwright `dashboard` (il mesure des compteurs globaux du mois), noms uniques (`Date.now()*10+n`) : un devis créé (`createDraftQuote`), sa ligne dans « Devis à suivre » ; envoyé, sa note change ; une pièce d’usure à 479 h sur 480 h sur son imprimante ; accepté, une impression ratée de 900 g : l’écart des impressions ratées (+ 1), du filament (+ 900 g) et des bobines à racheter (+ 1) ; l’alerte de la pièce d’usure, dépassée.

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Devis à suivre** : tous les brouillons (« à envoyer ») et tous les envoyés (un envoyé attend toujours une réponse : « sans réponse »). Un accepté, refusé ou annulé n’y est jamais. `cancelExpired` passe avant la lecture : un devis expiré n’est jamais listé comme envoyé.
2. **Proche de l’expiration** : 7 jours ou moins avant la fin de validité (dernier jour compris). `INTENT.md` ne le chiffre pas ; le prototype montre un envoyé à 2 jours de sa fin (« expire le 10 déc. »). Une semaine laisse le temps de relancer le client ; une part de la validité (comme les 10 % des pièces d’usure) donnerait 3 jours pour 30 jours de validité, trop court pour une relance.
3. **Notes** (prototype) : brouillon « Brouillon à terminer et envoyer » ; envoyé proche de l’expiration « Sans réponse depuis 28 jours, expire le 10 déc. » ; autre envoyé « Envoyé le 1 déc. » ; un manque de stock s’ajoute : « , stock de PETG Prusament orange insuffisant » (nom de la bobine comme le bandeau du devis, story 34 ; « d’ » devant une voyelle). Le jour d’envoi est celui de `sentAt` dans le fuseau des réglages ; un envoyé sans `sentAt` (ligne cassée) compte depuis sa date d’émission.
4. **Ordre** : les brouillons d’abord, du plus ancien au plus récent ; puis les envoyés, de la fin de validité la plus proche à la plus lointaine (ordre du prototype). Pas de limite : un outil d’un seul utilisateur.
5. **Stock insuffisant** : `stockShortages` de la story 34, sur le stock lu une seule fois pour tous les devis ; la référence d’une ligne se lit sur sa bobine, même archivée.
6. **Atelier du mois** : le mois en cours du tableau de bord (fuseau des réglages), par le jour d’impression. Heures = somme des minutes des impressions, réussies et ratées (le temps machine) ; filament = somme des poids réels, réussies et ratées ; affichés en heures et minutes et en grammes entiers (`INTENT.md`, Contraintes ; le prototype écrivait « 1,02 kg »).
7. **Impressions ratées** : leur nombre, suivi du coût des ratées du mois (`monthFailedPrintsCostCents`, story 31, qui annonçait que le tableau de bord le reprendrait) : « 2 · 3,12 € ».
8. **Bobines à racheter** : le nombre de bobines du stock sous leur seuil d’alerte (les archivées n’en sont pas) ; la ligne mène à `/spools` (prototype).
9. **Pièces d’usure à changer** : celles des imprimantes en service en fin de vie (10 % restants ou moins) ou dépassées, une alerte chacune, les moins d’heures restantes d’abord, qui mène à `/printers` : « Voron 2.4 350 : Buse à changer dans environ 25 h » ou « … : Buse à changer, durée de vie dépassée ». Le nom de la pièce garde sa casse.
10. **Sans devis** : le tableau de bord reste l’invitation à créer un premier devis (story 33), sans panneau d’atelier.
11. **Panneaux vides** : « Aucun devis à suivre. » ; sans pièce à changer, pas d’alerte (code d’avant la story 33).
12. **Fichiers partagés** : `quotes.service.ts` reçoit seulement, à la fin, l’export de `cancelExpired` et `addDays` ; `e2e/quotes.ts`, à la fin, `recordQuotePrint` (enregistrer une impression depuis l’écran du devis) ; `playwright.config.ts` met la spec de la story dans le projet `dashboard`, qui tourne après les autres.
13. **Tests existants modifiés** : `dashboard.service.test.ts` et `dashboard.test.tsx` remplacent aussi les repositories des bobines, des imprimantes et des impressions par leurs fakes (le tableau de bord les lit désormais) et gardent une bobine n° 1, celle des lignes de leurs devis.
14. **Bobine d’une ligne introuvable** : un défaut technique (`Effect.die`), comme pour le détail du devis ; son test a été écrit après le code (pour la couverture), et vu rouge sur les sources de départ.
