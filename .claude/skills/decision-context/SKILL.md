---
name: decision-context
description: Reads and writes the project's architecture decisions (ADR) in docs/decisions/. Use before proposing an architecture, library or structure choice, and as soon as a decision is made with options set aside.
---

# decision-context · the project's decisions

Architecture decisions live in `docs/decisions/`, one file per decision, committed with the code. MADR format, the one Zero to Prod uses.

## Before acting

1. List `docs/decisions/` and read the ADRs that touch your task.
2. Don't propose an option an "accepted" ADR rejected. If it looks better to you, say so and ask first.
3. Two "accepted" ADRs contradict each other: flag it, don't settle it alone.

## Writing an ADR

When a structuring choice is made (architecture, library, structure, process) and options were set aside.

File: `docs/decisions/NNN-<slug>.md`, the number after the last one, on three digits:

```markdown
# ADR <number> — <title>

- Status: accepted | superseded by <ADR number>
- Date: <YYYY-MM-DD>
- Scope: framing | story <id>

## Context
The problem and the constraints at the time.

## Decision
What is chosen.

## Considered options
- <option> — rejected because <reason>

## Consequences
What it changes, for better and for worse.
```

## The rules

- You draft the ADR and show it to the developer. You write it only with their agreement.
- An ADR is immutable. The decision changes: new ADR, and the old one becomes "superseded by <ADR number>".
- "Considered options" is always filled in: it's the section that keeps you from proposing a rejected choice again.
- No secrets in an ADR: it is committed.
- The ADR's language follows `.claude/rules/languages.md`.
