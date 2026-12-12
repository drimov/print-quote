---
name: review-pr
description: Runs the review circuit on a PR to dev - the code-reviewer agent returns findings, verified ones in scope are fixed, out-of-scope ones become issues, and the reviewed head is signed off for auto-merge. Use when a PR to dev must be reviewed, from the <project>-review-pr cloud task or when the user asks to review a PR.
---

# review-pr · review, fix, sign off

Argument: the PR number ($ARGUMENTS).

## 1. Prepare

- Check out the PR's branch.
- A Dependabot PR:
  - a rule requires completing the update (packages that move together): commit `fix(deps)` (`write-commit` skill), push and stop;
  - otherwise run `vp check` and `vp test`. On failure, run them on `dev` from a clean install, comment the PR and open a `bug` issue with the `create-issue` skill, saying either "dev fails too: fix dev, then comment @dependabot recreate" or "the update breaks it: push the adaptation to this branch". Stop without signing off.

## 2. Review

- Run the `code-reviewer` agent on the head commit, giving it the PR's metadata, diff and commits, the issues the PR closes (`Closes #N`) with their comments, and the previous round's findings if any (the last findings comment on the PR); a large output goes in a file it reads.
- Verify each finding against the code. A finding outside the PR's scope becomes an issue (label `review`, "Found during #<PR>"), without asking the user.
- Questions (a product decision): listed for the user under "Questions" in the findings comment; never an issue, never a blocker for the sign-off.

## 3. Fix

- Blocking findings in scope: post them as one comment, fix them in a `fix(review)` commit (`write-commit` skill), push, answer with the fixes, then stop: the push fires the next round, which reads these findings from that comment.
- Minor findings: listed in the findings comment; they never block the sign-off and wait for the merge (step 5).
- After 3 `fix(review)` commits on the PR, stop fixing: comment what is still open, tell the user, do not sign off.

## 4. Sign off

- No blocking finding left in scope: list the out-of-scope issues in a comment. If the reviewed commit is still the PR's head, post a comment whose first line is exactly `review-agent: success <full sha>`, then enable auto-merge (`gh pr merge --auto --merge`; in the cloud, `gh api -X PUT repos/{owner}/{repo}/pulls/<n>/ccr/auto_merge`). Otherwise stop: the new head gets its own review.

## 5. After a merge into dev

- The merged PR had minor findings: open one `review` issue listing them all as checkboxes (`create-issue` skill, "Minor findings of #<PR>"), fixed by the `fix-issue` task. Not when an issue with that title already exists, open or closed (`gh issue list --state all`); not when the merged PR closes a "Minor findings of #<PR>" issue (`Closes #N` in its body): its own minor findings stay listed in its comment.

Then, for each open PR to `dev` in conflict (read `mergeable` from `gh api`; if it is null, wait a minute and read again):

- a Dependabot PR whose commits are all Dependabot's: comment `@dependabot rebase`;
- its changes are already in `dev`: say so on the PR and propose closing it;
- any other PR: merge `dev` into its branch, resolve a `pnpm-lock.yaml` conflict by running `pnpm install`, push;
- a conflict outside the lockfile that needs a judgment call: comment the PR and open a `bug` issue, or comment the open issue that already reports this PR's conflict.

## Verify

- A signed-off sha is the PR's head and was reviewed; no blocking finding in scope is left open.

## Never

- Sign off a commit that has not been reviewed.
- Disable and re-enable auto-merge to force a merge: report it.
- Touch `main`.
