# Intent · print-quote

## Produit

Outil interne d'un imprimeur 3D, pour lui seul. Il part du G-code de ses pièces, calcule un devis complet et suit chaque devis jusqu'à la signature. Un outil de travail aux chiffres lisibles, dense mais calme.

Son but est d'aider l'imprimeur à :

- chiffrer une pièce depuis son G-code, sans refaire chaque poste à la main ;
- n'oublier aucun coût : échecs, électricité, amortissement, usure, consommables, frais fixes de l'atelier, main-d'œuvre ;
- voir ce que rapporte chaque devis : bénéfice net, marge réelle, gain horaire ;
- envoyer le devis en PDF par email et suivre son statut ;
- gérer un catalogue de produits revendus régulièrement ;
- suivre le stock de bobines, déduit à chaque impression ;
- suivre l'usure de ses imprimantes et savoir quand changer une pièce ;
- voir l'évolution de son activité mois par mois.

## Domaine

### Fichier tranché

- L'imprimeur passe lui-même le fichier 3D (STL ou équivalent, reçu ou créé) dans son slicer, OrcaSlicer, puis importe le G-code exporté. L'outil ne tranche pas.
- Un G-code par ligne de devis, 50 Mo au plus. L'outil garde les valeurs lues et la miniature, pas le fichier.
- Valeurs lues : filament utilisé (mm, cm³, g) et temps d'impression estimé ; matériau, marque, code couleur, diamètre et densité du profil de filament ; modèle d'imprimante ; supports (activés, type) ; réglages d'impression (hauteur de couche, remplissage, nombre de parois) ; nom et nombre des copies sur le plateau ; miniatures.
- Le nom de la pièce (nom du fichier STL) préremplit la désignation, et l'objet d'un nouveau devis ; l'imprimeur le corrige au besoin.
- Les réglages d'impression s'affichent avec la pièce et sur la fiche produit (« 0,20 mm · 25 % · 4 parois »), pour la retrancher à l'identique.
- Le prix du filament saisi dans le slicer n'est pas utilisé : le prix au kg vient de la bobine.
- Le poids donné par le slicer comprend déjà supports, bordure et purge : les supports ne sont pas comptés à part.
- Si la bobine choisie a une autre densité que le profil du slicer, le poids est recalculé : volume (cm³) × densité. La densité d'une bobine n'est jamais saisie : une bobine créée depuis un G-code garde celle de son profil ; une bobine saisie à la main n'en a pas, et prend celle du profil (pas de recalcul).
- Le G-code donne le matériau et la marque en lettres, la couleur seulement en code (#26A69A). L'outil reconnaît la bobine ainsi :
  1. même matériau, même marque et même code couleur que sa teinte : la bobine est choisie ;
  2. même matériau et même marque, mais un autre code couleur : l'imprimeur choisit parmi ces bobines, ou crée la bobine ;
  3. aucune bobine de ce matériau et de cette marque : l'outil propose de créer la bobine, préremplie avec le matériau, la marque et le code couleur du G-code comme teinte ; seul le nom de la couleur reste à saisir. Les fichiers suivants avec ce code la retrouvent.
- L'imprimante est reconnue par son modèle ; sinon l'imprimeur la choisit.
- La bobine s'affiche par sa pastille de teinte et son nom ; si son stock ne suffit pas pour la quantité, une icône d'avertissement l'indique, avec le détail au survol ou au toucher.

### Réglages

Chaque groupe s'enregistre avec son propre bouton ; rien n'est enregistré en quittant un champ. Un réglage enregistré vaut pour les nouveaux devis (voir Cycle de vie).

- **En-tête du devis PDF** : nom, adresse, SIRET, email d'envoi, téléphone, logo. Le logo est un fichier PNG ou JPEG de 1 Mo au plus (pas de SVG), affiché en haut de l'en-tête de l'aperçu et du fichier PDF.
- **Frais fixes de l'atelier, par mois** : loyer ou part du logement, taxe foncière, charges, assurances, logiciels, internet et téléphone, équipement amorti (chacun 0 ou plus) ; heures d'impression par mois (au moins 1). L'outil affiche le coût par heure d'impression qui en découle.
- **Main-d'œuvre** : pour chaque étape, un taux horaire. Les minutes se règlent sur chaque produit, ou sur la pièce ponctuelle d'un devis. Les étapes sont regroupées par unité de comptage : une fois par lot, à chaque plateau, à chaque pièce.
- **Électricité et consommables** : prix du kWh (4 décimales) ; consommables par heure d'impression (colle ou laque, alcool, papier abrasif, déshydratant, électricité du séchoir).
- **Impressions ratées** : un taux d'échec par matériau, de 0 à 99 % (à 100 %, aucune pièce ne sortirait bonne).
- **Usure de la buse** : un coefficient par matériau, 1 par défaut, plus élevé pour un filament abrasif.
- **Par défaut sur un nouveau devis** : prix minimum, acompte (%), validité (30 jours), délai de réalisation (en jours ouvrés), mentions légales du PDF (2 000 caractères au plus).
- Prix du kWh, taux horaires, consommables et prix minimum : 0 ou plus. Validité : de 1 à 365 jours. Délai de réalisation : de 0 à 365 jours ouvrés.
- **Temps d'impression** : exact, ou arrondi à l'heure supérieure par plateau.
- **Devise** des montants, choisie dans une liste (euro par défaut), et **fuseau horaire**, choisi dans la liste des fuseaux (Europe/Paris par défaut).

### Imprimante

- Modèle (obligatoire, 80 caractères au plus) ; prix d'achat, durée de vie en heures, puissance moyenne en W (obligatoires, supérieurs à 0) ; améliorations, valeur de revente, préchauffage en minutes (0 par défaut, 0 ou plus).
- **Amortissement horaire** = (prix d'achat + améliorations − valeur de revente) / durée de vie.
- **Pièces d'usure** (buse, plateau, courroies, ventilateurs, hotend…) : nom (obligatoire, 80 caractères au plus), prix (obligatoire, 0 ou plus) et durée de vie en heures (obligatoire, supérieure à 0) ; heures déjà faites (0 par défaut, 0 ou plus, sans maximum ; pour une pièce déjà en place, modifiables ensuite). L'imprimeur en ajoute, modifie, supprime.
- En ajoutant une imprimante, l'outil propose les pièces d'usure habituelles avec un prix et une durée de vie indicatifs, que l'imprimeur corrige.
- **Usure horaire** = somme, pour chaque pièce d'usure, de son prix / sa durée de vie. La part de la buse est multipliée par le coefficient d'usure du matériau imprimé.
- L'imprimeur note chaque remplacement (date, prix). La durée de vie réelle d'une pièce = heures imprimées entre deux remplacements ; après plusieurs remplacements, leur moyenne remplace la valeur indicative.
- L'outil prévient quand une pièce approche de sa fin de vie, quand il lui reste 10 % de sa durée de vie ou moins (heures restantes affichées), sur la fiche de l'imprimante et au tableau de bord. Une pièce qui a dépassé sa durée de vie est signalée à changer.
- Une imprimante vendue s'archive.

### Bobine

- Matériau (ex. PETG) et marque (le fabricant, ex. Prusament) : obligatoires ; couleur, choisie dans une palette (son nom sert de nom de couleur) ou librement (un nom de couleur est alors saisi) ; matériau, marque et nom de la couleur font 80 caractères au plus en tout, et le nom affiché de la bobine les réunit (« PETG Prusament orange ») ; poids de filament (1 000 g par défaut) ; prix d'achat (obligatoire, supérieur à 0) ; seuil d'alerte en grammes (150 g par défaut, supérieur à 0). Rien d'autre n'est saisi. La teinte s'affiche sur sa carte.
- **Prix au kg** = prix d'achat / poids net.
- **Référence** = matériau + marque + couleur. Une ligne de devis choisit une référence ; son prix au kg est celui de la dernière bobine achetée de cette référence.
- **Pesée** : restant = poids pesé − poids de la bobine vide. La pesée demande aussi le poids de la bobine vide, prérempli avec la dernière valeur gardée pour cette bobine et modifiable. Poids en grammes entiers : le poids pesé supérieur à 0, la bobine vide 0 ou plus, jamais plus lourde que le poids pesé.
- Une pesée recale le stock, impressions comprises : supprimer une impression enregistrée avant la dernière pesée de sa bobine ne lui rend rien.
- Sous le seuil d'alerte, la bobine est signalée à racheter. Si le stock d'une référence ne suffit pas pour un devis, l'outil le signale sans bloquer.
- Une bobine vide reste dans le stock. L'imprimeur l'archive à la main ; une bobine archivée peut revenir.
- À vérifier à l'implémentation : la teinte libre passe par le sélecteur de couleur du navigateur ; le tester sur téléphone et ordinateur, et proposer une autre solution s'il ne convient pas.

### Client

- Société (facultative, 100 caractères au plus) ; nom et prénom du contact (facultatifs, 2 à 20 caractères chacun) ; au moins la société ou le nom du contact. Email (obligatoire, format email, 254 caractères au plus). Adresse (facultative, 200 caractères au plus).
- Un client se crée depuis la liste des clients ou depuis un nouveau devis.
- Un client qui a des devis ne se supprime pas : il s'archive.
- Les clients n'ont aucun accès à l'outil.

### Produit du catalogue

- Un produit revendu régulièrement : nom (obligatoire, 80 caractères au plus), G-code du plateau (avec ses valeurs lues), minutes de main-d'œuvre par étape (préremplies, à la création, avec 0, 10, 5, 3, 5 et 2 minutes ; modifiables ensuite sur le produit), marge réelle.
- Retirer un produit du catalogue l'archive ; il peut être restauré. Les devis qui l'utilisent déjà ne changent pas.

### Ligne de devis

Une ligne est un produit du catalogue ou une pièce ponctuelle (G-code importé pour ce devis). Une pièce utilise un seul filament.

- Quantité : de 1 à 999, modifiable tant que le devis est un brouillon. Marge réelle : de 0 à 95 %, reprise du produit (elle se modifie sur le produit) ou saisie pour la pièce ponctuelle, modifiable tant que le devis est un brouillon.
- Bobine (référence de filament) et imprimante : préremplies depuis le G-code, modifiables.
- Minutes de main-d'œuvre par étape : pour un produit, reprises du produit et affichées sans se saisir (elles se modifient sur le produit) ; pour une pièce ponctuelle, saisies sur la ligne tant que le devis est un brouillon, préremplies comme pour un nouveau produit. Regroupées par lot, plateau et pièce. Une durée de 60 minutes ou plus s'affiche en heures et minutes.
- Autres coûts : un montant (0 ou plus), facultatif.
- Plateaux = quantité / copies par plateau, arrondi au supérieur. Temps d'impression = plateaux × temps d'un plateau.
- **Coût de revient de la ligne** = somme de :
  1. **Filament** = poids d'une pièce (poids du G-code / copies par plateau) × quantité / 1000 × prix au kg ;
  2. **Électricité** = plateaux × puissance (W) / 1000 × prix du kWh × (temps d'un plateau + préchauffage) : le préchauffage compte à chaque plateau ;
  3. **Usure machine** = temps d'impression × (amortissement horaire + usure horaire) ;
  4. **Échecs** = (filament + électricité + usure machine) × (1 / (1 − taux d'échec du matériau) − 1) ;
  5. **Consommables** = temps d'impression × consommables par heure ;
  6. **Frais fixes** = temps d'impression × coût des frais fixes par heure ;
  7. **Main-d'œuvre** = somme, par étape, des minutes (nombre entier, 0 ou plus, sans maximum) / 60 × taux de l'étape. Étapes et unité : design et réparation du fichier (par lot), préparation dans le slicer (par lot), lancement (par plateau), retrait et supports (par pièce), finition (par pièce), contrôle qualité (par pièce) ;
  8. **Autres coûts** : le montant saisi sur la ligne.
- **Prix de vente HT de la ligne** = coût de revient / (1 − marge réelle). Prix d'une pièce = prix de la ligne / quantité.

### Devis

- **Numéro** : D-AAAAMMJJ-NN, la date de création et un compteur du jour (D-20261209-01). Jamais réutilisé.
- Client, objet (obligatoire, 80 caractères au plus, saisi à la création), date d'émission, validité (de 1 à 365 jours, reprise des réglages), date de fin de validité (date d'émission + validité), lignes. Objet et validité se modifient sur un brouillon.
- Ajustements : urgence (majoration), remise manuelle (sur le total, pas de remise dégressive), acompte, délai de réalisation (en jours ouvrés, de 0 à 365). Urgence, remise et acompte vont de 0 à 100 %.
- **Total HT** = max((somme des prix des lignes) × (1 + urgence) × (1 − remise), prix minimum). Au centime, sans autre arrondi.
- **Coût de revient du devis** = somme des coûts de revient des lignes.
- **Bénéfice net** = total HT − coût de revient. **Marge réelle** = bénéfice net / total HT. **Temps passé** = temps d'impression + main-d'œuvre. **Gain horaire** = bénéfice net / temps passé.
- Acompte = total HT × acompte ; solde = total HT − acompte.
- Un statut s'affiche toujours en badge.
- Le client et l'objet se présentent ensemble, en tête des pièces.
- Le total HT, le bénéfice net et la marge réelle, les avertissements du devis (stock insuffisant, réglages modifiés depuis le calcul) et son action principale restent visibles en permanence, y compris sur tablette et téléphone.

### Cycle de vie d'un devis

Brouillon → Envoyé → Accepté, Refusé ou Annulé.

- **Brouillon** : modifiable, supprimable. Calculé avec les réglages du moment ; si un réglage change ensuite, le brouillon le signale et propose de recalculer, rien ne change sans ce clic.
- **Envoyé** : le PDF est parti par email. Sans email configuré, l'imprimeur télécharge le PDF, l'envoie lui-même, puis marque le devis envoyé (« Marquer envoyé ») : il passe en envoyé avec sa date d'envoi, comme après un email. Un brouillon dont la date de validité est passée ne part pas : l'imprimeur allonge d'abord sa validité. Modifier un devis envoyé le passe en **Annulé** et crée une copie en brouillon, avec un nouveau numéro, à renvoyer. L'en-tête de l'entreprise, son logo et les mentions légales du PDF sont figés à l'envoi : un devis envoyé, accepté, refusé ou annulé les garde, quand un brouillon suit les réglages. Un devis envoyé avant ce gel n'a pas d'instantané et suit les réglages actuels.
- **Accepté** : l'imprimeur le marque accepté à la signature du client. Ses prix sont figés.
- **Refusé** : l'imprimeur le marque refusé. Ses prix sont figés.
- **Annulé** : remplacé par une nouvelle version, ou expiré. Un devis envoyé dont la date de validité passe sans acceptation devient annulé ; il ne peut plus être accepté. Ses prix sont figés.
- Seul un brouillon se supprime.
- Un devis compte dans le chiffre d'affaires du mois où il est accepté. Un devis annulé ou refusé ne compte jamais.

### Envoi au client

- Le PDF suit la présentation classique d'un devis d'entreprise : en-tête de l'entreprise et du client ; numéro, date d'émission, date de fin de validité, objet ; lignes (désignation, quantité, prix unitaire HT, total HT) ; urgence et remise s'il y en a ; total HT ; acompte et solde ; délai de réalisation, conditions de paiement, mentions légales ; zone « Bon pour accord » (date et signature du client).
- Le client ne voit que le prix de chaque pièce : jamais le détail des coûts, la marge ni le bénéfice.
- L'email part depuis l'adresse d'envoi des réglages, joint le PDF, avec un objet et un message préremplis que l'imprimeur modifie avant l'envoi.
- Si l'envoi échoue, le devis reste en brouillon, un message d'erreur s'affiche et l'imprimeur peut réessayer.
- L'envoi par email est facultatif : sans configuration d'email, « Envoyer au client » devient « Marquer envoyé », sans dialogue d'email, et le PDF reste téléchargeable.

### Impression

- Sur un devis accepté, l'imprimeur enregistre chaque impression : date, ligne, bobine utilisée, poids réel, réussie ou ratée. Le poids est déduit de la bobine ; une impression ratée se déduit aussi et compte dans le coût des impressions ratées.
- Le poids réel d'une impression, en grammes entiers, est supérieur à 0.
- Une impression enregistrée par erreur se supprime : son poids revient sur la bobine.
- Les heures imprimées font avancer l'usage des pièces d'usure de l'imprimante.

### Tableau de bord

L'outil s'ouvre sur le tableau de bord : le mois en cours comparé au précédent, et les 12 derniers mois.

- D'abord l'argent : chiffre d'affaires accepté, bénéfice net, marge réelle moyenne, gain horaire.
- Un graphique mois par mois du chiffre d'affaires et du bénéfice net ; au survol ou au toucher d'un mois, ses deux montants.
- Les produits et les clients qui rapportent le plus.
- Les devis à suivre : brouillons à envoyer, envoyés sans réponse ou proches de l'expiration, stock insuffisant. Les 5 premiers s'affichent ; au-delà, un lien « Voir les N devis à suivre » ouvre la liste des devis.
- L'atelier, en lignes : heures d'impression, filament consommé, nombre d'impressions ratées, nombre de bobines à racheter ; puis les pièces d'usure à changer.

## Vocabulaire

| Terme                 | Nom dans le code    |
| --------------------- | ------------------- |
| Devis                 | quote               |
| Numéro de devis       | quoteNumber         |
| Brouillon             | draft               |
| Envoyé                | sent                |
| Accepté               | accepted            |
| Refusé                | declined            |
| Annulé                | cancelled           |
| Ligne de devis        | quoteLine           |
| Pièce ponctuelle      | oneOffPart          |
| Produit du catalogue  | product             |
| Client                | client              |
| Société               | company             |
| Bobine                | spool               |
| Référence de filament | filamentReference   |
| Pesée                 | weighing            |
| Seuil d'alerte        | alertThreshold      |
| Imprimante            | printer             |
| Pièce d'usure         | wearPart            |
| Remplacement          | wearPartReplacement |
| Impression            | print               |
| Plateau               | plate               |
| Fichier tranché       | slicedFile          |
| Réglages              | settings            |
| Frais fixes           | fixedCosts          |
| Main-d'œuvre          | labor               |
| Étape de main-d'œuvre | laborStep           |
| Taux d'échec          | failureRate         |
| Coefficient d'usure   | wearFactor          |
| Coût de revient       | costPrice           |
| Prix de vente HT      | salePrice           |
| Bénéfice net          | netProfit           |
| Marge réelle          | realMargin          |
| Temps passé           | timeSpent           |
| Gain horaire          | hourlyEarnings      |
| Urgence               | rushSurcharge       |
| Remise                | discount            |
| Acompte               | deposit             |
| Prix minimum          | minimumPrice        |
| Validité              | validity            |
| Délai de réalisation  | leadTime            |
| Mentions légales      | legalNotice         |
| Archiver              | archive             |
| Tableau de bord       | dashboard           |
| Autres coûts          | otherCosts          |
| Amortissement horaire | hourlyDepreciation  |
| Usure horaire         | hourlyWear          |
| Préchauffage          | preheat             |
| Temps d'impression    | printTime           |
| Copies par plateau    | copiesPerPlate      |
| Teinte                | color               |
| Chiffre d'affaires    | revenue             |
| Consommables          | consumables         |
| Électricité           | electricity         |
| Solde                 | balance             |
| Objet                 | subject             |
| Marque                | brand               |
| Réglages d'impression | printSettings       |
| Minutes préremplies   | defaultMinutes      |

## Contraintes

- Un seul utilisateur : l'imprimeur. Pas de compte client.
- Ordinateur, tablette et téléphone.
- Données gardées sur le serveur.
- Sans authentification, l'outil tourne uniquement sur la machine de l'imprimeur ou son réseau local, jamais exposé sur Internet.
- Montants dans la devise des réglages, au centime ; poids en grammes entiers ; durées en heures et minutes ; pourcentages entiers ; prix du kWh à 4 décimales.
- Dates dans le fuseau horaire des réglages ; un mois du tableau de bord est un mois calendaire.

## Hors périmètre

- L'authentification, pour l'instant (voir Contraintes).
- La TVA : prix et PDF hors taxes.
- Les pièces multicolores (plusieurs filaments pour une pièce).
- Le tranchage dans l'outil.
- La lecture des heures directement sur l'imprimante (Klipper ou autre).
- Les coûts liés au prix : cotisations sociales, frais de paiement, commissions.
- La livraison, l'emballage et les fournitures de pièce (inserts, aimants, peinture) ; la ligne « autres coûts » couvre un cas ponctuel.

## Critères d'acceptation

### Fichier tranché

- Importer un G-code d'OrcaSlicer remplit le filament (g), le temps d'impression, le matériau, l'imprimante, le nombre de copies et la miniature.
- Un fichier de plus de 50 Mo est refusé avec un message.
- Avec une bobine de densité différente de celle du profil, le poids est recalculé depuis le volume.
- La bobine est choisie seule quand matériau, marque et code couleur correspondent ; avec seulement le matériau et la marque, l'imprimeur choisit parmi ces bobines ou crée la bobine ; l'imprimante est reconnue par modèle.
- Sans bobine de ce matériau et de cette marque, « Créer la bobine » ouvre une fiche préremplie avec le matériau, la marque et le code couleur du G-code ; un nouveau G-code avec le même matériau, la même marque et le même code couleur la retrouve.
- Une bobine dont le stock ne suffit pas pour la quantité affiche une icône d'avertissement, dont le détail s'affiche au survol ou au toucher.
- La désignation et l'objet d'un nouveau devis sont préremplis avec le nom de la pièce lu dans le G-code.
- Les supports et les réglages d'impression (hauteur de couche, remplissage, parois) lus dans le G-code s'affichent.

### Réglages

- Modifier un champ sans cliquer sur « Enregistrer » ne change rien.
- « Enregistrer » sur un groupe n'enregistre que ce groupe et affiche une confirmation.
- Avec 280,50 € de frais fixes et 200 h par mois, l'outil affiche 1,40 € par heure d'impression.
- Un taux d'échec hors de 0 à 99 %, ou des mentions légales de plus de 2 000 caractères, sont refusés.
- Moins de 1 heure d'impression par mois est refusé.
- Un prix du kWh, un taux horaire, un consommable, un prix minimum ou un frais fixe négatif est refusé.
- Une validité hors de 1 à 365 jours, ou un délai hors de 0 à 365 jours ouvrés, est refusé.
- La devise choisie s'affiche sur tous les montants ; le fuseau horaire choisi décide du mois d'un devis au tableau de bord.
- Avec l'arrondi du temps, un plateau de 1 h 13 compte 2 h.

### Imprimante

- L'amortissement horaire et l'usure horaire s'affichent depuis les valeurs saisies.
- Une pièce d'usure ajoutée avec 444 h déjà faites sur 480 h affiche « 444 / 480 h » et une alerte de fin de vie.
- Après plusieurs remplacements, la durée de vie affichée est la moyenne réelle.
- Avec un filament de coefficient d'usure 5, la part d'usure de la buse est multipliée par 5.
- Une pièce d'usure qui a dépassé sa durée de vie est signalée à changer.
- Une imprimante archivée n'est plus proposée pour un nouveau devis.
- Un prix de pièce d'usure ou un préchauffage négatif, ou une durée de vie de 0 ou moins, est refusé.
- Un seuil d'alerte de bobine à 0 ou moins est refusé.
- Avec 2 plateaux et un préchauffage de 10 min, l'électricité compte 20 min de préchauffage en plus du temps d'impression.

### Bobine

- Le prix au kg = prix d'achat / poids net ; sans poids saisi, le poids net vaut 1 000 g.
- Une pesée recale le restant : poids pesé − poids de la bobine vide.
- Une pesée demande le poids de la bobine vide, prérempli avec la dernière valeur gardée et modifiable, et garde la valeur saisie pour la pesée suivante.
- Une ligne prend le prix au kg de la dernière bobine achetée de sa référence.
- Si le stock d'une référence ne suffit pas pour un devis, le devis le signale et reste utilisable.
- Une bobine sous son seuil d'alerte est signalée.
- Une bobine archivée disparaît du stock et peut être restaurée.
- La teinte choisie, dans la palette ou librement, s'affiche sur la carte de la bobine.
- Un nom de plus de 80 caractères, ou un prix ou un seuil à 0, est refusé.

### Client

- Un client sans société ni nom de contact est refusé.
- Un email au mauvais format est refusé.
- Un nom ou prénom de contact de moins de 2 ou de plus de 20 caractères est refusé ; une société de plus de 100 caractères aussi.
- Un client qui a des devis ne peut pas être supprimé, seulement archivé.
- Un client créé depuis un nouveau devis apparaît dans la liste des clients.
- Un client archivé disparaît des listes ; ses devis restent.

### Produit du catalogue

- Un produit sans nom est refusé.
- Une ligne créée depuis un produit reprend son G-code, ses minutes de main-d'œuvre et sa marge réelle.
- Un nouveau produit, comme une pièce ponctuelle, part des minutes préremplies, modifiables.
- Retirer un produit du catalogue l'archive ; il peut être restauré, et les devis qui l'utilisent ne changent pas.

### Ligne et devis

- Avec un coût de revient de 60 € et une marge réelle de 75 %, le prix de vente HT est 240 €.
- 10 pièces à 4 copies par plateau font 3 plateaux.
- Avec 10 € de filament, électricité et usure, et 10 % d'échec, les échecs ajoutent 1,11 €.
- Un total HT de 1 000 € avec 30 % d'acompte donne un acompte de 300 € et un solde de 700 €.
- La bobine, l'imprimante, les autres coûts et la quantité d'une ligne se modifient sur un brouillon, ainsi que la marge réelle d'une pièce ponctuelle ; une autre bobine, imprimante ou quantité recalcule la ligne avec les réglages du moment, une autre marge ne change que son prix, et l'alerte de stock suit la nouvelle quantité ; le client, l'objet et la validité du devis aussi. Les minutes de main-d'œuvre d'une pièce ponctuelle se saisissent sur un brouillon ; celles d'un produit s'affichent sans se saisir.
- Sur tablette et téléphone, le total HT, le bénéfice net, les avertissements et l'action principale restent visibles pendant le défilement du devis.
- Avec un poids de 20 g par pièce et 10 pièces, le filament compté est 200 g.
- Une marge réelle au-dessus de 95 %, ou une quantité hors de 1 à 999, est refusée.
- Une urgence, une remise ou un acompte hors de 0 à 100 % est refusé ; un nombre de minutes négatif ou non entier aussi.
- Un objet, un nom de produit, un modèle d'imprimante, ou un nom de pièce d'usure de plus de 80 caractères est refusé.
- Le coût de revient d'une ligne détaille filament, électricité, usure machine, échecs, consommables, frais fixes, main-d'œuvre par étape et autres coûts, selon les formules du domaine.
- L'urgence majore et la remise réduit le total ; sous le prix minimum, le total vaut le prix minimum.
- Le bénéfice net, la marge réelle, le temps passé et le gain horaire s'affichent pour chaque devis.
- Le premier devis créé le 9 décembre 2026 porte le numéro D-20261209-01, le suivant D-20261209-02.
- Un statut s'affiche en badge.

### Cycle de vie

- Après un changement de réglage, un brouillon affiche « Recalculer » ; ses prix ne changent qu'au clic.
- Modifier un devis envoyé le passe en annulé et crée un brouillon avec un nouveau numéro.
- Un devis envoyé dont la validité est dépassée passe en annulé et ne peut plus être marqué accepté.
- Les prix d'un devis accepté, refusé ou annulé ne changent plus.
- Seul un brouillon peut être supprimé.
- Marquer un devis envoyé accepté ou refusé change son badge ; accepté, il compte dans le chiffre d'affaires du mois de l'acceptation.

### Envoi

- Le PDF contient l'en-tête, le client, le numéro, les dates, les lignes, les ajustements, le total HT, l'acompte et le solde, les conditions et la zone « Bon pour accord ».
- Le PDF ne montre jamais le détail des coûts, la marge ni le bénéfice.
- L'email part de l'adresse d'envoi des réglages, avec le PDF joint et un objet et un message modifiables ; l'envoi passe le devis en envoyé.
- Un envoi qui échoue laisse le devis en brouillon et affiche une erreur.
- Sans email configuré, l'application démarre ; « Marquer envoyé » passe le brouillon en envoyé, avec sa date d'envoi et son en-tête figé, sans email.

### Impression

- Enregistrer une impression réussie ou ratée déduit son poids de la bobine ; une impression ratée s'ajoute au coût des impressions ratées du mois.
- Supprimer une impression rend son poids à la bobine.
- Les heures imprimées s'ajoutent à l'usage des pièces d'usure.

### Tableau de bord

- Le chiffre d'affaires d'un mois = total HT des devis acceptés ce mois-là ; un devis refusé ou annulé n'y compte pas.
- Chaque indicateur affiche sa valeur du mois et celle du mois précédent.
- Survoler ou toucher un mois du graphique affiche son chiffre d'affaires et son bénéfice net.
- Les devis à suivre et les alertes de l'atelier (bobines sous le seuil, pièces d'usure à changer) s'affichent.
- Sans données, le tableau de bord invite à créer un premier devis.
