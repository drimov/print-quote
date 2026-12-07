---
name: init-github
description: Sets up a project's GitHub repository so every PR to dev is tested, reviewed by an agent and merged on its own - repository and branches, labels, CI, the review circuit in a cloud task, and Dependabot. Use when the user types "/init-github", or asks to set up GitHub, the CI, the review circuit or Dependabot.
---

# init-github · tested, reviewed, merged on its own

Every PR to `dev` passes the CI, then the review circuit; once both are green, auto-merge lands it. `main` is never touched: merging `dev` into `main` is the user's. Standard GitHub settings and documented keys only (Dependabot: https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference).

## 1. Repository

- No repository yet: create it private (`gh repo create --private`), push `main`, then create `dev` from it.
- `dev` is the default branch: `Closes #N` closes issues, and Dependabot reads its config, on the default branch only (`gh api -X PATCH repos/{owner}/{repo} -f default_branch=dev`).
- Auto-merge allowed (`allow_auto_merge`), head branches deleted after merge.
- Branch protection (classic or ruleset), no direct push, no force push, no deletion:
  - `dev`: required checks `check`, `e2e` and `review-agent`; without them, auto-merge lands a red or unreviewed PR;
  - `main`: required checks `check` and `e2e`; merged by the user only.
- The labels of the `create-issue` skill, created.

## 2. CI

- Copy `templates/ci.yml` to `.github/workflows/ci.yml`: on every PR to `dev` and `main`, `vp check` and `vp test` in one job, the e2e in another (results uploaded on failure). Actions pinned by SHA.
- The package manager and Node pinned to the versions that wrote the lockfile (`packageManager`, `devEngines.runtime` in `package.json`): otherwise the CI refuses the lockfile.
- An e2e job past a few minutes: split it into shards.

## 3. Review circuit

The circuit itself is the `review-pr` skill; this step installs what runs it.

- Copy `templates/review-signoff.yml` to `.github/workflows/`: the cloud cannot write commit statuses, so the task signs off with a comment whose first line is `review-agent: success <full sha>`, and this workflow turns an owner's comment into the `review-agent` status, if that sha is still the head of a PR to `dev`.
- Cloud access: GitHub connected to the user's Claude account (`/web-setup`), and the Claude GitHub App (type Apps, not Actions) installed on this repository only, which GitHub needs to deliver PR events. Wait for both.
- Cloud tasks are listed per account, not per repository: each is named `<project>-<skill it runs>`.
- Cloud task `<project>-review-pr`, created with the `schedule` skill: the repository as source, no connectors (`clear_mcp_connections: true`), the default model, a weekly run to pick up a PR no event reached. Prompt, with `<owner>/<repo>` filled in:

  ```text
  Repo <owner>/<repo>. Triggered by an event on a PR to dev (opened, updated, ready or merged), or by the weekly run.

  Environment:
  - GitHub through the REST API only (gh api repos/<owner>/<repo>/...): gh pr and gh issue use GraphQL, which is blocked. Commit statuses cannot be written.
  - Run pnpm install (it also installs the pinned Node), then pnpm exec vp. Never install Vite+ with curl.

  If that PR was merged, apply the review-pr skill, step "After a merge into dev". Otherwise apply the review-pr skill to that PR; with none, to every open non-draft PR to dev whose head has no review-agent status. No PR to handle: check access, install, run vp check and vp test on dev, report, change nothing.

  End with a summary: PR, findings, fixes, sign-off or blocker.
  ```

- Run the task once and read its log: it checks `gh`, `vp` and the tests in the cloud. `gh api` fails: say so, disable the task, stop. A failure that also happens on `dev` becomes an issue to fix first.
- Then attach two GitHub triggers, each with its filter checked in the response (a saved trigger can only be changed on the task's page):
  - `pull_request.opened`, `pull_request.synchronize`, `pull_request.ready_for_review`, filter `pr.base_branch` = `dev` and `pr.draft` = `false`;
  - `pull_request.closed`, filter `pr.base_branch` = `dev` and `pr.merged` = `true`: a merge leaves other PRs in conflict without firing any event on them.
- A former `dependabot-dev` or `pr-review-dev` task still enabled: disable it, otherwise both fire on each PR.
- Cloud task `<project>-fix-issue`, created the same way, without the weekly run. Prompt, with `<owner>/<repo>` filled in:

  ```text
  Repo <owner>/<repo>. Triggered when an issue is opened or labelled.

  Environment:
  - GitHub through the REST API only (gh api repos/<owner>/<repo>/...): gh pr and gh issue use GraphQL, which is blocked.
  - Run pnpm install (it also installs the pinned Node), then pnpm exec vp. Never install Vite+ with curl.

  Apply the fix-issue skill to that issue. End with a summary: issue, cause, test, PR or the reason it was skipped.
  ```

- Run it once and read its log, then attach a GitHub trigger: events `issues.opened` and `issues.labeled`, filter on the labels `bug` and `review`; check the filter in the response.

## 4. Dependabot

- `gh api -X PUT repos/{owner}/{repo}/vulnerability-alerts` and `gh api -X PUT repos/{owner}/{repo}/automated-security-fixes`; list the open alerts for the report.
- `.github/dependabot.yml`: `version: 2`; one `updates` entry per ecosystem found (`npm` covers pnpm, `github-actions`), `directory: /`, `schedule.interval: weekly`. No `target-branch`: once set, its settings no longer apply to security updates.
- Packages that move together (read `overrides`, `pnpm.overrides`, `catalog` and aliases such as `vite: npm:@voidzero-dev/vite-plus-core`): one group listing every name, written twice with the same `patterns`, `<name>` and `<name>-security` (`applies-to: security-updates`), since a group covers version updates only by default.
- Then a last group `minor-and-patch` (`update-types: [minor, patch]`, `patterns: ["*"]`): coupled sets keep their own PR, other minor and patch updates share one, each major gets its own.
- A package whose version the toolchain pins (e.g. a Vitest package Vite+ bundles): in `ignore`.
- Dependabot PRs have no issue and go through the same circuit. One blocked by a failure on `dev` gets no new event once `dev` is fixed: comment `@dependabot recreate` on it (`rebase` is refused once the task has pushed to it).

## 5. Deliver

- The workflows, `dependabot.yml`, the pinned versions and a README section (how the circuit works, its prerequisites, how to disable the task) go through an issue (`create-issue` skill) and a PR to `dev`. Until `review-signoff` is on `dev`, no PR can merge: this first PR is signed off by setting the `review-agent` status once, after its review.
- Report: settings enabled, open alerts, files added, the tasks' links (`https://claude.ai/code/routines/<id>`), their first run's result, and how to disable a task: on claude.ai, Code, Routines, choose it, then switch it off or remove its triggers.

## Verify

- The delivery PR passed the CI and the review circuit, and merged on its own once signed off.
- A test PR to `dev` fires the task, which reviews it.

## Never

- Touch `main`, or change a repository setting the user has not approved.
