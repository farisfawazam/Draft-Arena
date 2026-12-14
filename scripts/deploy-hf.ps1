param(
  [Parameter(Mandatory = $true)]
  [string]$SpaceUrl,
  [string]$Branch = "main"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("draft-arena-hf-" + [Guid]::NewGuid().ToString("N").Substring(0, 8))

Write-Host "Staging clean backend files for Hugging Face Space in $TempDir..." -ForegroundColor Cyan

try {
  New-Item -ItemType Directory -Path $TempDir -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $TempDir "packages\shared") -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $TempDir "apps\server") -Force | Out-Null

  Copy-Item (Join-Path $RepoRoot "package.json") (Join-Path $TempDir "package.json")
  if (Test-Path (Join-Path $RepoRoot "package-lock.json")) {
    Copy-Item (Join-Path $RepoRoot "package-lock.json") (Join-Path $TempDir "package-lock.json")
  }
  Copy-Item (Join-Path $RepoRoot "tsconfig.base.json") (Join-Path $TempDir "tsconfig.base.json")

  Copy-Item (Join-Path $RepoRoot "packages\shared\package.json") (Join-Path $TempDir "packages\shared\package.json")
  Copy-Item (Join-Path $RepoRoot "packages\shared\tsconfig.json") (Join-Path $TempDir "packages\shared\tsconfig.json")
  Copy-Item (Join-Path $RepoRoot "packages\shared\src") (Join-Path $TempDir "packages\shared\src") -Recurse

  Copy-Item (Join-Path $RepoRoot "apps\server\package.json") (Join-Path $TempDir "apps\server\package.json")
  Copy-Item (Join-Path $RepoRoot "apps\server\tsconfig.json") (Join-Path $TempDir "apps\server\tsconfig.json")
  Copy-Item (Join-Path $RepoRoot "apps\server\prisma") (Join-Path $TempDir "apps\server\prisma") -Recurse
  Copy-Item (Join-Path $RepoRoot "apps\server\src") (Join-Path $TempDir "apps\server\src") -Recurse

  Copy-Item (Join-Path $RepoRoot "apps\server\Dockerfile.hf") (Join-Path $TempDir "Dockerfile")

  $SpaceReadme = @"
---
title: DraftArena Server
emoji: "⚔️"
colorFrom: blue
colorTo: red
sdk: docker
app_port: 7860
pinned: false
---

# DraftArena Real-Time Server

Express + Socket.IO + Prisma backend for DraftArena connected to Neon PostgreSQL.
"@
  Set-Content -Path (Join-Path $TempDir "README.md") -Value $SpaceReadme -Encoding UTF8

  Push-Location $TempDir
  try {
    git init | Out-Null
    git config user.name (git -C $RepoRoot config user.name)
    git config user.email (git -C $RepoRoot config user.email)
    git add .
    git commit -m "Deploy DraftArena backend to Hugging Face Spaces" | Out-Null
    Write-Host "Pushing backend to $SpaceUrl ($Branch)..." -ForegroundColor Cyan
    git push --force $SpaceUrl "HEAD:$Branch"
    if ($LASTEXITCODE -ne 0) {
      throw "git push to Hugging Face Space failed with exit code $LASTEXITCODE"
    }
  }
  finally {
    Pop-Location
  }

  Write-Host "Hugging Face Space push complete!" -ForegroundColor Green
}
finally {
  if (Test-Path $TempDir) {
    Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
