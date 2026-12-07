---
name: write-intent
description: Writes or updates INTENT.md, the product spec, from the validated prototype - product, domain, vocabulary, constraints, out of scope, acceptance criteria. Use when the user types "/write-intent", or when a prototype change must be written down.
---

# write-intent · the product spec

`INTENT.md` is the single source of the domain rules and acceptance criteria. It says what the product does, never how it is built: no stack, no file, no screen layout.

## 1. Start from what exists

- `INTENT.md`: its Product section and the decisions written while prototyping.
- The validated prototype (following the `design-canvases` rule): deduce the features from it.
- Update of a spec: change only what the prototype changed.

## 2. Ask what the prototype does not show

A recommendation for each question:

- fields: required or optional, minimum and maximum (length, value, number of items), format, allowed values, which ones can be edited later;
- numbers with a unit (amount, duration, quantity): which unit, rounding and display — the user points them out, never assumed;
- what happens after an action, the next day, on delete or archive;
- dates and time zones, duplicates, empty states;
- configuration options (e.g. authentication on or off) and constraints (users, devices, data persistence).

## 3. Write INTENT.md

- `# Intent · <product>`
- `## Product`: who it is for in one or two lines, then "Its purpose is to help users:" and one bullet per feature.
- `## Domain`: one `###` per entity, state or view, in plain words. Fields as "first name, last name (required, 2 to 50 characters); company (optional, up to 100 characters)". Every rule stated once.
- `## Vocabulary`: a table, each product term and its name in the code (`| Follow-up | followUp |`).
- `## Constraints`: users, usage, devices, data persistence.
- `## Out of Scope`: what the product does not do, and what is planned for later.
- `## Acceptance Criteria`: one bullet per observable behavior, testable as is.
- Short sentences.

## 4. Validate

1. Flag any contradiction, any rule without a criterion, any criterion without a rule, and any gap with the prototype.
2. ⏸ STOP: the user reviews `INTENT.md`; iterate, then ask whether everything is covered. A rule changed here that shows on screen is changed on the prototype too.
3. Update of a spec: list what it changes for the screens and the stories.

## Verify

- Every feature of the prototype has its rule and its criterion; every field has its criteria; every domain term has its name in the code.

## Never

- Invent a criterion: ask for it.
