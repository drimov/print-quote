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
- UI labels in one shared module, error labels included (one per business error tag).
- After a mutation: error → `toast.error` with the tag's label, or the generic message when the tag has none; success → `toast.success`; then `router.invalidate()`.

## How to check

`vp check`, `vp test`. In review: no business logic, no Tailwind palette color, no custom breakpoint, no technical text shown to the user.
