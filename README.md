# print-quote

Outil interne de devis pour l'impression 3D : calcul du devis à partir des fichiers G-code et suivi jusqu'à l'acceptation.

## Commandes

```bash
pnpm install
cp .env.example .env.local
vp dev
vp check
vp test
vp run test:e2e
vp build
```

## Lancer en dev

1. Copier `.env.example` en `.env.local` et y mettre les vraies valeurs (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `TEST_DATABASE_URL`) ; pour envoyer les emails en dev, `SMTP_URL=smtp://localhost:1025` (Mailpit).
2. `vp run db:up` : démarre PostgreSQL et Mailpit (`compose.yml`).
3. `vp run db:migrate` : applique les migrations.
4. `vp run db:reset` : vide toutes les tables de la base `DATABASE_URL` (le schéma et les migrations restent), puis la remplit avec les données de dev : réglages, clients, imprimantes, bobines, produits, devis dans chaque statut sur les 12 derniers mois, impressions. Les dates suivent le jour du lancement. Refuse de tourner sur la base de test (`TEST_DATABASE_URL`). `vp run db:empty` la vide seulement, sans la remplir, avec la même protection.
5. `vp dev` : l'application sur http://localhost:3000.

Les emails envoyés en dev arrivent dans Mailpit : http://localhost:8025.

L'envoi des devis par email est facultatif : `SMTP_URL` et `RESEND_API_KEY` sont toutes deux facultatives. `RESEND_API_KEY` sert en production, `SMTP_URL` en dev, en e2e et en CI (Mailpit de `compose.yml`) ; Resend l'emporte quand les deux sont définies. Sans aucune des deux, l'application démarre sans email, et « Envoyer au client » devient « Marquer envoyé » : l'imprimeur télécharge le PDF et l'envoie lui-même. `EMAIL_ENABLED=false` coupe l'envoi même quand l'une des deux est définie, en dev aussi.

### Un G-code pour essayer

`exemple.gcode`, à la racine, est un vrai plateau exporté d'OrcaSlicer 2.4.2 (9,7 Mo) : une pièce « 1-barrel-short » en ABS Artillery, 16,65 g, 1 h 13 min, sur une Voron 2.4 350. Déposez-le dans la zone « Déposez le G-code exporté d’OrcaSlicer » de la page « Nouveau devis » (ou dans le formulaire d’un produit) pour voir ce que l'outil en lit : filament, temps, matériau, imprimante, réglages d'impression et miniature. Seuls ses commentaires sont envoyés au serveur (0,44 Mo).

## Déployer

L'application est un serveur Node : `vp build` produit `.output/`, que Nitro démarre avec `node .output/server/index.mjs`.

Elle n'a pas d'authentification : voir la dernière case de « Avant la première mise en production ».

### Ce qu'il faut

| Besoin                                                                      | Pour quoi                                                   | Obligatoire                        |
| --------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------- |
| Un hébergeur Node 26 (VPS, Railway, Render, Fly.io…)                        | faire tourner `.output/server/index.mjs`                    | oui                                |
| Une base PostgreSQL 17 hébergée (Neon, Supabase, Railway…), ou celle du VPS | les données de l'application                                | oui                                |
| Un certificat HTTPS                                                         | chiffrer l'accès ; la plupart des hébergeurs le fournissent | oui                                |
| Un compte [Resend](https://resend.com) et un domaine vérifié chez lui       | envoyer les devis par email                                 | non : sans lui, « Marquer envoyé » |

### Variables d'environnement

| Variable         | Rôle                                                                                                                       | Obligatoire                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `DATABASE_URL`   | connexion PostgreSQL, `postgres://utilisateur:mot-de-passe@hôte:5432/base`                                                 | oui : sans elle, le serveur démarre mais toute page qui lit la base échoue |
| `RESEND_API_KEY` | clé API Resend : les devis partent par email depuis l'adresse d'envoi des réglages, qui doit appartenir au domaine vérifié | non                                                                        |
| `SMTP_URL`       | serveur SMTP, pour le dev, l'e2e et la CI (Mailpit) ; Resend l'emporte quand les deux sont définies                        | non, à ne pas définir en production                                        |
| `EMAIL_ENABLED`  | `false` coupe l'envoi par email même avec `RESEND_API_KEY` ou `SMTP_URL` : « Marquer envoyé »                              | non, `true` par défaut ; une autre valeur qu'un booléen arrête le serveur  |
| `PORT`           | port d'écoute du serveur (`NITRO_PORT` aussi accepté)                                                                      | non, 3000 par défaut                                                       |
| `HOST`           | adresse d'écoute (`NITRO_HOST` aussi accepté)                                                                              | non                                                                        |

Les variables de dev (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `TEST_DATABASE_URL`) ne servent pas en production. Aucune clé ne va dans le repository : elles se mettent dans les variables de l'hébergeur.

### Étapes

1. `pnpm install`, puis `vp build`.
2. `DATABASE_URL=<base de production> vp run db:migrate` : applique les migrations, avant chaque démarrage d'une nouvelle version.
3. `node .output/server/index.mjs`, avec les variables ci-dessus.
4. Ouvrir l'application, puis remplir les réglages : en-tête du PDF (nom, adresse, SIRET, adresse d'envoi, logo), coûts et valeurs par défaut des devis.

### Base en ligne de la vitrine (Neon)

`vp run db:reset` et `vp run db:empty` refusent toute base qui n'est pas locale. Pour la base en ligne, les commandes `:online` lisent `.env` (jamais versionné ; modèle en bas de `.env.example`) :

```
DATABASE_URL=postgres://…@ep-….neon.tech/neondb?sslmode=require
ALLOW_REMOTE_RESET=ep-….neon.tech
```

- `DATABASE_URL` : l'URL directe de la base Neon (pas celle qui contient `-pooler`), avec `sslmode=require`.
- `ALLOW_REMOTE_RESET` : l'hôte de cette même URL, recopié ; majuscules et espaces autour sont ignorés. Sans lui, ou avec un autre hôte, le reset et le vidage refusent : aucune base en ligne n'est vidée par erreur.

⚠️ Une `DATABASE_URL` déjà exportée dans le shell l'emporte sur `.env` (`--env-file` n'écrase pas une variable existante) : `unset DATABASE_URL` avant de lancer les commandes `:online`, sinon elles visent cette base-là.

Puis :

1. `vp run db:migrate:online` : applique les migrations.
2. `vp run db:reset:online` : vide la base et la remplit avec les données de démo ; `vp run db:empty:online` la vide seulement.

En dev, `.env` est lu aussi, mais `.env.local` l'emporte pour chaque variable qu'il définit : `vp dev` reste sur la base locale.

### Avant la première mise en production

- [x] En-têtes de sécurité HTTP (#230) : posés sur chaque réponse par le middleware global de `src/start.ts` (`src/lib/security-headers.ts`), CSP stricte avec un nonce par requête en production.
- [ ] Audit de sécurité avec l'agent `security-auditor`, avant le merge `dev` → `main`.
- [ ] Note A ou mieux sur [Mozilla HTTP Observatory](https://developer.mozilla.org/en-US/observatory), sur l'adresse déployée.
- [ ] **Pas d'authentification** : `INTENT.md` (Contraintes) veut que l'outil tourne sur la machine de l'imprimeur ou son réseau local, jamais exposé sur Internet. Un déploiement public demande d'abord d'ajouter l'authentification (une décision produit, à inscrire dans `INTENT.md`), ou de garder l'adresse derrière un accès privé (VPN, réseau local, accès restreint de l'hébergeur).

## Visuals

| Canvas                                                          | Lien                                                        |
| --------------------------------------------------------------- | ----------------------------------------------------------- |
| Design system (Plateau PEI, et les autres directions explorées) | [Canvas](https://claude.ai/artifact/3eqF2cAz4B9VtX9DP62XJ2) |
| Prototype (toute l'application, validé)                         | [Canvas](https://claude.ai/artifact/7ajhdn4TXqTogWDsDjfb6h) |

Les fichiers `doc/visuals/**/*.dc.html` sont des exports de canvas Claude. Ils chargent `./support.js`, fourni par le runtime du canvas et absent du repository : ils ne s'ouvrent pas seuls hors de ce runtime. Pour les voir, utiliser les liens Canvas ci-dessus.

## Circuit de PR

Toute PR vers `dev` passe par trois étapes, puis merge toute seule :

1. **CI** (`.github/workflows/ci.yml`) : le job `check` lance `vp check` et `vp test --coverage`, le job `e2e` lance `vp run test:e2e`, avec `e2e/responsive.spec.ts` (chaque route à 8 largeurs, environ 80 tests) limité aux écrans que la PR touche : un dossier de `src/routes/` vérifie sa route ; une partie partagée (`src/components/`, `src/routes/-components/`, `__root.tsx`, `src/lib/`, `src/styles.css`, la spec ou ses helpers) les vérifie toutes ; aucun écran touché, aucune. Une PR qui ne touche que des documents (`*.md` à n'importe quelle profondeur, `doc/`, `docs/`) ou `.claude/` saute ces deux jobs : ils passent au vert sans tourner. `.github/` compte comme du code.
2. **Review** : la tâche cloud `print-quote-review-pr` applique le skill `review-pr`. Quand la review est bonne, elle signe d'un commentaire `review-agent: success <sha>`. Le workflow `review-signoff` transforme ce commentaire en status `review-agent`.
3. **Auto-merge** : une fois `check`, `e2e` et `review-agent` au vert, la PR merge dans `dev`.

`main` ne reçoit que le merge de `dev`, fait à la main.

Les issues `bug` et `review` déclenchent la tâche `print-quote-fix-issue` (skill `fix-issue`), qui ouvre une PR vers `dev`. Dependabot ouvre ses PR chaque semaine (`.github/dependabot.yml`), et elles suivent le même circuit.

Réglages requis sur le repository (le « merge toute seule » en dépend) :

- sur la branch `dev`, les checks `check`, `e2e` et `review-agent` sont obligatoires avant merge ;
- l'auto-merge est activé sur le repository.

Prérequis : GitHub connecté au compte Claude (`/web-setup`), et la Claude GitHub App installée sur ce repository.

Désactiver une tâche : sur claude.ai, Code, Routines, choisir la tâche, puis la désactiver ou retirer ses triggers.
