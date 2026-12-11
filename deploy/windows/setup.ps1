param([string]$Destination='E:\BoardGamesNext\app')
$ErrorActionPreference='Stop'
$sourceRoot=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 22.12 or later: https://nodejs.org' }
Set-Location -LiteralPath $sourceRoot
& npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed' }
New-Item -ItemType Directory -Path $Destination -Force | Out-Null
$resolvedDestination=(Resolve-Path -LiteralPath $Destination).Path
if ($resolvedDestination -eq $sourceRoot) { throw 'Destination must differ from source checkout' }
& node (Join-Path $sourceRoot 'scripts/setup-discovery.mjs') (Join-Path $Destination 'data')
if ($LASTEXITCODE -ne 0) { throw 'Automatic connection setup failed' }
$oldDefault=$env:VITE_SERVER_URL
try { $env:VITE_SERVER_URL=''; & npm.cmd run build; if ($LASTEXITCODE -ne 0) { throw 'Build failed' } }
finally { $env:VITE_SERVER_URL=$oldDefault }
foreach($name in @('server','admin','shared','dist')) {
  New-Item -ItemType Directory -Path (Join-Path $Destination $name) -Force | Out-Null
  Copy-Item -Path (Join-Path $sourceRoot "$name\*") -Destination (Join-Path $Destination $name) -Recurse -Force
}
Copy-Item -LiteralPath (Join-Path $sourceRoot 'package.json'),(Join-Path $sourceRoot 'package-lock.json') -Destination $Destination -Force
foreach($name in @('data','logs','tools')) { New-Item -ItemType Directory -Path (Join-Path $Destination $name) -Force | Out-Null }
$envFile=Join-Path $Destination 'runtime.env'
if (!(Test-Path -LiteralPath $envFile)) {
  @('PORT=42880',"DATA_DIR=$($resolvedDestination.Replace('\','/'))/data",'ALLOWED_ORIGINS=https://shark-azz.github.io') | Set-Content -LiteralPath $envFile -Encoding utf8
}
Copy-Item -Path (Join-Path $sourceRoot 'deploy\windows\*.cmd') -Destination $Destination -Force
$tunnelTool=Join-Path $Destination 'tools\cloudflared.exe'
if (!(Test-Path -LiteralPath $tunnelTool)) {
  Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $tunnelTool
}
Set-Location -LiteralPath $Destination
& npm.cmd ci --omit=dev
if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed' }
Write-Host "Installed to $Destination. Launch NightChessPanel.exe."
Write-Host 'Existing data and runtime.env are preserved. Stop services before upgrading, then restart.'

& (Join-Path $sourceRoot "desktop\build.ps1") -Output (Join-Path $Destination "NightChessPanel.exe")

Write-Host 'For your own GitHub deployment, publish shared/discovery-config.json generated for this computer. Never upload data/discovery-key.json.'
