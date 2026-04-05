$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

function Test-DeveloperModeEnabled {
  try {
    $value = Get-ItemPropertyValue -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock" -Name "AllowDevelopmentWithoutDevLicense"
    return $value -eq 1
  } catch {
    return $false
  }
}

if (-not (Test-DeveloperModeEnabled)) {
  Write-Host "Windows Developer Mode nao esta habilitado." -ForegroundColor Yellow
  Write-Host "Habilite em: Configuracoes > Privacidade e seguranca > Para desenvolvedores." -ForegroundColor Yellow
  exit 1
}

npm install
npm run build

Write-Host "Build unpacked concluido em dist/win-unpacked/." -ForegroundColor Green
