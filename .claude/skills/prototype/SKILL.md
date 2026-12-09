---
name: prototype
description: Builds an interactive prototype of the whole application on a Claude design canvas, every screen reachable, iterated with the user until it shows the final product. Use when the user types "/prototype", or wants to see or change what the product looks like and does.
---

# prototype · see the product before specifying it

The user decides by seeing and clicking, not by reading a spec.

## 1. Start from what exists

- New project: start from the Product section of `INTENT.md`; ask only what it lacks (the problems the product solves).
- Existing project: read `INTENT.md` and the last prototype (following the `design-canvases` rule); ask only about what changes.

## 2. Build

- Call the artifacts `guide` with `intent: "design"` (and the `design` topic), then make the canvas it describes: one artboard holding the whole app, views switched through state.
- The look: the variables of `src/styles.css`, same names; classes named after what they style (`.panel`, `.next-action`). A look improvement found on the prototype (color, radius, spacing, font) goes into the design system (`src/styles.css`), never into the canvas alone.
- Every view and every navigation entry reachable. Light interactivity: navigating, opening and closing a panel or a dialog, switching tabs; an action shows its simulated result (confirmation message, next state).
- Realistic content covering every state of the product (empty, long text, every status). Every view that lists data has its empty state: what to do, and the action that starts it.
- A preview bar outside the app: one button per screen type of the `ui` rule, at its "seen at" width; a data toggle, sample or empty, that switches every view between its sample data and its empty state; and one toggle per configuration option of the product (e.g. authentication on or off).
- A real hesitation on a view: show the alternatives behind a switch (A / B / C) and recommend one.
- The layout changes only at Tailwind's default breakpoints, so the code can follow it exactly. It follows the screen type chosen in the preview bar (a class on the app frame), never a width query (media or container): the canvas zooms the frame to fit the window, and such a query would measure the zoomed frame or the window, not the chosen width.
- Before giving the link, render the canvas locally and look at every view at the four widths: the type's `artifact-type/dc-runtime.js` served as `support.js` next to the artboard, and a screenshot of each view taken with Playwright, also with the frame zoomed out. Fix what breaks, then publish.
- Give the link, and explain each design decision in a few words.

## 3. Iterate

1. ⏸ STOP: the user clicks through it and comments, in the conversation or on the canvas.
2. Before each change: read the live canvas files; change them, reply to each comment and resolve it. Render every change locally at the four widths before publishing it.
3. Every product decision (rule, field, out of scope) is written in `INTENT.md`, in its section.
4. Repeat until the user validates the prototype.

## 4. Keep

- Copy the final canvas sources following the `design-canvases` rule.

## Verify

- Every view is reachable, responsive, and seen with both positions of the data toggle.
- The user has validated the prototype.

## Never

- A real business rule in the canvas: no real validation, computation, or programmed sorting or filtering.
- Claim a rendering you have not seen: say it is unchecked.
