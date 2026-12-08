---
paths:
  - "src/routes/**"
  - "src/components/**"
---

# UI layer

- No business logic (sorting, filtering, computing): the service returns it ready to show.
- No shadcn component fits: add one to `src/components/ui/` on their model.
- Components used by one route in its `-components/` folder; shared ones in `src/routes/-components/`.
- Theme token classes only; a new token goes in `src/styles.css`, light and dark.
- Responsive with Tailwind's default breakpoints, no custom one: no horizontal overflow at any size.
  - Below `lg`, the side menu becomes a top bar with a drawer; folded to icons on a desktop, it hides all its text.
  - Card grids show one card per row below `lg`.
  - `whitespace-nowrap` only on short figures (amounts, dates), never on a sentence or a note; text containers get `min-w-0`, long names `break-words`.
  - A large figure has a fluid size and its card may grow in height.
  - A table wider than the screen scrolls in its own box, or becomes stacked rows on a phone.
  - A `@container` query never styles its own container: the grid goes on an inner element.
- One shared labels module holds the display label of each domain value (status, enum value, with its badge variant when it shows as a badge) and the label of each business error tag. Any other text is written in its component.
- After a mutation: error → `toast.error` with the tag's label, or the generic message when the tag has none; success → `toast.success`; then `router.invalidate()`.

## How to check

`vp check`, `vp test`, `vp run test:e2e` (the responsive spec). In review: no business logic, no Tailwind palette color, no custom breakpoint, no technical text shown to the user.
