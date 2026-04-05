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

function Reset-ElectronBuilderCache {
  $cachePath = Join-Path $env:LOCALAPPDATA "electron-builder\Cache\winCodeSign"
  if (Test-Path $cachePath) {
    Remove-Item -Path $cachePath -Recurse -Force
  }
}

if (-not (Test-DeveloperModeEnabled)) {
  Write-Host "Windows Developer Mode nao esta habilitado." -ForegroundColor Yellow
  Write-Host "Habilite em: Configuracoes > Privacidade e seguranca > Para desenvolvedores." -ForegroundColor Yellow
  Write-Host "Ou execute este script em um PowerShell aberto como Administrador." -ForegroundColor Yellow
  exit 1
}

Write-Host "Limpando cache do electron-builder..." -ForegroundColor Cyan
Reset-ElectronBuilderCache

Write-Host "Instalando dependencias..." -ForegroundColor Cyan
npm install

Write-Host "Gerando executavel e instalador Windows..." -ForegroundColor Cyan
npm run dist

Write-Host "Build concluido. Verifique a pasta dist/." -ForegroundColor Green
