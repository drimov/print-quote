---
name: write-skill
description: Creates or reworks a skill of the .claude kit following its conventions - draft validated in the conversation, then the file written. Use when the user types "/write-skill", or asks to create, rework or review a skill.
---

# write-skill · one skill, one skeleton

The content follows the kit's `CLAUDE.md`: only what cannot be deduced, the ui / business / data vocabulary, no language named.

## 1. Understand

- A new skill: what it does, and what the user would say to trigger it.
- A rework: read the current skill, then what a real project did with it (commits, PRs, files produced). Draw three lists from it: keep, change, remove.
- ⏸ STOP: the user validates the lists.

## 2. Draft

1. Write the draft in the conversation, in the conversation's language, on the skeleton below.
2. ⏸ STOP: the user corrects it, until they say to write the file.

## 3. Write

- `.claude/skills/<name>/SKILL.md`, in the language the `languages` rule sets for the kit, LF line endings. No commit unless asked.

## Skeleton

```markdown
---
name: <verb-object>
description: <what it does, one sentence>. Use when the user types "/<name>", or <triggers>.
---

# <name> · <what it does, in a few words>

## 1. <Step>                ← numbered steps, in the order they run

⏸ STOP: <what the user validates>

## Verify                   ← the proof that it is done

## Never                    ← only the prohibitions that have no place in a step
```

## Verify

- `name` equals the folder name, in verb-object form; the description is in the third person ("Builds…", not "Build…").
- No place in the chain, no prerequisite, no "next step": only the `next` skill knows them.
- A rule or another skill is cited by its name, never copied.
- Its output still works for the skills that use it (e.g. `build-story` expects screens without logic).
- No language named, no CRLF.

## Never

- Write the file before the user asks for it.
