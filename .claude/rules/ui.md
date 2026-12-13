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
- Responsive with Tailwind's default breakpoints, no custom one (theme or `min-[…]` / `max-[…]`): no horizontal overflow at any size.
  - Four screen types, each seen at its narrowest width, its overflow tested at both edges:

    | Type          | Range        | Seen at | Overflow at |
    | ------------- | ------------ | ------: | ----------: |
    | Phone         | below `md`   |     360 |    360, 767 |
    | Tablet        | `md`         |     768 |   768, 1023 |
    | Small desktop | `lg`         |    1024 |  1024, 1279 |
    | Desktop       | `xl` and up  |    1280 |  1280, 1920 |

  - The layout of each screen type (columns, order, what stacks or hides) is the prototype's.
  - The page content is capped at `max-w-7xl` and centered.
  - Below `lg`, the side menu becomes a top bar with a drawer; folded to icons on a desktop, it hides all its text.
  - `whitespace-nowrap` only on short figures (amounts, dates), never on a sentence or a note; text containers get `min-w-0`, long names `break-words`.
  - A large figure has a fluid size and its card may grow in height.
  - A table wider than the screen scrolls in its own box, or becomes stacked rows on a phone.
  - The page layout follows the viewport breakpoints; a `@container` query is for a component in a column of variable width, and never styles its own container: the grid goes on an inner element.
- One shared labels module holds the display label of each domain value (status, enum value, with its badge variant when it shows as a badge) and the label of each business error tag. Any other text is written in its component.
- After a mutation: error → `toast.error` with the tag's label, or the generic message when the tag has none; success → `toast.success`.
- Then the page's data reloads: `router.invalidate()`; a success that leaves the page navigates instead, the navigation already loads its target.

## How to check

- No horizontal overflow: `vp run test:e2e` → `e2e/responsive.spec.ts`, every route without a parameter at every "Overflow at" width; a route with a parameter in its story's spec.
- In review: no business logic; no Tailwind palette color; no custom breakpoint; each screen type laid out as in the prototype; no technical text shown to the user; toasts and invalidate after a mutation.
