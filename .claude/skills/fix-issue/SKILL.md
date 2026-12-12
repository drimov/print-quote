---
name: fix-issue
description: Fixes a bug or review issue in TDD on its own branch and opens its PR to dev, which then goes through the review circuit. Use from the <project>-fix-issue cloud task when a bug or review issue is opened, or when the user asks to fix an issue.
---

# fix-issue · one issue, one test, one PR

Argument: the issue number ($ARGUMENTS).

## 1. Check it is ours

Skip the issue, and say why, when:

- it is not labelled `bug` or `review`;
- a branch `fix/issue-$ARGUMENTS` or an open PR closing it already exists;
- `dev` already does every item it asks: close it, citing the PR that did.

## 2. Fix in TDD

- Branch `fix/issue-$ARGUMENTS` from `dev` up to date. A local session working on an issue uses the same name, so the cloud task leaves it alone.
- A fix that needs a product decision `INTENT.md` does not settle: ask the question on the issue and stop.
- First a test that reproduces the issue and fails; keep the red output. Then the code, until it passes.
- A "Minor findings of #<PR>" issue: fix every item of its list in this one PR, ticking each; an item that changes no behavior needs no new test.
- `vp check`, `vp test` and `vp run test:e2e` pass.
- One commit `fix(<scope>): <what>`, written with the `write-commit` skill.

## 3. Open the PR

- Merge `dev` into the branch; a `pnpm-lock.yaml` conflict is resolved by taking `dev`'s version and running `pnpm install`.
- PR to `dev`: `Closes #$ARGUMENTS`, the cause in one line, the test that proves the fix, its red output. The review circuit takes over.

## Verify

- Every fix that changes behavior has a test that failed before it and passes after it; the PR closes the issue.

## Never

- Fix two issues in one PR (a list of minor findings is one issue).
- Change `INTENT.md` or a rule to make the fix pass.
