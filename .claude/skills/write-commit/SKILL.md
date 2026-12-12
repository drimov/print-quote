---
name: write-commit
description: Writes and checks commit messages in the Conventional Commits format. Use before every commit, or when the user asks for a commit message.
---

# write-commit · readable commits

## 1. Write the message

```
<type>[(scope)]: <description>

[body, optional]

[footer, optional: BREAKING CHANGE: …]
```

| Type       | For                               |
| ---------- | --------------------------------- |
| `feat`     | a feature                         |
| `fix`      | a bug fix                         |
| `docs`     | documentation only                |
| `style`    | formatting, no change in behavior |
| `refactor` | a rewrite, no change in behavior  |
| `perf`     | a performance improvement         |
| `test`     | tests added or changed            |
| `build`    | the build or the dependencies     |
| `ci`       | the CI configuration              |
| `chore`    | maintenance, tooling              |
| `revert`   | reverting a commit                |

- The type is one of the table.
- Scope, optional, in lower case: a layer (`ui`, `business`, `data`), or the scope a skill sets (`story-<n>`, `review`, `deps`).
- Description: a verb in the infinitive, no final period, 100 characters at most; its language follows the `languages` rule. A story's commit takes the story title as is.
- A breaking change: `!` after the type (`feat!:`) and a `BREAKING CHANGE:` footer saying what to do.
- One commit, one change: two unrelated changes, two commits.

Examples:

```
feat(business): compute the wear of parts per print hour
fix(ui): stop the spool list from overflowing on a phone
fix(data): delete the replacements with their wear part
chore(deps): update effect and drizzle-orm
```

Refused: `Add the page` (no type), `feat add the page` (no colon), `feat(UI): add the page` (scope in upper case), `feat: add the page.` (final period), `fix: update` (vague).

## 2. Check before committing

- Read the message again against step 1: type, scope, description, one change. Then commit.

## Verify

- The commit's message follows step 1.

## Never

- A vague description (`update`, `fix`, `wip`).
