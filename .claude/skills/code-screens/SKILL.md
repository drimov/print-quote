---
name: code-screens
description: Codes every screen of the validated prototype at once, as real routes on static fixtures, matching the prototype screen for screen, without any logic. Use when the user types "/code-screens", or asks for the mockups or the screens of the application.
---

# code-screens · the prototype's screens, coded, without logic

The validated prototype is read following the `design-canvases` rule.

## 1. Screens and routes

- List every screen with its route, and on each one the fields shown or entered, taken from the prototype. Cross them with `INTENT.md`, which gives their criteria.
- A field present on one side and missing on the other: ask, never invent.

## 2. Code the screens

- Port each screen element by element from the prototype source, never from a summary:
  - first a checklist per screen: every block in order with its values (font, size, color token, spacing, border, height) and its states, responsive (phone, tablet, desktop). It is the brief when a screen is delegated to an agent;
  - build, then tick each line against responsive screenshots (phone, tablet, desktop).
- Components are pure: their data comes only through props. The route `loader` returns static fixtures: realistic rows covering the states shown (empty, long text, every enum value), written in display order, no computation.
- Allowed interactions: navigating between routes, opening and closing a panel or a dialog, switching tabs.
- Tests first: one jsdom test per screen, on what it displays.

## Verify

- `vp check`, `vp test`.
- Every screen opens and navigates as on the prototype; its responsive screenshots (phone, tablet, desktop) are shown to the user, next to the prototype.

## Never

- Write a repository, a service, a validator, a server function or a seed: each story builds them test first, so its tests fail before the code.
- Submit a form, filter or sort for real, change any data.
- Diverge from the prototype silently.
