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

1. Copier `.env.example` en `.env.local` et y mettre les vraies valeurs (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `TEST_DATABASE_URL`).
2. `vp run db:up` : démarre PostgreSQL et Mailpit (`compose.yml`).
3. `vp run db:migrate` : applique les migrations.
4. `vp run db:reset` : vide toutes les tables de la base `DATABASE_URL` (le schéma et les migrations restent), puis la remplit avec les données de dev : réglages, clients, imprimantes, bobines, produits, devis dans chaque statut sur les 12 derniers mois, impressions. Les dates suivent le jour du lancement. Refuse de tourner sur la base de test (`TEST_DATABASE_URL`).
5. `vp dev` : l'application sur http://localhost:3000.

Les emails envoyés en dev arrivent dans Mailpit : http://localhost:8025.

L'envoi des devis par email est facultatif : `SMTP_URL` et `RESEND_API_KEY` sont toutes deux facultatives. `RESEND_API_KEY` sert en production, `SMTP_URL` en dev, en e2e et en CI (Mailpit de `compose.yml`) ; Resend l'emporte quand les deux sont définies. Sans aucune des deux, l'application démarre sans email, et « Envoyer au client » devient « Marquer envoyé » : l'imprimeur télécharge le PDF et l'envoie lui-même.

## Visuals

| Canvas                                                          | Lien                                                        |
| --------------------------------------------------------------- | ----------------------------------------------------------- |
| Design system (Plateau PEI, et les autres directions explorées) | [Canvas](https://claude.ai/artifact/3eqF2cAz4B9VtX9DP62XJ2) |
| Prototype (toute l'application, validé)                         | [Canvas](https://claude.ai/artifact/7ajhdn4TXqTogWDsDjfb6h) |

Les fichiers `doc/visuals/**/*.dc.html` sont des exports de canvas Claude. Ils chargent `./support.js`, fourni par le runtime du canvas et absent du repository : ils ne s'ouvrent pas seuls hors de ce runtime. Pour les voir, utiliser les liens Canvas ci-dessus.

## Circuit de PR

Toute PR vers `dev` passe par trois étapes, puis merge toute seule :

1. **CI** (`.github/workflows/ci.yml`) : le job `check` lance `vp check` et `vp test`, le job `e2e` lance `vp run test:e2e`.
2. **Review** : la tâche cloud `print-quote-review-pr` applique le skill `review-pr`. Quand la review est bonne, elle signe d'un commentaire `review-agent: success <sha>`. Le workflow `review-signoff` transforme ce commentaire en status `review-agent`.
3. **Auto-merge** : une fois `check`, `e2e` et `review-agent` au vert, la PR merge dans `dev`.

`main` ne reçoit que le merge de `dev`, fait à la main.

Les issues `bug` et `review` déclenchent la tâche `print-quote-fix-issue` (skill `fix-issue`), qui ouvre une PR vers `dev`. Dependabot ouvre ses PR chaque semaine (`.github/dependabot.yml`), et elles suivent le même circuit.

Réglages requis sur le repository (le « merge toute seule » en dépend) :

- sur la branch `dev`, les checks `check`, `e2e` et `review-agent` sont obligatoires avant merge ;
- l'auto-merge est activé sur le repository.

Prérequis : GitHub connecté au compte Claude (`/web-setup`), et la Claude GitHub App installée sur ce repository.

Désactiver une tâche : sur claude.ai, Code, Routines, choisir la tâche, puis la désactiver ou retirer ses triggers.
