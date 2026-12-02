param(
    [string]$Message = ""
)

$ErrorActionPreference = "Stop"

# ==============================================================================
# CONFIGURATION DU LXC DOCKGE (StartBunch)
# ==============================================================================
$ServerUser = "alex"                            # Utilisateur SSH du LXC Dockge (souvent root sur Proxmox)
$ServerHost = "192.168.1.105"                   # IP du LXC Dockge
$RemoteDir  = "/opt/stacks/startbunch"          # Dossier des stacks Dockge
$GitBranch  = "main"                            # Branche Git à déployer
# ==============================================================================

function Write-Step {
    param([string]$Text)
    Write-Host "`n==> $Text" -ForegroundColor Cyan
}

# Vérifier qu'on est bien dans un dépôt Git
if (-not (Test-Path ".git")) {
    Write-Host "Erreur : ce script doit être exécuté à la racine du dépôt Git." -ForegroundColor Red
    exit 1
}

# 1. Vérifier les modifications locales et faire le commit si nécessaire
Write-Step "Vérification de l'état Git local..."
$gitStatus = git status --porcelain

if ($gitStatus) {
    if ([string]::IsNullOrWhiteSpace($Message)) {
        $inputMsg = Read-Host "Message de commit (laisser vide pour un message automatique)"
        if ([string]::IsNullOrWhiteSpace($inputMsg)) {
            $Message = "deploy: mise à jour $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
        } else {
            $Message = $inputMsg
        }
    }

    Write-Step "Ajout et commit des modifications..."
    git add -A
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    git commit -m "$Message"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
    Write-Host "Aucune modification locale à commiter. Poursuite du push et du déploiement." -ForegroundColor Yellow
}

# 2. Push vers GitHub
Write-Step "Envoi vers GitHub (origin/$GitBranch)..."
git push origin $GitBranch
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erreur lors du git push." -ForegroundColor Red
    exit $LASTEXITCODE
}

# 3. Déploiement distant via SSH sur le LXC Dockge
Write-Step "Connexion SSH à ${ServerUser}@${ServerHost} et reconstruction Docker..."
$remoteCommand = "cd $RemoteDir && git pull origin $GitBranch && docker compose up -d --build"

ssh "${ServerUser}@${ServerHost}" $remoteCommand
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erreur lors du déploiement sur le LXC Dockge." -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host "`nDéploiement de StartBunch terminé avec succès !" -ForegroundColor Green