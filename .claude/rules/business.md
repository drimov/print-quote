---
paths:
  - "src/services/**"
---

# Business layer

- All business rules live here; `*.functions.ts` only call a service.
- Computations are pure functions. One that can fail returns an `Effect` with a typed error: it never throws, never returns `NaN` or `Infinity`.
- Only an error the user can understand and fix is a `Data.TaggedError` in the error channel. Its tag and fields are for the code; the text shown to the user is translated from the tag, in the shared labels module, whose error labels are typed by the union of the tags: a tag without its label does not compile.
- A technical error (database, network, bug) stays a defect: the runtime logs it and the user gets a generic message.
- With authentication, a global function middleware guards server functions; `beforeLoad` only guards pages.
- Test written first.

## How to check

- Every service fully tested: `vp test --coverage` → the 100% threshold on `*.service.ts`.
- Every tag has its label: `vp check` → the error labels, typed by the union of the tags.
- In review: test written first; no technical error in the error channel; no computation returning `NaN` or `Infinity`.
