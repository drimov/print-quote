---
name: create-issue
description: Creates the project's GitHub issues with gh. Use when the user says "create an issue", "send the stories to GitHub", or when a bug or a fix comes up during work.
---

# create-issue · one topic, one GitHub issue

One topic = one issue, created right away with `gh issue create`.

## 1. Before creating

- Search for duplicates: `gh issue list --search "<keywords>"`.

## 2. Label

Exactly one, from this list. A label of the list missing in the repository is created there. A topic that fits none: propose a new label to the user; if they approve it, add it to this table and create it in the repository.

| Label           | For                                                    |
| --------------- | ------------------------------------------------------ |
| `story`           | a story from `stories.md`                                   |
| `bug`           | an incorrect behavior                                  |
| `enhancement`   | an improvement or a need that is neither a bug nor a story |
| `security`      | a vulnerability or a missing protection                |
| `review`        | a review finding to fix                                |
| `documentation` | the documentation, the `.claude` kit                   |

## 3. Title and body

- Title:
  - a story: `Story N · <title>`, as in `stories.md`;
  - anything else: the problem, factual. Not the solution.
- Body:
  - a story: its "As a …, I want …, so that …" line, its screens and entities, the acceptance criteria as checkboxes; each `Depends on: N` of `stories.md` becomes `Blocked by #<issue of story N>`;
  - a bug: what was observed, and how to reproduce it;
  - related issues: `Blocked by #3`, `Found during #5`.
- Give the user the number and link of every issue created.

## 4. PRs and issues

- Every PR has its issue: create it first if none exists. The PR contains `Closes #N`, which closes the issue on merge into `dev`, the default branch.
- Exception: Dependabot PRs have no issue.

## Verify

- Every issue created has exactly one label from the list, and its number and link were given to the user.

## Never

- An issue without a label, or with a label outside the list.
- Close an issue without proof (a merged PR) or an explicit request. A `story` issue that no longer matches `stories.md` is listed to the user, who decides.
