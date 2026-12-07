---
name: sync-kit
description: Updates a project's .claude/ from the kit - everything copied the first time, then file by file with the user's approval; what the project keeps different becomes an issue on the kit. Use when the user types "/sync-kit", or asks to install or update the kit in a project.
---

# sync-kit · the kit comes down, differences go up as issues

The kit is the private GitHub repository `drimov/claude-kit`, branch `main`. Read it through `gh` (`gh repo clone drimov/claude-kit <temporary folder> -- --depth 1`), then take its `.claude/`: skills, rules, agents, `settings.json`.

## 1. No `.claude/` in the project

- Copy the kit's `.claude/` as is. Done.

## 2. A `.claude/` exists

1. List the kit's files missing from the project, and those that differ, each with its diff. The project's files absent from the kit and `.claude/settings.local.json` are left alone.
2. ⏸ STOP: for each file, the user takes the kit's version or keeps the project's.
3. Apply the choices.
4. Each project version kept: an issue on `drimov/claude-kit` (`create-issue` skill, label `documentation`) with the file, the diff and why the project keeps it.

## Verify

- Every kit file is in the project, at the version the user chose.
- Every project version kept has its issue on the kit.

## Never

- Overwrite a project file the user did not choose to replace.
- Change the kit directly from a project.
- Commit without being asked.
