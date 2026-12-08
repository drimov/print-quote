---
paths:
  - "src/services/**"
---

# Business layer

- All business rules live here; `*.functions.ts` only call a service.
- Computations are pure functions. One that can fail returns an `Effect` with a typed error: it never throws, never returns `NaN` or `Infinity`.
- Only an error the user can understand and fix is a `Data.TaggedError` in the error channel. Its tag and fields are for the code; the text shown to the user is translated from the tag, in the shared labels module.
- A technical error (database, network, bug) stays a defect: the runtime logs it and the user gets a generic message.
- With authentication, a global function middleware guards server functions; `beforeLoad` only guards pages.
- Test written first.

## How to check

`vp check`, `vp test`. In review: test written first, no technical error in the error channel, every tag has its label.
