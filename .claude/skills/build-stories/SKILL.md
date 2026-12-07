---
name: build-stories
description: Chains several stories of stories.md autonomously - every plan first, approved at once, then each story in its own sub-agent, one after the other, and one single PR into dev. Use when the user types "/build-stories", or asks to chain the remaining stories.
---

# build-stories · approved plans, one agent per story, one PR

Argument: an optional range ($ARGUMENTS), e.g. `8-12`.

## 1. Scope

- The stories in the range, else every story whose `story` issue is still open (`gh issue list --label story --state open`), in the dependency order of `stories.md`.
- One branch `stories/<first>-<last>`, from `dev` up to date.

## 2. Every plan first

1. Write each story's plan the way the `build-story` skill does (§2). A plan that exceeds the size criteria of `plan-stories` is flagged, with a proposed split.
2. ⏸ STOP: the user reads every plan, corrects them if needed, then approves them all at once.

## 3. One story after the other

For each story, in order:

- A fresh sub-agent, on `stories/…`, applies `build-story` §3 and §4 with the approved plan, without a PR.
- It handles on its own whatever comes up (an existing test broken, a conflict, a choice the plan left open) and records it.
- It returns its test numbers (in the format of the `build-story` PR body) and every decision taken alone.
- The next story starts only once this one is green.

## 4. One single PR

- Merge `dev` into `stories/…`, then `vp check`, `vp test --coverage` and `vp run test:e2e` in full. Push.
- `gh pr create --base dev`, title `feat(stories-<first>-<last>): <summary>`.
- Body:
  - at the top, the decisions taken alone, to review;
  - one `Closes #<issue>` line per story;
  - one section per story, in the format of the `build-story` PR body (§5).
- Enable auto-merge (`gh pr merge --auto --merge`). Give the link.

## Verify

- Every story in the range has its approved plan, its `feat(story-N)` commit, its section in the PR and its `Closes` line.
- The final check, after merging `dev`, is green.

## Never

- Start a story whose plan has not been approved.
- Change `INTENT.md`, a rule in `.claude/rules/` or an approved plan unless the user asks.
- Take an action that is destructive or visible outside the branch (deleting real data, changing a repository setting).
- Open the PR before every story is done and the final check is green.
