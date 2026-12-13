#!/bin/bash
# PostToolUse on Edit|Write: runs Oxlint on the file the agent just changed.
if ! command -v jq >/dev/null 2>&1; then
  echo "lint-after-change: jq is not installed, the file was not linted." >&2
  exit 1
fi
file=$(jq -r '.tool_input.file_path // empty')
case "$file" in
  *.ts|*.tsx|*.js|*.jsx) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 1
if ! output=$(vp lint "$file" 2>&1); then
  echo "Lint failed on $file:" >&2
  echo "$output" >&2
  exit 2
fi
exit 0
