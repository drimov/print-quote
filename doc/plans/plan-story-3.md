# Plan · Story 3 · Régler l'entreprise et les valeurs par défaut d'un devis

Issue #66. Branche `story-3`, depuis `dev` (stories 1, 2, 4, 8 et 11 fusionnées).

## Périmètre

- **Écran** : `/settings`, trois groupes, chacun avec son bouton « Enregistrer » :
  - « En-tête du devis PDF » : nom, adresse, SIRET, email d'envoi, téléphone, logo (libellés au-dessus des champs, comme le prototype) ;
  - « Devise et fuseau horaire » : deux listes, la liste complète des devises et celle des fuseaux ;
  - « Par défaut sur un nouveau devis » : prix minimum, acompte, validité, délai de réalisation, mentions légales du PDF.
- **Entité créée** : aucune. Les colonnes s'ajoutent à la ligne unique `settings` (stories 1 et 2).
- **Ce qui existe** : la table `settings`, son repository, son fake et son contrat, le service, le validateur, les server functions ; le panneau générique `SettingsGroupPanel` (champs numériques). Les trois groupes s'affichent sur leurs fixtures. `src/lib/format.ts` formate les montants en euro en dur.
- **Ce qui manque** : les colonnes, la lecture et l'enregistrement des trois groupes, leur validation, les formulaires, et les montants dans la devise enregistrée.
- **Hors périmètre** : l'usage de ces valeurs dans un devis (stories des devis), le fuseau dans les dates (tableau de bord), le PDF ; l'upload d'un fichier de logo (voir « Points ouverts ») ; la correction de l'issue #125.

## Tâches

### data

- `src/data/schema.ts`, colonnes nullables (`null` = jamais enregistré) :
  - en-tête : `companyName`, `companyAddress`, `companySiret`, `senderEmail`, `companyPhone`, `companyLogo` (texte) ;
  - par défaut : `minimumPriceCents`, `depositPercent`, `validityDays`, `leadTimeBusinessDays` (entiers), `legalNotice` (texte) ;
  - `currency` (code ISO 4217) et `timeZone` (identifiant IANA).
- `src/data/settings.repository.ts` : `getQuoteSettings` lit les colonnes des trois groupes ; `saveQuoteHeader`, `saveQuoteDefaults`, `saveCurrencyAndTimeZone` n'écrivent que leurs colonnes.
- Le fake, mêmes signatures. Le contrat (réel et fake) : lecture avant tout enregistrement, aller-retour de chaque groupe, et aucun groupe ne touche les colonnes des autres (frais fixes et coûts de production compris, et inversement).
- La migration par `vp run db:generate`. Le seed reprend les valeurs du prototype.

### business

- `src/services/settings.service.ts` :
  - `getQuoteSettings` rend les trois groupes prêts à afficher : champs jamais saisis vides, validité 30 jours, devise `EUR`, fuseau `Europe/Paris`, plus les listes complètes des devises et des fuseaux ;
  - `currencyOptions` : `Intl.supportedValuesOf("currency")`, libellé « Nom (symbole) » en français (`Intl.DisplayNames`), trié par libellé ; `timeZoneOptions` : `Intl.supportedValuesOf("timeZone")` ;
  - `getCurrency` : la devise enregistrée, euro sinon ;
  - les trois fonctions d'enregistrement.
- `src/services/settings.validator.ts` : un schéma par groupe, depuis `createUpdateSchema(settings)` :
  - prix minimum 0 ou plus ; acompte entier de 0 à 100 % ; validité entière de 1 à 365 jours ; délai entier de 0 à 365 jours ouvrés ; mentions légales 2 000 caractères au plus, facultatives ;
  - en-tête : tous facultatifs ; nom 100 caractères au plus, adresse 200, SIRET 14 chiffres, email au format email et 254 caractères au plus, téléphone 20, logo 200 ;
  - devise dans la liste des devises, fuseau dans la liste des fuseaux.
- `src/services/settings.functions.ts` : `getQuoteSettingsFn`, `getCurrencyFn` (GET), une server function POST par groupe.

### ui

- `src/lib/format.ts` : montants, taux horaires et prix du kWh dans une devise passée en paramètre (euro par défaut), toujours au centime ; la saisie accepte le symbole de cette devise ; jours et jours ouvrés.
- `src/routes/-components/currency.tsx` : un contexte React qui porte la devise enregistrée, `useCurrency()`.
- `src/routes/__root.tsx` : un `loader` charge la devise (`getCurrencyFn`) et la donne au contexte ; `router.invalidate()` après un enregistrement la recharge.
- Les écrans qui affichent des montants (réglages, imprimantes, bobines, formulaire de bobine, clients) formatent et lisent avec `useCurrency()`.
- `/settings` : le `loader` charge `getQuoteSettingsFn` ; `settings.fixtures.ts` est supprimé (l'introduction passe dans l'écran). Les trois groupes passent par `SettingsGroupPanel`, étendu aux champs texte, texte long (mentions légales) et liste, et aux libellés au-dessus des champs.

## Critères et tests

| Critère                                                                            | Tests                                                                                                                                                                                                                                                                                                                                                                                  | Couche               |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| C1 · Validité hors de 1 à 365 jours, ou délai hors de 0 à 365 jours ouvrés, refusé | Le schéma accepte 1 et 365 jours, 0 et 365 jours ouvrés, refuse 0 et 366 jours, −1 et 366 jours ouvrés (unitaire) ; l'écran affiche l'erreur sous la validité et n'envoie rien (jsdom) ; une validité enregistrée est gardée au rechargement (e2e)                                                                                                                                     | unitaire, jsdom, e2e |
| C2 · Mentions légales de plus de 2 000 caractères refusées                         | Le schéma accepte 2 000 caractères, refuse 2 001 (unitaire) ; l'écran affiche l'erreur et n'envoie rien (jsdom)                                                                                                                                                                                                                                                                        | unitaire, jsdom      |
| C3 · Prix minimum négatif refusé                                                   | Le schéma accepte 0, refuse −1 (unitaire) ; l'écran affiche l'erreur et n'envoie rien (jsdom)                                                                                                                                                                                                                                                                                          | unitaire, jsdom      |
| C4 · Sans choix, euro et Europe/Paris, choisis dans la liste complète              | Le service rend `EUR`, `Europe/Paris` et la validité 30 jours sans enregistrement, et autant d'options que `Intl.supportedValuesOf` (unitaire) ; l'écran affiche « Euro (€) » et « Europe/Paris » (jsdom) ; le schéma refuse une devise ou un fuseau inconnu (unitaire) ; à l'ouverture, « Euro (€) » et « Europe/Paris » s'affichent, puis un autre fuseau enregistré est gardé (e2e) | unitaire, jsdom, e2e |
| C5 · Une autre devise enregistrée s'affiche sur les montants                       | `formatCents`, `formatRate`, `formatKwhPrice` en CHF, `parseCents` avec le symbole (unitaire) ; `getCurrency` rend la devise enregistrée (unitaire) ; les réglages et les imprimantes affichent leurs montants en CHF sous le contexte CHF (jsdom)                                                                                                                                     | unitaire, jsdom      |
| Un groupe enregistré ne touche pas les colonnes des autres                         | Contrat, réel et fake                                                                                                                                                                                                                                                                                                                                                                  | contrat              |

Un fichier e2e : `e2e/settings-quote-defaults.spec.ts`. La spec écrit dans `settings`, déjà vidée par `e2e/global-setup.ts`.

## Décisions

1. **Devise sur les écrans** : la devise est chargée une fois par le `loader` de la route racine et portée par un contexte React (`useCurrency`) ; les fonctions de `format.ts` prennent la devise en paramètre (euro par défaut). Aucune logique métier dans l'UI : le contexte ne fait que transmettre le code. `router.invalidate()` après l'enregistrement recharge la racine, donc la nouvelle devise s'applique tout de suite.
2. **Montants au centime dans toute devise** : 2 décimales forcées (`INTENT.md` : « au centime »), même pour une devise sans centimes comme le yen. Le prix du kWh garde ses 4 décimales.
3. **Libellé d'une devise** : « Nom (symbole) » comme le prototype (« Euro (€) »), nom de `Intl.DisplayNames` en français avec une majuscule, symbole de `Intl.NumberFormat("fr-FR")` ; trié par libellé. Un fuseau s'affiche par son identifiant IANA, comme le prototype.
4. **Valeurs jamais enregistrées** : champs vides, sauf validité 30 jours (`INTENT.md`), devise euro et fuseau Europe/Paris.
5. **En-tête** : `INTENT.md` ne fixe aucun critère ; tous les champs sont facultatifs (un devis peut se préparer avant l'en-tête complet). Longueurs maximales (règle sécurité) reprises de l'existant ou des standards : nom 100 (comme la société d'un client), adresse 200 (comme celle d'un client), email au format HTML et 254 (comme le client, RFC 5321), SIRET 14 chiffres (format officiel, espaces acceptés), téléphone 20 (E.164 : 15 chiffres plus séparateurs), logo 200.
6. **Logo** : l'upload d'un fichier demande un stockage de fichiers, décision d'infrastructure sans indice dans `INTENT.md` : le champ reste un texte (nom ou adresse du fichier) jusqu'à cette décision (voir « Points ouverts »).
7. **Acompte** : entier de 0 à 100 % (`INTENT.md`, Devis : « acompte va de 0 à 100 % » ; pourcentages entiers).
8. **Mentions légales** : facultatives ; vides, elles sont enregistrées `null`.
9. **Panneau** : les trois groupes réutilisent `SettingsGroupPanel`, étendu aux champs texte, texte long et liste, plutôt que trois nouveaux panneaux (issue #125, duplication).
10. **C5 en e2e** : non couvert. Les specs e2e tournent en parallèle (`fullyParallel`) sur la même ligne `settings` ; enregistrer une autre devise ferait échouer les specs qui attendent « € ». C5 est prouvé en unitaire et en jsdom ; le chargement par la racine est vu par l'e2e du fuseau et de la validité (même chemin `loader` → server function).
11. **Exemples de saisie** : les placeholders et messages d'exemple (« par exemple 1 200 € ») des imprimantes et des bobines restent en euro : ce ne sont pas des montants affichés. Les écrans encore sur fixtures (tableau de bord, devis, produits) passeront par `format.ts` avec leur story.

## Points ouverts

- **Logo en fichier** : faut-il un upload (stockage local sur le serveur, base, ou service externe) ? En attendant, champ texte.
