# Stories · print-quote

Source : `INTENT.md`. Une story = une tâche de l'imprimeur, livrée de l'écran aux données. Les règles de saisie sont dans `INTENT.md` ; les critères les testent.

## Contraintes vérifiées par chaque story

- Montants dans la devise des réglages, au centime ; poids en grammes entiers ; durées en heures et minutes ; pourcentages entiers.
- Dates dans le fuseau horaire des réglages.
- Les quatre types d'écran de la rule `ui` : téléphone, tablette, petit ordinateur, ordinateur.
- Un statut de devis s'affiche toujours en badge.
- Après une action : confirmation, ou message d'erreur compréhensible.

## Réglages

## Story 1 · Régler les frais fixes de l'atelier

Depends on: —

En tant qu'imprimeur, je veux saisir les frais fixes de mon atelier, pour que chaque heure d'impression en porte sa part.

- Écrans : `/settings` (groupe « Frais fixes de l'atelier, par mois »).
- Entités : `settings`.

- [ ] Given 280,50 € de frais fixes et 200 h par mois, when j'enregistre le groupe, then l'outil affiche 1,40 € par heure d'impression.
- [ ] Given un champ modifié, when je quitte la page sans cliquer sur « Enregistrer », then rien ne change.
- [ ] Given le groupe Frais fixes, when je clique sur son « Enregistrer », then seul ce groupe est enregistré et une confirmation s'affiche.
- [ ] Given un frais fixe négatif, when j'enregistre, then il est refusé.
- [ ] Given moins de 1 heure d'impression par mois, when j'enregistre, then c'est refusé.

## Story 2 · Régler les coûts de production

Depends on: —

En tant qu'imprimeur, je veux régler mes taux de main-d'œuvre, l'électricité, les consommables, les échecs et l'usure de la buse, pour que mes devis comptent mes vrais coûts.

- Écrans : `/settings` (groupes « Taux de main-d'œuvre par étape », « Électricité et consommables », « Impressions ratées », « Usure de la buse », « Temps d'impression »).
- Entités : —

- [ ] Given un taux horaire, un prix du kWh ou un consommable négatif, when j'enregistre, then il est refusé.
- [ ] Given un prix du kWh à 4 décimales, when j'enregistre, then les 4 décimales sont gardées.
- [ ] Given un taux d'échec hors de 0 à 99 %, when j'enregistre, then il est refusé.
- [ ] Given un matériau sans coefficient d'usure saisi, when j'ouvre les réglages, then son coefficient vaut 1.
- [ ] Given l'arrondi du temps choisi, when j'enregistre, then le choix est gardé.

## Story 3 · Régler l'entreprise et les valeurs par défaut d'un devis

Depends on: —

En tant qu'imprimeur, je veux saisir mon en-tête, mes valeurs par défaut, ma devise et mon fuseau horaire, pour ne pas les ressaisir à chaque devis.

- Écrans : `/settings` (groupes « En-tête du devis PDF », « Par défaut sur un nouveau devis », « Devise et fuseau horaire »).
- Entités : —

- [ ] Given une validité hors de 1 à 365 jours, ou un délai hors de 0 à 365 jours ouvrés, when j'enregistre, then c'est refusé.
- [ ] Given des mentions légales de plus de 2 000 caractères, when j'enregistre, then elles sont refusées.
- [ ] Given un prix minimum négatif, when j'enregistre, then il est refusé.
- [ ] Given aucun choix fait, when j'ouvre les réglages, then la devise est l'euro et le fuseau Europe/Paris, choisis dans la liste complète des devises et des fuseaux.
- [ ] Given une autre devise enregistrée, when j'ouvre un écran avec des montants, then ils s'affichent dans cette devise.

## Imprimantes

## Story 4 · Ajouter une imprimante

Depends on: —

En tant qu'imprimeur, je veux ajouter une imprimante, pour que son amortissement entre dans mes devis.

- Écrans : `/printers` (liste, formulaire « Nouvelle imprimante »).
- Entités : `printer`.

- [ ] Given un modèle, un prix d'achat, une durée de vie et une puissance valides, when j'enregistre, then l'imprimante apparaît dans la liste.
- [ ] Given 1 650 € d'achat, 250 € d'améliorations, 400 € de revente et 8 000 h de durée de vie, when j'enregistre, then l'amortissement horaire affiché est 0,19 €/h.
- [ ] Given un modèle vide ou de plus de 80 caractères, when j'enregistre, then il est refusé.
- [ ] Given un prix d'achat, une durée de vie ou une puissance à 0 ou moins, ou un préchauffage négatif, when j'enregistre, then c'est refusé.
- [ ] Given aucune imprimante, when j'ouvre la page, then l'état vide invite à en ajouter une.

## Story 5 · Modifier ou archiver une imprimante

Depends on: 4

En tant qu'imprimeur, je veux modifier une imprimante ou l'archiver quand je la vends, pour garder des coûts justes.

- Écrans : `/printers` (fiche, Archives).
- Entités : —

- [ ] Given une imprimante, when je modifie son prix d'achat et j'enregistre, then son amortissement horaire est recalculé.
- [ ] Given une imprimante, when je l'archive, then elle quitte la liste et apparaît dans Archives.
- [ ] Given une imprimante archivée, when je la restaure, then elle revient dans la liste.

## Story 6 · Suivre les pièces d'usure d'une imprimante

Depends on: 4

En tant qu'imprimeur, je veux suivre les pièces d'usure de chaque imprimante, pour savoir quand les changer et compter leur usure.

- Écrans : `/printers` (tableau des pièces d'usure, formulaire de pièce).
- Entités : `wearPart`.

- [ ] Given une nouvelle imprimante, when je l'ajoute, then les pièces d'usure habituelles sont proposées avec un prix et une durée de vie indicatifs, modifiables.
- [ ] Given une pièce ajoutée avec 444 h déjà faites sur 480 h, when j'enregistre, then elle affiche « 444 / 480 h » et une alerte de fin de vie.
- [ ] Given une pièce qui a dépassé sa durée de vie, when j'ouvre l'imprimante, then elle est signalée à changer.
- [ ] Given des pièces d'usure, when j'ouvre l'imprimante, then l'usure horaire affichée = somme des prix / durées de vie.
- [ ] Given un prix négatif, une durée de vie de 0 ou moins, ou un nom de plus de 80 caractères, when j'enregistre, then c'est refusé.
- [ ] Given une pièce, when je la supprime, then elle quitte le tableau et l'usure horaire est recalculée.

## Story 7 · Noter le remplacement d'une pièce d'usure

Depends on: 6

En tant qu'imprimeur, je veux noter chaque remplacement, pour que la durée de vie suive la réalité.

- Écrans : `/printers` (dialogue « Remplacement »).
- Entités : `wearPartReplacement`.

- [ ] Given une pièce d'usure, when je note un remplacement (date, prix), then son compteur repart de 0 h.
- [ ] Given plusieurs remplacements, when j'ouvre l'imprimante, then la durée de vie affichée est la moyenne réelle entre remplacements.
- [ ] Given un remplacement, when je l'enregistre, then une confirmation s'affiche.

## Bobines

## Story 8 · Ajouter une bobine

Depends on: —

En tant qu'imprimeur, je veux ajouter une bobine à mon stock, pour que mes devis prennent son prix et suivent son stock.

- Écrans : `/spools` (liste, formulaire « Nouvelle bobine »).
- Entités : `spool`.

- [ ] Given un prix d'achat de 29,99 € sans poids saisi, when j'enregistre, then le poids net vaut 1 000 g et le prix au kg 29,99 €.
- [ ] Given une couleur de la palette, when j'enregistre, then son nom sert de nom de couleur et la teinte s'affiche sur la carte.
- [ ] Given une couleur libre et son nom saisi, when j'enregistre, then la teinte et le nom s'affichent sur la carte.
- [ ] Given un nom (matériau, marque, couleur) de plus de 80 caractères, ou un prix ou un seuil à 0, when j'enregistre, then c'est refusé.
- [ ] Given une bobine sous son seuil d'alerte, when j'ouvre le stock, then elle est signalée à racheter.

## Story 9 · Modifier, archiver ou restaurer une bobine

Depends on: 8

En tant qu'imprimeur, je veux corriger une bobine, et archiver une bobine vide, pour garder un stock juste.

- Écrans : `/spools` (fiche, Archives).
- Entités : —

- [ ] Given une bobine, when je modifie son prix et j'enregistre, then son prix au kg est recalculé.
- [ ] Given une bobine vide, when j'ouvre le stock, then elle y reste tant que je ne l'archive pas.
- [ ] Given une bobine, when je l'archive, then elle disparaît du stock et apparaît dans Archives.
- [ ] Given une bobine archivée, when je la restaure, then elle revient dans le stock.

## Story 10 · Peser une bobine

Depends on: 8

En tant qu'imprimeur, je veux peser une bobine, pour recaler son restant sur la réalité.

- Écrans : `/spools` (dialogue « Peser une bobine »).
- Entités : `weighing`.

- [ ] Given 620 g pesés et une bobine vide de 210 g, when j'enregistre la pesée, then le restant affiché est 410 g.
- [ ] Given une première pesée, when j'ouvre le dialogue, then le poids de la bobine vide est demandé.
- [ ] Given une pesée déjà faite, when j'ouvre le dialogue, then le poids de la bobine vide est prérempli avec la dernière valeur, modifiable, et la valeur saisie est gardée.
- [ ] Given un restant sous le seuil d'alerte après la pesée, when j'ouvre le stock, then la bobine est signalée à racheter.

## Clients

## Story 11 · Ajouter un client

Depends on: —

En tant qu'imprimeur, je veux ajouter un client, pour lui adresser des devis.

- Écrans : `/clients` (liste, formulaire « Nouveau client »).
- Entités : `client`.

- [ ] Given une société ou un nom de contact et un email valide, when j'enregistre, then le client apparaît dans la liste.
- [ ] Given ni société ni nom de contact, when j'enregistre, then c'est refusé.
- [ ] Given un email au mauvais format, when j'enregistre, then il est refusé.
- [ ] Given un nom ou un prénom de contact de moins de 2 ou de plus de 20 caractères, ou une société de plus de 100 caractères, when j'enregistre, then c'est refusé.
- [ ] Given aucun client, when j'ouvre la page, then l'état vide invite à en ajouter un.

## Story 12 · Modifier ou archiver un client

Depends on: 11

En tant qu'imprimeur, je veux consulter et corriger la fiche d'un client, ou l'archiver, pour garder une liste à jour.

- Écrans : `/clients/$id`, `/clients` (Archives).
- Entités : —

- [ ] Given un client, when j'ouvre sa fiche, then son contact, son email et son adresse s'affichent.
- [ ] Given un client, when je modifie son email et j'enregistre, then la fiche affiche le nouvel email.
- [ ] Given un client, when je l'archive, then il disparaît des listes et apparaît dans Archives, et ses devis restent.
- [ ] Given un client archivé, when je le restaure, then il revient dans la liste.

## Devis

## Story 13 · Importer un G-code

Depends on: 4

En tant qu'imprimeur, je veux importer le G-code de ma pièce, pour ne rien ressaisir de ce que le slicer sait déjà.

- Écrans : `/quotes/new` (choix du fichier, fiche du fichier tranché).
- Entités : `slicedFile`.

- [ ] Given un G-code d'OrcaSlicer, when je l'importe, then le filament (g), le temps d'impression, le matériau, l'imprimante, le nombre de copies et la miniature s'affichent.
- [ ] Given un fichier de plus de 50 Mo, when je l'importe, then il est refusé avec un message.
- [ ] Given un modèle d'imprimante connu, when j'importe, then l'imprimante est reconnue ; sinon je la choisis.
- [ ] Given un G-code, when je l'importe, then les supports et les réglages d'impression (« 0,20 mm · 25 % · 4 parois ») s'affichent.

## Story 14 · Reconnaître ou créer la bobine du G-code

Depends on: 8, 13

En tant qu'imprimeur, je veux que la bobine du G-code soit retrouvée dans mon stock, ou créée en un clic, pour chiffrer avec le bon filament.

- Écrans : `/quotes/new` (bobine de la fiche du fichier, « Créer la bobine »).
- Entités : —

- [ ] Given une bobine de même matériau, même marque et même code couleur, when j'importe, then elle est choisie.
- [ ] Given des bobines de même matériau et même marque mais d'un autre code couleur, when j'importe, then je choisis parmi elles ou je crée la bobine.
- [ ] Given aucune bobine de ce matériau et de cette marque, when je clique sur « Créer la bobine », then la fiche est préremplie avec le matériau, la marque et le code couleur ; un G-code suivant avec les mêmes valeurs la retrouve.
- [ ] Given une bobine de densité différente de celle du profil, when elle est choisie, then le poids est recalculé depuis le volume.

## Story 15 · Créer un devis pour une pièce ponctuelle

Depends on: 2, 3, 5, 6, 11, 14

En tant qu'imprimeur, je veux créer un devis depuis le G-code d'une pièce ponctuelle, pour connaître son prix et ce qu'il me rapporte.

- Écrans : `/quotes/new` (formulaire), `/quotes/$number`.
- Entités : `quote`, `quoteLine`.

- [ ] Given aucun devis le 9 décembre 2026, when je crée deux devis ce jour-là, then ils portent les numéros D-20261209-01 et D-20261209-02.
- [ ] Given un G-code, when je l'importe dans un nouveau devis, then la désignation et l'objet sont préremplis avec le nom de la pièce.
- [ ] Given un nouveau devis, when je crée un client depuis le formulaire, then il est choisi et apparaît dans la liste des clients.
- [ ] Given un coût de revient de 60 € et une marge réelle de 75 %, when je calcule le devis, then le prix de vente HT est 240 €.
- [ ] Given 10 pièces de 20 g à 4 copies par plateau, when je calcule, then le filament compté est 200 g sur 3 plateaux.
- [ ] Given un devis calculé, when il s'ouvre, then il est en brouillon (badge) et affiche le coût de revient détaillé (filament, électricité, usure de l'imprimante, consommables, frais fixes, main-d'œuvre par étape et autres coûts), le bénéfice net, la marge réelle, le temps passé et le gain horaire ; les minutes de main-d'œuvre sont préremplies.
- [ ] Given un objet vide ou de plus de 80 caractères, une quantité hors de 1 à 999, ou une marge au-dessus de 95 %, when je calcule, then c'est refusé.

## Story 16 · Compter les échecs, le préchauffage, l'usure et l'arrondi

Depends on: 15

En tant qu'imprimeur, je veux que le devis compte les échecs, le préchauffage, l'usure de la buse et l'arrondi du temps, pour n'oublier aucun coût.

- Écrans : `/quotes/$number` (détail du coût de revient).
- Entités : —

- [ ] Given 10 € de filament, électricité et usure et 10 % d'échec, when le devis est calculé, then les échecs ajoutent 1,11 €.
- [ ] Given 2 plateaux et un préchauffage de 10 min, when le devis est calculé, then l'électricité compte 20 min de préchauffage en plus du temps d'impression.
- [ ] Given un filament de coefficient d'usure 5, when le devis est calculé, then la part d'usure de la buse est multipliée par 5.
- [ ] Given l'arrondi du temps activé, when un plateau dure 1 h 13, then il compte 2 h.

## Story 17 · Modifier une ligne d'un brouillon

Depends on: 15

En tant qu'imprimeur, je veux changer la bobine, l'imprimante, les autres coûts et les minutes d'une pièce, pour ajuster le chiffrage.

- Écrans : `/quotes/$number` (panneau de la pièce).
- Entités : —

- [ ] Given un brouillon, when je change la bobine, l'imprimante ou les autres coûts d'une ligne, then le coût de revient et le prix sont recalculés.
- [ ] Given une pièce ponctuelle sur un brouillon, when je modifie ses minutes de main-d'œuvre, then la main-d'œuvre est recalculée.
- [ ] Given un nombre de minutes négatif ou non entier, when je l'enregistre, then il est refusé.
- [ ] Given un brouillon, when je modifie son client, son objet ou sa validité, then le devis est mis à jour.

## Story 18 · Ajuster le total d'un brouillon

Depends on: 15

En tant qu'imprimeur, je veux appliquer une urgence, une remise, un acompte et un délai de réalisation, pour adapter le devis au client.

- Écrans : `/quotes/$number` (« Ajustements du devis », récapitulatif).
- Entités : —

- [ ] Given une urgence et une remise, when j'enregistre, then l'urgence majore et la remise réduit le total HT.
- [ ] Given un total sous le prix minimum, when il est calculé, then il vaut le prix minimum.
- [ ] Given un total HT de 1 000 € et 30 % d'acompte, when j'enregistre, then l'acompte est 300 € et le solde 700 €.
- [ ] Given une urgence, une remise ou un acompte hors de 0 à 100 %, when j'enregistre, then c'est refusé.
- [ ] Given un délai de réalisation hors de 0 à 365 jours ouvrés, when j'enregistre, then il est refusé.
- [ ] Given un devis, when il défile sur tablette ou téléphone, then le total HT, le bénéfice net, la marge réelle et les avertissements de stock restent visibles.

## Story 19 · Ajouter une pièce à un devis

Depends on: 15

En tant qu'imprimeur, je veux ajouter une autre pièce à un brouillon, pour chiffrer une commande de plusieurs pièces.

- Écrans : `/quotes/$number` (« Ajouter une pièce »), `/quotes/new`.
- Entités : —

- [ ] Given un brouillon, when j'ajoute une pièce depuis un G-code, then elle apparaît dans la liste des pièces.
- [ ] Given plusieurs pièces, when le devis est calculé, then le total HT est la somme des prix des lignes, avant ajustements.
- [ ] Given plusieurs pièces, when j'en choisis une, then son panneau s'affiche.

## Story 20 · Retrouver ses devis

Depends on: 12, 15

En tant qu'imprimeur, je veux retrouver mes devis par statut et par client, pour savoir où en est chacun.

- Écrans : `/quotes` (onglets), `/clients/$id` (devis du client).
- Entités : —

- [ ] Given des brouillons, when j'ouvre l'onglet des brouillons, then seuls les brouillons s'affichent.
- [ ] Given un client, when j'ouvre sa fiche, then ses devis s'affichent.
- [ ] Given un client qui a des devis, when je veux le supprimer, then seul l'archivage est possible, et ses devis restent.
- [ ] Given aucun devis, when j'ouvre la liste, then l'état vide invite à en créer un.

## Story 34 · Choisir l'imprimante et la bobine d'un devis

Depends on: 5, 15

En tant qu'imprimeur, je veux que le devis ne me propose que des imprimantes en service et des bobines au bon prix, pour chiffrer avec le bon matériel.

- Écrans : `/quotes/new` (choix de l'imprimante et de la bobine), `/quotes/$number`.
- Entités : —

- [ ] Given une imprimante archivée, when je crée un devis, then elle n'est pas proposée.
- [ ] Given deux bobines achetées de la même référence à des prix au kg différents, when je choisis cette référence, then la ligne prend le prix au kg de la dernière bobine achetée.
- [ ] Given une bobine dont le stock ne suffit pas pour la quantité, when elle s'affiche, then une icône d'avertissement l'indique, avec le détail au survol ou au toucher, et le devis reste utilisable.

## Produits

## Story 21 · Ajouter un produit au catalogue

Depends on: 13

En tant qu'imprimeur, je veux enregistrer une pièce que je revends souvent, pour la chiffrer sans réimporter son G-code.

- Écrans : `/products` (liste, formulaire « Nouveau produit »).
- Entités : `product`.

- [ ] Given un nom, un G-code et une marge, when j'enregistre, then le produit apparaît dans le catalogue avec ses réglages d'impression.
- [ ] Given un nouveau produit, when j'ouvre le formulaire, then les minutes sont préremplies (0, 10, 5, 3, 5 et 2 min) et modifiables.
- [ ] Given un produit sans nom, ou un nom de plus de 80 caractères, when j'enregistre, then il est refusé.
- [ ] Given une marge réelle au-dessus de 95 %, when j'enregistre, then elle est refusée.
- [ ] Given aucun produit, when j'ouvre le catalogue, then l'état vide invite à en ajouter un.

## Story 22 · Modifier ou archiver un produit

Depends on: 21

En tant qu'imprimeur, je veux corriger un produit ou le retirer du catalogue, pour garder un catalogue à jour.

- Écrans : `/products` (« Modifier », Archives).
- Entités : —

- [ ] Given un produit, when je modifie son nom, ses minutes ou sa marge et j'enregistre, then le catalogue affiche les nouvelles valeurs.
- [ ] Given un produit, when je le retire du catalogue, then il est archivé et apparaît dans Archives.
- [ ] Given un produit archivé, when je le restaure, then il revient dans le catalogue.

## Story 23 · Chiffrer un produit du catalogue dans un devis

Depends on: 15, 21, 22

En tant qu'imprimeur, je veux choisir un produit du catalogue dans un devis, pour le chiffrer en quelques secondes.

- Écrans : `/quotes/new` (« Un produit du catalogue »), `/quotes/$number`.
- Entités : —

- [ ] Given un produit, when je l'ajoute à un devis, then la ligne reprend son G-code, ses minutes et sa marge réelle.
- [ ] Given un produit dont j'ai modifié les minutes, when je l'ajoute à un nouveau devis, then la ligne reprend les nouvelles minutes.
- [ ] Given une ligne de produit sur un brouillon, when je l'ouvre, then ses minutes s'affichent sans se saisir.
- [ ] Given un produit utilisé dans un devis, when je le modifie ou l'archive, then ce devis ne change pas.
- [ ] Given un produit archivé, when je crée un devis, then il n'est pas proposé.

## Envoi et suivi

## Story 24 · Voir le PDF d'un devis

Depends on: 3, 18

En tant qu'imprimeur, je veux voir le PDF du devis, pour vérifier ce que recevra le client.

- Écrans : `/quotes/$number` (« Aperçu du PDF »).
- Entités : —

- [ ] Given un devis, when j'ouvre l'aperçu, then le PDF contient l'en-tête, le client, le numéro, les dates, les lignes, les ajustements, le total HT, l'acompte et le solde, le délai de réalisation, les conditions et la zone « Bon pour accord ».
- [ ] Given un devis, when j'ouvre l'aperçu, then le PDF ne montre jamais le détail des coûts, la marge ni le bénéfice.
- [ ] Given une urgence ou une remise nulle, when j'ouvre l'aperçu, then sa ligne n'apparaît pas.

## Story 25 · Envoyer un devis par email

Depends on: 24

En tant qu'imprimeur, je veux envoyer le devis par email, pour que le client le reçoive avec son PDF.

- Écrans : `/quotes/$number` (dialogue « Envoyer au client »).
- Entités : —

- [ ] Given un brouillon, when j'ouvre l'envoi, then l'objet et le message sont préremplis et modifiables.
- [ ] Given un envoi, when il part, then l'email vient de l'adresse d'envoi des réglages avec le PDF joint, et le devis passe en envoyé.
- [ ] Given un envoi qui échoue, when l'erreur survient, then le devis reste en brouillon et une erreur s'affiche ; je peux réessayer.
- [ ] Given un brouillon qui défile sur tablette ou téléphone, when je le consulte, then l'action principale (« Envoyer au client ») reste visible.

## Story 26 · Marquer un devis accepté ou refusé

Depends on: 25

En tant qu'imprimeur, je veux marquer un devis accepté à la signature, ou refusé, pour suivre mes ventes.

- Écrans : `/quotes/$number` (« Marquer accepté », « Marquer refusé »).
- Entités : —

- [ ] Given un devis envoyé, when je le marque accepté ou refusé, then son badge change.

## Story 27 · Modifier un devis envoyé

Depends on: 25

En tant qu'imprimeur, je veux modifier un devis déjà envoyé, pour en envoyer une nouvelle version.

- Écrans : `/quotes/$number` (« Modifier »).
- Entités : —

- [ ] Given un devis envoyé, when je le modifie, then il passe en annulé et un brouillon copié est créé avec un nouveau numéro.
- [ ] Given le devis annulé, when je l'ouvre, then il indique la version qui le remplace.

## Story 28 · Annuler les devis expirés

Depends on: 25, 26

En tant qu'imprimeur, je veux qu'un devis envoyé expiré passe en annulé, pour ne pas accepter un prix périmé.

- Écrans : `/quotes`, `/quotes/$number`.
- Entités : —

- [ ] Given un devis envoyé dont la date de validité est passée sans acceptation, when je l'ouvre, then il est annulé.
- [ ] Given un devis expiré, when je veux le marquer accepté, then c'est impossible.
- [ ] Given des devis de plusieurs statuts, when je choisis un onglet de `/quotes`, then seuls les devis de ce statut s'affichent.

## Story 29 · Supprimer un brouillon

Depends on: 15, 25, 26, 27, 28

En tant qu'imprimeur, je veux supprimer un brouillon, pour ne pas garder un devis abandonné.

- Écrans : `/quotes/$number`.
- Entités : —

- [ ] Given un brouillon, when je le supprime, then il disparaît de la liste.
- [ ] Given un devis envoyé, accepté, refusé ou annulé, when je l'ouvre, then il ne peut pas être supprimé.

## Story 30 · Recalculer un brouillon après un changement de réglages

Depends on: 2, 15, 18, 26, 27

En tant qu'imprimeur, je veux choisir quand un brouillon reprend mes nouveaux réglages, pour que rien ne change sans moi.

- Écrans : `/quotes/$number` (avertissement « Réglages modifiés », « Recalculer »).
- Entités : —

- [ ] Given un réglage modifié après le calcul d'un brouillon, when j'ouvre le brouillon, then il le signale et propose « Recalculer ».
- [ ] Given cet avertissement, when je ne clique pas, then ses prix ne changent pas ; when je clique sur « Recalculer », then ils reprennent les réglages actuels.
- [ ] Given un devis accepté, refusé ou annulé, when les réglages changent, then ses prix ne changent plus.
- [ ] Given un brouillon qui défile sur tablette ou téléphone, when les réglages ont changé depuis le calcul, then l'avertissement « Réglages modifiés » reste visible.

## Impressions

## Story 31 · Enregistrer une impression

Depends on: 6, 10, 26

En tant qu'imprimeur, je veux enregistrer chaque impression d'un devis accepté, pour suivre mon stock, mes échecs et l'usure.

- Écrans : `/quotes/$number` (dialogue « Enregistrer une impression »).
- Entités : `print`.

- [ ] Given un devis accepté, when j'enregistre une impression avec sa date, sa ligne, sa bobine, son poids réel et son résultat, then elle apparaît avec ces valeurs.
- [ ] Given un devis accepté, when j'enregistre une impression réussie ou ratée, then son poids est déduit de la bobine.
- [ ] Given une impression ratée, when je l'enregistre, then elle s'ajoute au coût des impressions ratées du mois.
- [ ] Given une impression, when je l'enregistre, then ses heures s'ajoutent à l'usage des pièces d'usure de l'imprimante.
- [ ] Given des impressions, when j'ouvre le devis, then elles s'affichent sous « Impressions enregistrées ».

## Story 32 · Supprimer une impression

Depends on: 31

En tant qu'imprimeur, je veux supprimer une impression enregistrée par erreur, pour garder un stock juste.

- Écrans : `/quotes/$number` (« Supprimer »).
- Entités : —

- [ ] Given une impression enregistrée, when je la supprime, then son poids revient sur la bobine.
- [ ] Given une impression supprimée, when j'ouvre l'imprimante, then ses heures ne comptent plus dans l'usage des pièces d'usure.

## Tableau de bord

## Story 33 · Suivre son activité

Depends on: 23, 26

En tant qu'imprimeur, je veux voir mon activité du mois comparée au précédent, pour savoir ce que je gagne et ce qui m'attend.

- Écrans : `/`.
- Entités : —

- [ ] Given des devis acceptés, when j'ouvre le tableau de bord, then le chiffre d'affaires d'un mois = total HT des devis acceptés ce mois-là, sans les refusés ni les annulés.
- [ ] Given le mois en cours, when j'ouvre le tableau de bord, then chaque indicateur affiche sa valeur du mois et celle du mois précédent.
- [ ] Given des devis acceptés, when j'ouvre le tableau de bord, then le bénéfice net, la marge réelle moyenne et le gain horaire du mois s'affichent.
- [ ] Given des devis acceptés, when j'ouvre le tableau de bord, then les meilleurs produits et les meilleurs clients s'affichent.
- [ ] Given le graphique des 12 derniers mois, when je survole ou touche un mois, then son chiffre d'affaires et son bénéfice net s'affichent.
- [ ] Given un devis accepté le dernier jour du mois, when le fuseau horaire des réglages le place le mois suivant, then il compte dans ce mois-là.
- [ ] Given aucune donnée, when j'ouvre le tableau de bord, then il invite à créer un premier devis.

## Story 35 · Suivre son atelier

Depends on: 6, 8, 28, 31

En tant qu'imprimeur, je veux voir l'activité de mes machines et ce qui demande mon attention, pour savoir quoi faire ensuite.

- Écrans : `/`.
- Entités : —

- [ ] Given des impressions enregistrées, when j'ouvre le tableau de bord, then les heures d'impression, le filament consommé et le nombre d'impressions ratées du mois s'affichent.
- [ ] Given des devis à suivre et des alertes d'atelier, when j'ouvre le tableau de bord, then les devis à suivre (brouillons à envoyer, envoyés sans réponse ou proches de l'expiration, stock insuffisant), les bobines à racheter et les pièces d'usure à changer s'affichent.
