---
name: build-story
description: Builds a story from stories.md - plan approved by the user, TDD, evidence, then a PR into dev. Use when the user types "/build-story N" or asks to work on a story.
---

# build-story · plan, TDD, evidence, PR

Argument: the story number ($ARGUMENTS).

## 1. Prepare

- Branch `story-$ARGUMENTS`, from `dev` up to date, or from the previous story's branch while that one is not merged yet.
- Read story $ARGUMENTS in `stories.md`, then `INTENT.md`.
- Find its issue: `gh issue list --label story --search "Story $ARGUMENTS"`.

## 2. Plan

1. Write the plan in `doc/plans/plan-story-$ARGUMENTS.md`:
   - scope: the story's screens (from the mockups), the entities it creates, what already exists and what is missing;
   - tasks, layer by layer: ui, business, data;
   - a table: each acceptance criterion → the tests that prove it, and their layer (unit/jsdom or e2e).
   - A criterion unclear or impossible to test, or a field criterion missing from `INTENT.md`: ask, never invent.
2. ⏸ STOP: the user reads the plan, asks for changes or approves it.

## 3. Execute with TDD

- A new entity follows the `data` rule. The first repository of the project also adds the `Database` service, provided in `runtime.ts`. If the new entity needs seed data, its seed (`<x>.seed.ts`) is added to the seed of `db:reset`; the mockup fixtures are a starting point.
- The screen's `loader` switches from its fixtures to the server function; the fixtures file is deleted.
- Count the tests before writing any: `vp test` and `vp run test:e2e` on the starting branch give the existing totals.
- Write the tests first, starting from the mockups' screen tests. Run them: every new test fails, every existing test still passes. Keep this red output.
  - A new test file whose module does not exist yet cannot load and hides its tests from the count: add an empty export or a stub first, so each new test is counted and seen failing.
- Write the code, layer by layer, until everything passes.
- A single commit for the story, its message written with the `write-commit` skill: `feat(story-$ARGUMENTS): <story title>`. A later fix to it: `fix(story-$ARGUMENTS): <what>`.

## 4. Check before the PR

- `vp check`, `vp test --coverage` and `vp run test:e2e` pass in full.
- Every criterion has its test, and the red output was seen before the code.

## 5. Open the PR

- Before opening the PR, merge `dev` into the branch. A conflict on `pnpm-lock.yaml` is never resolved by hand: take `dev`'s version, then run `pnpm install`.
- Push the branch, `gh pr create --base dev`, or into the previous story's branch while that one is not merged (GitHub moves the base to `dev` once it is merged and deleted). Enable auto-merge (`gh pr merge --auto --merge`) as soon as the base is `dev`. Give the link.
- Body:
  - `Closes #<issue>`, the plan path;
  - the criteria, checked (`- [x] C1 · …`);
  - the "Tests" table:

    **Tests added: U unit, E end-to-end.**

    |                                     | Unit  | End-to-end |
    | ----------------------------------- | ----: | ---------: |
    | Before the implementation: failing  | F / U |      F / E |
    | After the implementation: passing   | P / U |      P / E |

    Existing tests modified: M · removed: R. Every other test in the project stays green.

  - where the red comes from: the new tests run on the sources of the starting commit (cite both commits);
  - each added test with the criterion it proves; each modified or removed test with why;
  - "Decisions": the choices made during the story.

## Verify

- The PR into `dev` is open with every part of its body, and auto-merge is enabled once its base is `dev`.

## Never

- Keep a new test that passes before the code: stop and report it.
- Code outside the story: flag the idea instead.
- Push to `dev` or `main`, or merge by hand: a PR into `dev` merges itself once the review passes; merging into `main` is the user's.
