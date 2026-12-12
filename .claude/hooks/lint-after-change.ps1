# PostToolUse on Edit|Write: runs Oxlint on the file the agent just changed.
try {
  $hookInput = [Console]::In.ReadToEnd() | ConvertFrom-Json
} catch {
  exit 0
}
$file = $hookInput.tool_input.file_path
if (-not $file -or $file -notmatch '\.(ts|tsx|js|jsx)$') { exit 0 }
if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { exit 0 }

$projectDir = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { '.' }
Set-Location $projectDir

$output = vp lint $file 2>&1 | Out-String
if ($LASTEXITCODE -ne 0) {
  [Console]::Error.WriteLine("Lint failed on ${file}:")
  [Console]::Error.WriteLine($output)
  exit 2
}
exit 0
