---
name: plan-stories
description: Splits INTENT.md into stories, backed by the mockups, writes them in stories.md, then sends them to GitHub with the create-issue skill. Use when the user types "/plan-stories", or asks to define or redo the stories.
---

# plan-stories · from the spec to the stories

## 1. Read

- `INTENT.md`: the source of the stories.
- The mockups: the routes in `src/routes/` and the fields their fixtures show. A route whose `loader` still returns fixtures has no story done yet.
- `stories.md` if it exists: its format is the model, done stories stay as they are.

## 2. Propose the split

- One story = one user task, from screen to data, useful on its own; small enough for one agent: a single new entity, one or two screens, about 5 criteria. A "manage X" splits by operation; a path starts with its simplest end-to-end version, then one story per variation.
- Each story:
  - `## Story N · <title starting with a verb>`;
  - `Depends on: <numbers>`, or `Depends on: —`;
  - `As a <user>, I want <action>, so that <benefit>`: the benefit says what the user gets, never repeats the action;
  - its screens (routes) and the entities it creates;
  - the acceptance criteria as checkboxes: `- [ ] Given …, when …, then …`.
- At the top of `stories.md`: the cross-cutting constraints of `INTENT.md` that every story checks, if any.
- Input rules are not copied: `INTENT.md` holds them, the criteria test them.
- Nothing in `INTENT.md` without a story, no story outside `INTENT.md`: flag any gap.
- ⏸ STOP: the user validates the split.

## 3. Write and send

- Write `stories.md`.
- Run the `create-issue` skill: one issue per new story, label `story`, titled as in `stories.md`.

## Verify

- Every story fits the size, and depends only on stories before it.
- Every new story has its issue.
