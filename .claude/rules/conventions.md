---
paths:
  - "src/**"
  - "e2e/**"
---

# Conventions

- Folders in kebab-case too (lint checks file names only).
- Role suffix before the extension: `.service.ts`, `.functions.ts`, `.middleware.ts`, `.validator.ts`, `.repository.ts`, `.repository.fake.ts`, `.seed.ts`.
- Fixtures: a mockup's static data in `-components/<screen>.fixtures.ts`; shared test data in `__tests__/<x>-fixtures.ts`.

## How to check

- In review: folder names, role suffixes, where fixtures live.
