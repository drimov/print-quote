# ADR 001 — PostgreSQL comme base de données

- Statut : acceptée
- Date : 2026-12-09
- Portée : cadrage

## Contexte

Début du projet : l'application doit garder ses données (atelier, imprimantes, filaments, devis) dans une base relationnelle.

## Décision

PostgreSQL, accédé avec Drizzle.

## Options envisagées

- Aucune autre option évaluée : PostgreSQL est le choix par défaut, la base que j'utilise le plus souvent.

## Conséquences

- Pour : base connue et maîtrisée, bien supportée par Drizzle, proposée par la plupart des hébergeurs.
- Contre : il faut un serveur Postgres, donc Docker (`compose.yml`) en local et pour les tests, plus lourd qu'une base fichier comme SQLite.
