---
paths:
  - "src/data/**"
---

# Data layer

- One operation = one function exported at the top level of the file. No `Context.Service` class, no object grouping them, no `make…` factory.
- The database is accessed through Drizzle ORM, unless the user decides otherwise. It comes from the Effect v4 `Database` [service](https://effect.website/docs/v4/requirements-management/services) defined in `src/data/database.ts` (`yield* Database`), provided once in `runtime.ts`.
- Each repository has its fake `<x>.repository.fake.ts`: same names, each export typed `typeof Real.<fn>`. A contract test runs against both the real one and the fake.
- A write across several tables happens here, in a transaction, never in the service.
- Migrations only generated (`vp run db:generate`), never edited by hand.

## How to check

- Real and fake behave alike: `vp test` → the repository's contract test, run against both (needs a migrated test database: `vp run db:migrate`).
- The fake keeps the real signatures: `vp check` → each export typed `typeof Real.<fn>`.
- In review: one top-level function per operation; a write across tables in a transaction; no migration edited by hand; every repository has its fake and its contract test.
