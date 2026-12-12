---
name: review-pr
description: Runs the review circuit on a PR to dev - the code-reviewer agent returns findings, every verified one is fixed in the PR, and the reviewed head is signed off for auto-merge. Use when a PR to dev must be reviewed, from the <project>-review-pr cloud task or when the user asks to review a PR.
---

# review-pr · review, fix, sign off

Argument: the PR number ($ARGUMENTS).

## 1. Prepare

- Check out the PR's branch.
- A Dependabot PR:
  - a rule requires completing the update (packages that move together): commit `fix(deps)` (`write-commit` skill), push and stop;
  - otherwise run `vp check` and `vp test`. On failure, run them on `dev` from a clean install and comment the PR, saying either "dev fails too: fix dev, then comment @dependabot recreate" or "the update breaks it: push the adaptation to this branch". Stop without signing off.

## 2. Review

- Run the `code-reviewer` agent on the head commit, giving it the PR number.
- Verify each finding against the code; drop one the code disproves. Every other finding is fixed in this PR: none becomes an issue.
- Questions (a product decision): listed for the user under "Questions" in the findings comment; never an issue, never a blocker for the sign-off.

## 3. Fix

- Post the findings as one comment on the PR, numbered, each with its expected result: this comment is the list to fix.
- Read that list back from the PR (`gh api repos/{owner}/{repo}/issues/<n>/comments`) and fix each finding as its expected result says, nothing more. Before committing, check each number against the diff: every one has its fix.
- One `fix(review)` commit (`write-commit` skill), push, then answer on the PR, one line per number: what changed, in which file. Stop: the push fires the next round, which checks each finding of that list.
- At most 2 `fix(review)` commits on the PR, so 3 review rounds: each later round only checks the findings still open. One still open after the second fix: comment it, tell the user, do not sign off.

## 4. Sign off

- No finding left: if the reviewed commit is still the PR's head, post a comment whose first line is exactly `review-agent: success <full sha>`, then enable auto-merge (`gh pr merge --auto --merge`; in the cloud, `gh api -X PUT repos/{owner}/{repo}/pulls/<n>/ccr/auto_merge`). Otherwise stop: the new head gets its own review.

## 5. After a merge into dev

For each open PR to `dev` in conflict (read `mergeable` from `gh api`; if it is null, wait a minute and read again):

- a Dependabot PR whose commits are all Dependabot's: comment `@dependabot rebase`;
- its changes are already in `dev`: say so on the PR and propose closing it;
- any other PR: merge `dev` into its branch, resolve a `pnpm-lock.yaml` conflict by running `pnpm install`, push;
- a conflict outside the lockfile that needs a judgment call: comment the PR and tell the user.

## Verify

- Every numbered finding of the list has its line in the answer and is marked fixed by the next round.
- A signed-off sha is the PR's head and was reviewed; no finding is left open.

## Never

- Open an issue: everything happens on the PR.
- Fix something the list does not ask for.
- Sign off a commit that has not been reviewed.
- Disable and re-enable auto-merge to force a merge: report it.
- Touch `main`.
