---
name: init-project
description: Starts a project on the house stack, from a folder holding only .claude/ to a project ready for the design system - TanStack Start and Vite+, Nitro, shadcn on Base UI, tests, lint, vulnerabilities fixed, then Git and GitHub. Use when the user types "/init-project", or asks to start, create or initialize a project.
---

# init-project · from an empty folder to a ready project

Tooling only: no authentication, no data layer, no business code. They come from the stories.
Every tool command is checked against its docs or its `--help` before it runs, never from memory. Dependencies are taken at their latest version of the day.

## 1. Check and ask

- The folder holds only `.claude/`; otherwise stop and ask.
- `vp --version`, `git --version`, `gh auth status`.
- Ask, with a recommendation: the project name (kebab-case, by default the folder's name) and the GitHub owner.
- ⏸ STOP: the user confirms.

## 2. Create

- TanStack Start (file router, Tailwind, pnpm, no examples), then Vite+ on it. Delete the starter's example routes and components.
- The import alias is `@/*` → `src/*` (`tsconfig.json` paths), shadcn's default: the rules and the lint restrictions use it.
- `package.json`: pnpm and Node pinned (`packageManager`, `devEngines.runtime`); `vite` overridden to `@voidzero-dev/vite-plus-core`, bumped together with `vite-plus`; the scripts `test:e2e`, `db:generate`, `db:migrate`, `db:reset` reserved for the stories.
- `vite.config.ts`: the `nitro()` plugin; `routeFileIgnorePattern: "__tests__"`; devtools closed in production; Vitest with two projects, `node` (`*.test.ts`) and `dom` (`*.test.tsx`, jsdom), 100% coverage on `src/services/**/*.service.ts`.

## 3. Vulnerabilities

- `pnpm audit`. Each advisory: bump a direct dependency to its fixed version; for an indirect one, `pnpm audit --fix`, which adds an override.
- Run it again until the audit is empty. An advisory with no fix: report it to the user.

## 4. UI base

- shadcn on Base UI; `button`, `input`, `label`, `sonner`, `card`. The others come with the screens.
- A light and dark `theme-provider`; the neutral shadcn tokens in `src/styles.css`, which the `design-system` skill replaces.
- The `/design-system` route: every token and every component of `src/components/ui/`.
- `src/__tests__/theme.test.ts`: every token of `:root` exists in `.dark`.
- The shared labels module (domain values and business errors), empty.

## 5. End-to-end tests

- Playwright, Chromium installed through `vp exec playwright`; specs in `e2e/`, results in `e2e/.results`.
- `e2e/responsive.spec.ts`: every route without a parameter, at every "overflow at" width of the `ui` rule; the page never scrolls horizontally (`scrollWidth <= clientWidth`).

## 6. Lint

- Run the `init-lint` skill, then `enforce-rules`.

## 7. Project files

- `.gitignore`: add `*.db*`, `.env.local`, `e2e/.results`, `.claude/settings.local.json`.
- `.env.example`, empty for now.
- `README.md`: the name, one line, the commands (`pnpm install`, copy `.env.example` to `.env.local`, `vp dev`, `vp check`, `vp test`, `vp run test:e2e`, `vp build`), an empty "Visuals" table.
- `CLAUDE.md` from `templates/CLAUDE.md`, `<project>` replaced; the Vite+ block kept as Vite+ writes it.

## 8. Git and GitHub

1. ⏸ STOP: the user approves the commit.
2. `git init`, one commit `chore: init <project>` (`write-commit` skill) on `main`, then `dev` from `main`.
3. Run the `init-github` skill.

## Verify

- `vp check`, `vp test`, `vp run test:e2e` and `vp build` pass.
- `pnpm audit` is empty, or each remaining advisory was reported.
- `vp dev`: `/design-system` in light and dark.

## Never

- Claim a check that was not run.
