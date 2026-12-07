---
name: write-rule
description: Creates or reworks a rule of .claude/rules/ following the kit's conventions - draft validated in the conversation, then the file written and what lint can check moved into Oxlint. Use when the user types "/write-rule", or asks to create, rework or review a rule.
---

# write-rule · one rule, one skeleton

The content follows the kit's `CLAUDE.md`: only what cannot be deduced, a convention that holds for the whole stack, nothing specific to one project, no language named.

## 1. Understand

- A new rule: what it imposes, and on which files. Check that no existing rule covers it already: one more bullet in an existing rule beats one more file.
- A rework: read the current rule, then what a real project did with it (code, reviews, issues). Draw three lists from it: keep, change, remove.
- ⏸ STOP: the user validates the lists.

## 2. Draft

1. Write the draft in the conversation, in the conversation's language, on the skeleton below.
2. ⏸ STOP: the user corrects it, until they say to write the file.

## 3. Write

- `.claude/rules/<name>.md`, in the language the `languages` rule sets for the kit, LF line endings. No commit unless asked.
- Then run the `enforce-rules` skill on that file.

## Skeleton

```markdown
---
paths:                      ← the files the rule applies to; without paths, it loads in
  - "src/<folder>/**"          every session: only for a rule that holds everywhere
---

# <Topic>

- <one convention per bullet, with its reason when it is not obvious>

## How to check

`vp check`, `vp test`. In review: <what lint cannot check>.
```

## Verify

- The file name is a short kebab-case noun that says the topic (`ui`, `data`, `testing`).
- `paths` covers exactly the files concerned.
- No bullet repeats another rule, the lint or a framework default.
- "How to check" lists only what stays in review.

## Never

- Write the file before the user asks for it.
