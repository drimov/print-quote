---
name: next
description: Finds where the project stands in its chain and runs the next skill, stopping at every validation point. Use when the user types "/next", or asks what to do next or to continue the project.
---

# next · the next step of the project

The chain:

1. `init-project` (it runs `init-lint` and `init-github`)
2. `design-system`
3. `prototype`
4. `write-intent`
5. `code-screens`
6. `plan-stories`
7. `build-story`, story by story, or `build-stories` for several in a row

A product change goes back up the chain: `prototype` (update), `write-intent` (update), then `code-screens` and `plan-stories` for what changed only.

## 1. Read the state

| Signal                                                                         | Next                                                                          |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| No `package.json` or `vite.config.ts`                                          | `init-project`                                                                  |
| No GitHub remote, or no `dev` branch                                           | `init-github`                                                                |
| No Product section in `INTENT.md`, or design system not validated (ask)        | `design-system`                                                               |
| No prototype (see the `design-canvases` rule), or not validated (ask)          | `prototype`                                                                   |
| The user wants to add or change what the product does                          | `prototype` (update), then `write-intent`                                     |
| Prototype newer than `INTENT.md`, or `INTENT.md` without its Domain section    | `write-intent`                                                                |
| Screens of the prototype without a route                                       | `code-screens`                                                                |
| No `stories.md`, `INTENT.md` changed after it, or parts of it without a story  | `plan-stories`                                                                |
| A story of `stories.md` without its issue (`gh issue list --label story`)      | `create-issue`                                                                |
| Open `story` issues                                                            | `build-story` on the first in dependency order, or `build-stories` for all    |
| `.claude/rules/` changed since the last `enforce-rules` (`git log`)            | `enforce-rules` first                                                         |

A route whose `loader` still returns fixtures has no story done yet.

## 2. Confirm, then run

1. Tell the user in one line where the project stands and which skill comes next. A skill of the chain that does not exist yet: say so.
2. ⏸ STOP: the user confirms, or picks another step.
3. Run that skill.

## Verify

- The user confirmed the step before it ran.

## Never

- Run two steps in a row without the user: each skill keeps its own validation points.
