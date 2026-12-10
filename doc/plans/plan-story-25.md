# Plan · Story 25 · Envoyer un devis par email

> **Historique** : ce plan décrit l’état de la story à son écriture (envoi SMTP seul, `saveSender`, `ensureSender`). L’envoi passe depuis par Resend quand `RESEND_API_KEY` est défini, sinon par SMTP (`src/lib/mailer.ts`) ; voir le code pour l’état actuel.

Issue #88. Branche `story-25`, depuis `dev`.

## Périmètre

- **Écran** : `/quotes/$number`, le dialogue « Envoyer au client » (« Envoyer le devis D-… »).
- **Entités** : aucune nouvelle ; le devis garde la date de son envoi (`quotes.sentAt`).
- **Ce qui existe** : le dialogue du prototype, à l’écran sur des valeurs préremplies, sans envoi (story 15) ; le contenu du PDF `quotePdf` et son rendu `renderQuotePdf` (story 24) ; l’email d’envoi et le nom de l’atelier dans les réglages (story 3) ; la garde « brouillon seulement » dans le repository et `QuoteNotDraft` (stories 17 et 19) ; la barre du bas qui garde l’action principale visible sous `lg` (story 15).
- **Ce qui manque** : l’envoi SMTP, sa configuration, le passage du devis en envoyé, l’erreur d’envoi, le formulaire du dialogue (validation, envoi, erreurs).
- **Hors périmètre** : « Renvoyer par email » sur un devis envoyé (voir Décisions) ; marquer accepté ou refusé (story 26).

## Tâches

### data

- `schema.ts` : colonne `quotes.sentAt` (timestamp avec fuseau, nulle tant que le devis n’est pas parti) ; migration générée.
- `quotes.repository.ts` : `markQuoteSent(id, sentAt)`, une seule requête, seulement sur un brouillon ; dit si le devis a changé. Son fake, et son test de contrat sur les deux.

### business

- `src/lib/mailer.ts` : le service Effect `Mailer` (`Context.Service`), son erreur `MailNotSent` (`Data.TaggedError`) et `mailerLayer`, l’implémentation nodemailer, configurée par `SMTP_URL` (`Config.Redacted`). Fourni dans `runtime.ts` avec la base. La cause d’un échec part dans le log du serveur.
- `src/lib/mailer.fake.ts` : le faux mailer des tests (messages gardés en mémoire, échec à la demande).
- `quote-email.validator.ts` : objet et message de l’email (Effect Schema), partagés par le dialogue et la server function.
- `quote-email.service.ts` (nouveau fichier, pour ne pas toucher `quotes.service.ts`) : `sendQuote(number, email)` vérifie le brouillon, l’adresse d’envoi, rend le PDF, envoie, puis passe le devis en envoyé ; `MissingSenderEmail`.
- `quote-email.functions.ts` : `sendQuoteFn` (POST).
- `labels.ts` : libellés de `MailNotSent` et `MissingSenderEmail`.

### ui

- `quote-detail-dialogs.tsx` : `EmailDialog` devient un formulaire : « À » en lecture seule, objet et message préremplis et modifiables, vérifiés avant l’envoi ; succès → toast « Devis envoyé à … », dialogue fermé ; erreur → toast du libellé, dialogue ouvert pour réessayer ; puis `router.invalidate()`.
- `quote-detail-screen.tsx`, `$number.tsx` : la prop `sendQuote`.

### Outillage

- `compose.yml` : service `mailpit` (`axllent/mailpit`, SMTP 1025, interface et API 8025).
- `.env.example` : `SMTP_URL=smtp://localhost:1025`.
- `playwright.config.ts` : `SMTP_URL` donné aux deux webServers.
- `.github/workflows/ci.yml` : service Mailpit dans le job e2e.

## Critères et tests

| Critère                                                                                             | Tests                                                                                                                                                                                                                                                                                                                                                                                                      | Couche                    |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| C1 · L’objet et le message sont préremplis et modifiables                                           | « sends the prefilled subject and message, as edited, to the client of the quote » (jsdom) ; spec e2e : valeurs préremplies lues, puis modifiées avant l’envoi                                                                                                                                                                                                                                             | jsdom, e2e                |
| C2 · L’email vient de l’adresse d’envoi des réglages avec le PDF joint, et le devis passe en envoyé | `sendQuote` : expéditeur, destinataire, objet, message, PDF joint ; devis envoyé à l’heure de l’envoi ; sans nom d’atelier (service) ; `markQuoteSent` réel et fake (contrat) ; le dialogue envoie et le badge passe à envoyé (jsdom) ; spec e2e : message reçu par Mailpit (expéditeur, destinataire, objet, `D-….pdf` en `application/pdf`, commençant par `%PDF-`), badge « Envoyé » après rechargement | service, data, jsdom, e2e |
| C3 · Un envoi qui échoue laisse le brouillon, affiche une erreur, et se réessaie                    | `sendQuote` : `MailNotSent`, brouillon gardé, puis succès au nouvel essai ; sans adresse d’envoi, `MissingSenderEmail` ; un devis qui n’est plus un brouillon, avant ou pendant l’envoi, `QuoteNotDraft` (service) ; le dialogue reste ouvert avec le libellé, puis l’envoi repart (jsdom) ; libellés (unitaire)                                                                                           | service, jsdom, unitaire  |
| C4 · Sur tablette et téléphone, « Envoyer au client » reste visible                                 | Déjà couvert depuis la story 15 : « sums the quote up in a bar with its main action, without warning » (jsdom) et `e2e/responsive.spec.ts`. Aucun nouveau test : il passerait avant le code.                                                                                                                                                                                                               | jsdom, e2e                |

Validation de l’email : `checkQuoteEmail` et `sendQuoteValidator` (unitaire) ; un objet ou un message vide refusé avant l’envoi (jsdom).

e2e : `e2e/quotes-send.spec.ts`, en série, noms uniques par exécution (`Date.now()`) : il enregistre une adresse d’envoi propre à l’exécution, crée son devis avec `createDraftQuote`, l’envoie avec un objet qui contient l’exécution, puis ne lit dans Mailpit que ce message (`e2e/mailpit.ts`, module partagé).

## Décisions

Points mineurs tranchés par l’agent (validation déléguée), à partir de `INTENT.md`, du prototype et de l’existant :

1. **Bibliothèque** : `nodemailer` 10.6.4. Vérifiée le 9 déc. 2026 : dernière version 10.6.5 publiée le 8 déc. 2026, 10.6.4 le 6 déc. ; dépôt `nodemailer/nodemailer` actif (commits du jour, non archivé) ; `engines.node >= 20` (le projet tourne sur Node 26) ; exports ESM et CJS, types fournis par le paquet (`dist/cjs/nodemailer.d.ts`) : pas de `@types/nodemailer`. La 10.6.4 plutôt que la 10.6.5 : la 10.6.5 a moins d’un jour, et pnpm l’aurait ajoutée à `minimumReleaseAgeExclude` ; on garde la règle d’âge minimal.
2. **Configuration** : `SMTP_URL`, lue par `Config.Redacted` comme `DATABASE_URL`. Sans elle, le runtime ne démarre pas (fail closed, règle `security`). Documentée dans `.env.example` ; en local et en e2e, `smtp://localhost:1025` (Mailpit).
3. **Mailpit** : image officielle `axllent/mailpit` (doc vérifiée : SMTP 1025, interface et API 8025), dans `compose.yml` (lancé par `vp run db:up`) et en service du job e2e de la CI. La spec lit les messages par `GET /api/v1/search`, `/api/v1/message/{ID}` et `/part/{PartID}`.
4. **`Mailer` dans `src/lib/`**, à côté du rendu PDF : un service technique, pas un repository (la règle `data` interdit `Context.Service` dans `src/data`). Son fake `src/lib/mailer.fake.ts`, fourni par une `Layer`, comme le `Database` factice des tests.
5. **Erreurs** : `MailNotSent` (l’email n’est pas parti, la cause reste dans le log) et `MissingSenderEmail` (aucune adresse d’envoi dans les réglages) sont des erreurs que l’imprimeur peut corriger, donc des `Data.TaggedError` avec leur libellé. Un numéro inconnu reste un défaut.
6. **Ordre** : brouillon vérifié, adresse d’envoi vérifiée, PDF rendu, email envoyé, puis seulement le devis passe en envoyé, dans une requête qui revérifie le brouillon. Un devis sorti des brouillons pendant l’envoi est gardé tel quel (`QuoteNotDraft`).
7. **Expéditeur** : l’email d’envoi des réglages, avec le nom de l’atelier comme nom affiché quand il est saisi.
8. **Destinataire** : l’email du client du devis, affiché en lecture seule dans « À » ; le serveur le reprend du client, jamais du formulaire. Pour en changer, on modifie le client.
9. **Longueurs** : `INTENT.md` n’en donne pas pour l’email. Objet obligatoire, 200 caractères au plus (il reprend l’objet du devis, 80, après son numéro) ; message obligatoire, 2 000 caractères au plus (comme les mentions légales). Pas de table : le schéma part d’Effect Schema seul.
10. **Textes préremplis et toast** : ceux du prototype (« Devis D-… : <objet> », « Bonjour, … Bien à vous, », « Devis envoyé à <email>. »). Le dialogue est prérempli à nouveau quand l’objet ou la validité du devis changent.
11. **Date d’envoi** : `quotes.sentAt` gardée dès maintenant, à l’heure du serveur ; les stories du suivi (tableau de bord, « envoyé le ») la liront.
12. **« Renvoyer par email »** sur un devis envoyé ouvre le même dialogue, mais l’envoi d’un devis qui n’est plus un brouillon est refusé avec le libellé de `QuoteNotDraft` : le renvoi n’est dans aucun critère, il reste à décider (voir le rapport).
