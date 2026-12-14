$ErrorActionPreference = "Continue"

# 1. Add common Windows & Git paths to PATH for this session
$gitPaths = @(
  "C:\Program Files\Git\cmd",
  "C:\Program Files (x86)\Git\cmd",
  "$env:LOCALAPPDATA\Programs\Git\cmd",
  "$env:USERPROFILE\scoop\apps\git\current\cmd"
)
$env:Path = "C:\Windows\System32;C:\Windows\System32\WindowsPowerShell\v1.0;" + ($gitPaths -join ";") + ";$env:Path"

# 2. Install Git via winget if not present
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "Git is not installed yet. Installing Git for Windows via winget..." -ForegroundColor Yellow
  winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
  $env:Path = "C:\Program Files\Git\cmd;$env:LOCALAPPDATA\Programs\Git\cmd;$env:Path"
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: Git is still not available. Install it from https://git-scm.com/download/win and re-run." -ForegroundColor Red
  exit 1
}

Set-Location $PSScriptRoot

# 3. Initialize repository and configure identity if missing
if (-not (Test-Path ".git")) {
  git init
}
git branch -M main

$curName = git config user.name
$curEmail = git config user.email
if (-not $curName) { git config user.name "Y. Venkata Sai" }
if (-not $curEmail) { git config user.email "madhavaguru759@gmail.com" }

# 4. Stage & commit
git add .
$pending = git status --porcelain
if ($pending) {
  git commit -m "SafeRoute Smart Travel Safety App (Web, Android, Firebase)"
} else {
  Write-Host "No new changes to commit." -ForegroundColor Cyan
}

# 5. Set remote and push to GitHub
$existingRemote = git remote get-url origin 2>$null
if ($existingRemote) {
  git remote set-url origin https://github.com/Venkatsai4321/safe-route.git
} else {
  git remote add origin https://github.com/Venkatsai4321/safe-route.git
}

Write-Host "Pushing to https://github.com/Venkatsai4321/safe-route.git ..." -ForegroundColor Green
git push -u origin main

if ($LASTEXITCODE -ne 0) {
  Write-Host "Remote has existing history - pulling with --allow-unrelated-histories and retrying..." -ForegroundColor Yellow
  git pull origin main --allow-unrelated-histories --no-edit
  git push -u origin main
}
