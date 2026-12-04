$ErrorActionPreference = "Stop"

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$PsExe = (Get-Process -Id $PID).Path

function Ensure-Dependencies {
    param(
        [string]$Name,
        [string]$Dir
    )
    if (-not (Test-Path (Join-Path $Dir "node_modules"))) {
        Write-Host "==> Installation des dépendances $Name..." -ForegroundColor Cyan
        Push-Location $Dir
        try {
            npm install
            if ($LASTEXITCODE -ne 0) {
                throw "Échec de npm install dans $Dir"
            }
        } finally {
            Pop-Location
        }
    }
}

Ensure-Dependencies -Name "backend" -Dir $BackendDir
Ensure-Dependencies -Name "frontend" -Dir $FrontendDir

Write-Host "==> Lancement du Backend (http://localhost:3000)..." -ForegroundColor Cyan
Start-Process -FilePath $PsExe -WorkingDirectory $BackendDir -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'StartBunch Backend (:3000)'; npm run dev"
)

Write-Host "==> Lancement du Frontend (http://localhost:5173)..." -ForegroundColor Cyan
Start-Process -FilePath $PsExe -WorkingDirectory $FrontendDir -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'StartBunch Frontend (:5173)'; npm run dev"
)

Write-Host "`nStartBunch est lancé !" -ForegroundColor Green
Write-Host "  - Application : http://localhost:5173"
Write-Host "  - API Backend : http://localhost:3000"
