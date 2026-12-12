# ADR 001 — PostgreSQL comme base de données

- Status: accepted
- Date: 2026-12-09
- Scope: framing

## Context

Début du projet : l'application doit garder ses données (atelier, imprimantes, filaments, devis) dans une base relationnelle.

## Decision

PostgreSQL, accédé avec Drizzle.

## Considered options

- Aucune autre option évaluée : PostgreSQL est le choix par défaut, la base que j'utilise le plus souvent.

## Consequences

- Pour : base connue et maîtrisée, bien supportée par Drizzle, proposée par la plupart des hébergeurs.
- Contre : il faut un serveur Postgres, donc Docker (`compose.yml`) en local et pour les tests, plus lourd qu'une base fichier comme SQLite.
