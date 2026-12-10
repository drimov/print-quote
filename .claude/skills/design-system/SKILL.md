---
name: design-system
description: Chooses the project's design system - three proposals on a Claude design canvas, iterated through the user's comments, then the chosen one goes into src/styles.css and the /design-system page. Use when the user types "/design-system", or asks to create, choose or redo the design system.
---

# design-system · three proposals, one choice

Load the `frontend-design` skill first: each proposal has its own direction, not a templated default.

## 1. Brief

- If the Product section of `INTENT.md` exists, start from it. Otherwise ask the user and write it in a few lines: the project's goal, for whom, what it starts from, its tone.
- Do not start from `src/styles.css` or the shadcn components: designing with their variables limits a direction to colors, two fonts and a radius, and three proposals come out as one theme recolored. The variables come at step 4, once a direction is chosen.

## 2. Three proposals on a canvas

- Call the artifacts `guide` with `intent: "design"`, then `create_from_type` with the Design type it names, titled `Design system · <project>`.
- Three clearly different directions, one artboard each, side by side, each drawn for itself, without a shared artboard template:
  - its own visual language: layout, shapes, borders, shadows, textures, density, treatment of headings;
  - fonts from different families from one direction to the next (serif, monospace, display, rounded, condensed…);
  - its inspiration taken from the product's world, as the Product section describes it.
- Each one shows:
  - its colors, light and dark, each defined once as a CSS variable named after its role, so the canvas never repeats a hard-coded color;
  - its fonts (Google Fonts or Fontsource);
  - its text sizes, on the Tailwind scale;
  - its radius and spacing;
  - what each color is for: one color per status or state of the product, plus success and danger; never two meanings for one color;
  - the usual elements: headings and text, buttons, input with its label, select, badge, card, error message;
  - a short sample of a screen from the brief, with realistic content.
- Each artboard names its direction in one line and says why it fits the product.
- Give the canvas link. Nothing in the project changes.

## 3. Iterate through comments

1. ⏸ STOP: the user reviews the canvas and comments on it, when they want.
2. On their return: read the comments and the live canvas files, since the user may have edited the canvas directly; then change the canvas (change, mix, drop, add a direction), reply to each comment and resolve it.
3. Repeat until the user validates one direction.

## 4. Apply the choice

- `src/styles.css`: translate the validated direction into the existing variables, one value each, light and dark; a new token only for a role they do not cover (a status, success, a pattern of the direction). A shape the variables cannot hold (a cut corner, a texture) becomes a utility in `src/styles.css`.
- Fonts: install them and remove the ones no longer used.
- `/design-system` route: create or update it; it shows every token and every component in `src/components/ui/`, a card in full (header, action, content, footer) included.
- Optional, if the user wants it: copy the final canvas sources to `doc/visuals/design-system/project/`, following the `design-canvases` rule.

## Verify

- `vp check` and `vp test` pass.
- `vp dev`: `/design-system` in light and dark, responsive.
