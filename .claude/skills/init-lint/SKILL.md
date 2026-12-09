---
name: init-lint
description: Sets up the Oxc tools of a Vite+ project (TanStack Start, React, Effect, Drizzle) in vite.config.ts - Oxfmt (fmt block) and Oxlint (lint block) with the generic baseline and the layer rules. Use when the user types "/init-lint", or asks to set up the formatter and the linter of a new project.
---

# init-lint · formatter and linter

Two tools, both configured in `vite.config.ts` (Vite+ advises against `.oxfmtrc.json`, `.oxlintrc.json` and `oxlint.config.ts`): Oxfmt formats, Oxlint finds bugs and enforces conventions. Rules are found and configured following the `enforce-rules` skill (§2 and §3).

## 1. Formatter: `fmt` block

- `printWidth: 80` (Oxfmt defaults to 100), `semi: false`, `trailingComma: "none"`.
- `sortImports: true`; `sortTailwindcss: { stylesheet: "./src/styles.css", functions: ["cn", "cva"] }`.
- Other options keep the Oxfmt defaults unless the user asks.
- `ignorePatterns`: generated files (`src/routeTree.gen.ts`, `drizzle/**`) and files that must stay byte for byte (a comment says why).
- `.vscode/settings.json`: `"oxc.fmt.disableNestedConfig": true`, so the editor follows the root config.
- `vp fmt` once, then `vp fmt --check` passes.

## 2. Linter: generic baseline in the `lint` block

- `plugins`: `typescript`, `unicorn`, `oxc`, `import`, `react`, `jsx-a11y`, `node`.
- `jsPlugins`: `{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }` (shipped with Vite+).
- `options: { typeAware: true, typeCheck: true }`.
- `ignorePatterns`: generated files only (`src/routeTree.gen.ts`).
- `rules`:
  - `vite-plus/prefer-vite-plus-imports`, `eqeqeq`: `error`
  - `no-console`: `["warn", { allow: ["error"] }]`
  - `unicorn/filename-case`: `["error", { case: "kebabCase" }]`
  - `typescript/no-explicit-any`, `typescript/no-non-null-assertion`, `typescript/consistent-type-imports`, `typescript/no-floating-promises`, `typescript/no-misused-promises`, `typescript/switch-exhaustiveness-check`, `typescript/no-deprecated`: `error`
  - `import/no-cycle`, `import/no-relative-parent-imports`: `error`
  - `react/jsx-key`, `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps`, `jsx-a11y/alt-text`: `error`
  - `react/set-state-in-effect`, `react/no-deriving-state-in-effects`: `error` (effects only when needed)
  - `jsx-a11y/label-has-associated-control`: `["error", { labelComponents: ["Label"], controlComponents: ["Input", "Textarea", "SelectTrigger"] }]`
- Override `**/__tests__/**`: `typescript/no-non-null-assertion`, `no-restricted-globals` and `no-restricted-properties` off.

## 3. Linter: layer rules

The three layers are ui (`src/routes`, `src/components`), business (`src/services`) and data (`src/data`). All restrictions use `no-restricted-imports`; messages point to `.claude/rules/`.

Forbidden everywhere (base `rules`), unless an override below lifts it:

- `createServerFn`, `createMiddleware`, `createServerOnlyFn` from `@tanstack/react-start` (`paths` + `importNames`): only in `*.functions.ts`.
- `Schema` from `effect`: only in `*.validator.ts`.
- `drizzle-orm`, `drizzle-orm/*` and the database driver (`patterns`): only in the data layer.
- `@/data/database`: only in the data layer, `src/services/runtime.ts` and business tests.
- `*.repository.fake` (`patterns`): only in tests.
- `*.seed` (`patterns`): only in the data layer (`db:reset`).

Per layer, in this order:

| `files`                                                        | Also forbidden                                                                      | Other rules                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/routes/**`, `src/components/**`                           | `@/data/*`; `@/services/*.service` except types (`allowTypeImports: true`)          | `react/forbid-dom-props` `{ forbid: ["style"] }`; `react/forbid-elements` `{ forbid: ["button", "input", "select", "textarea", "label", "dialog", "progress", "table"] }`; `node/no-process-env`; `no-restricted-properties` `Effect.runPromise`, `Effect.runSync` |
| `src/services/**`                                              | `@/components/*`, `@/routes/*`; repositories are imported function by function     | `no-restricted-globals` `Date` (the date comes from Effect's clock); `node/no-process-env` (config through Effect `Config`); `no-restricted-properties` `Effect.runPromise`, `Effect.runSync`                                                                      |
| `src/services/runtime.ts`                                      | same as business; `@/data/database` allowed (it provides it)                        | `no-restricted-properties` off (the one place that runs effects)                                                                                                                                                                                                   |
| `src/services/*.functions.ts`                                  | same as business; server functions and middleware allowed                           |                                                                                                                                                                                                                                                                    |
| `src/services/*.validator.ts`                                  | same as business; `Schema` and `drizzle-orm/effect-schema` allowed (nothing else from Drizzle or the driver)                                                  |                                                                                                                                                                                                                                                                    |
| `src/data/**`                                                  | `@/services/*`, `@/components/*`, `@/routes/*`                                      |                                                                                                                                                                                                                                                                    |
| `src/data/__tests__/**`                                        | `no-restricted-imports` off (contract tests open the database)                      |                                                                                                                                                                                                                                                                    |
| `src/services/__tests__/**`                                    | `@/components/*`, `@/routes/*`, Drizzle and the driver (`@/data/database` and fakes allowed: the test provides a dummy `Database`) |                                                                                                                                                                                                                                                                    |
| `src/routes/**/__tests__/**`, `src/components/**/__tests__/**` | `@/data/database`, Drizzle and the driver (fakes allowed)                           |                                                                                                                                                                                                                                                                    |
| `src/components/ui/**`                                         |                                                                                     | `react/forbid-elements` off (shadcn wraps the native elements)                                                                                                                                                                                                     |
| `src/components/ui/label.tsx`                                  |                                                                                     | `jsx-a11y/label-has-associated-control` off (the shadcn Label is a bare `<label>`; call sites are checked through `labelComponents`)                                                                                                                               |
| `src/components/ui/chart.tsx`, if added                        |                                                                                     | `react/forbid-dom-props`, `eqeqeq`, `typescript/restrict-template-expressions` off (kept as shadcn generates it)                                                                                                                                                   |

## 4. The other rules

- Run the `enforce-rules` skill for the rest of `.claude/rules/`.

## Verify

- For each restriction, a deliberately wrong file: `vp lint` reports it, then delete the file.
- `vp check` (format, lint, types) and `vp test` pass.

## Never

- Turn a rule off without asking the user; a rule that must stay off has a comment saying why.
