---
name: enforce-rules
description: Moves what a rule in .claude/rules/ can enforce automatically into standard Oxlint rules in vite.config.ts, and leaves only the rest to review. Use when a rule file is created or changed, or when the user asks to enforce the rules.
---

# enforce-rules · from written rule to lint

Argument: a rule file ($ARGUMENTS); none means every file in `.claude/rules/`.

## 1. Find what is checkable

- List the points a linter can check (forbidden import, file name, banned global, JSX prop…). The rest stays in review.

## 2. Find a standard rule

In this order:

1. a rule of the installed Oxlint: `vp lint --rules -f json` lists them (under Vite+, plain `--rules` prints nothing). Common matches: `no-restricted-imports`, `no-restricted-globals`, `no-restricted-properties`, `node/no-process-env`, `unicorn/filename-case`, `react/forbid-dom-props`, `react/forbid-elements` (no message possible: a comment above says why);
2. a plugin built into Oxlint, enabled in `plugins`;
3. as a last resort, for a real rule neither covers: an ESLint plugin published for the stack, loaded through `jsPlugins` (alpha). Ask the user before adding the dependency.

None fits: ask the user.

## 3. Configure

- Global rule, or `overrides` with `files` for a folder or a suffix.
- An override replaces the whole rule config: repeat what the base already forbids.
- Write each restriction in full, in its place in the `lint` block: no constant or variable shared between overrides.
- The last matching override wins: put the specific ones (`*.functions.ts`) after the general ones (`src/services/**`).
- The `message` points to the rule file.
- A restriction that holds for the whole stack also goes into the `init-lint` skill.

## 4. Prove it blocks

- Write a deliberately wrong file, run `vp lint`, see the error, delete the file.

## 5. Update the rule

- Remove from the rule the bullets lint now enforces; also report the change to the kit.
- "How to check": `vp check`, then only what stays in review. No list of lint rule names: `vite.config.ts` is the source.

## Verify

- `vp check` and `vp test` pass.

## Never

- Write a JS plugin or a custom rule.
