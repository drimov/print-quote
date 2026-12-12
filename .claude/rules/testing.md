---
paths:
  - "src/**/__tests__/**"
  - "e2e/**"
---

# Tests

- No database in service or screen tests: a repository is replaced by its fake with `vi.mock("@/data/<x>.repository", () => import("@/data/<x>.repository.fake"))`. The fake's in-memory data is reset in `beforeEach`. Since the fakes keep the real signatures, a service test provides a dummy `Database`.
- Screen tests run the real service on the fakes; the screen gets its data as props.
- Playwright in `e2e/`: one spec per story, only for the browser → server function → browser path; the one exception is `e2e/responsive.spec.ts`, laid by `init-project`, which checks every route without a parameter for horizontal overflow; a route with a parameter checks it in its story's spec.
- e2e helpers in shared `e2e/` modules, not copied into each spec.
- Time frozen with `TestClock` from `effect/testing` (v4 path).

## How to check

- In review: fake data reset in `beforeEach`; one spec per story; no e2e helper copied into a spec; time frozen with `TestClock`.
