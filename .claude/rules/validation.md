---
paths:
  - "src/routes/**"
  - "src/services/*.{validator,functions}.ts"
---

# Validation

- Effect Schema only. A form's schema starts from its table (`createInsertSchema` or `createUpdateSchema` from `drizzle-orm/effect-schema`); each field's criteria from `INTENT.md` are added through the field map (`name: (s) => s.check(…)`). The form and its server function share it: checked on the client before sending, then on the server.
- A server function takes the schema through [Standard Schema (v4)](https://effect.website/docs/v4/schema/standard-schema).
- Each field's criteria (required, minimum, maximum, format, allowed values) come from `INTENT.md`. A missing criterion is never invented: ask the user.
- A date is checked as a real calendar date, not by a regex alone (`2026-99-99` got through).
- Every text field and query parameter has a maximum length. A query parameter is checked like a field: its schema in `*.validator.ts`, given to the route's `validateSearch`.

## How to check

- In review: forms checked before sending; every criterion from `INTENT.md`; every text field and query parameter bounded; dates checked as real calendar dates.
