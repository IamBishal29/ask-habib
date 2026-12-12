# setup-git.ps1 - one-time git + GitHub setup for AskHabib.
# Run from PowerShell:
#   powershell -ExecutionPolicy Bypass -File C:\Workspace\Projects\AskHabib\setup-git.ps1

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

# 0. GitHub CLI must be signed in
gh auth status *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Signing in to GitHub first..." -ForegroundColor Cyan
    gh auth login
}

# 1. Claude Code reads its skills and settings from .claude
if (Test-Path 'claude-kit') {
    if (Test-Path '.claude') { Write-Host ".claude already exists; leaving claude-kit as is" -ForegroundColor Yellow }
    else { Rename-Item 'claude-kit' '.claude'; Write-Host "[done] claude-kit -> .claude" -ForegroundColor Green }
}

# 2. Git repo with a per-repo identity.
#    Uses your GitHub no-reply email so your real email is not public in commit history.
if (-not (Test-Path '.git')) { git init -b main | Out-Null; Write-Host "[done] git init (main)" -ForegroundColor Green }
$login = gh api user --jq .login
$id    = gh api user --jq .id
$name  = gh api user --jq .name
if (-not $name) { $name = 'Syed Ahasan Habib' }
git config user.name  "$name"
git config user.email "$id+$login@users.noreply.github.com"
git config core.autocrlf true
Write-Host "[done] git identity: $name <$id+$login@users.noreply.github.com>" -ForegroundColor Green

# 3. First commit (the only one that goes straight to main)
git add .
git commit -m "chore: add agent kit and PRD" | Out-Null
Write-Host "[done] initial commit" -ForegroundColor Green

# 4. Create the public GitHub repo and push
gh repo create ask-habib --public --source . --remote origin --push --description "AskHabib: my portfolio as an AI chat, grounded in my CV"
Write-Host ""
Write-Host "Repo: https://github.com/$login/ask-habib" -ForegroundColor Green
Write-Host "Next: run 'claude' in this folder and type /kickoff" -ForegroundColor Green
