param([string]$Destination='E:\ChessServer')
$ErrorActionPreference='Stop'
$sourceRoot=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw '请先安装 Node.js 22.12 或更新版本 https://nodejs.org' }
Set-Location -LiteralPath $sourceRoot
& npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw '安装依赖失败' }
$oldDefault=$env:VITE_SERVER_URL
try { $env:VITE_SERVER_URL=''; & npm.cmd run build; if ($LASTEXITCODE -ne 0) { throw '构建失败' } }
finally { $env:VITE_SERVER_URL=$oldDefault }
New-Item -ItemType Directory -Path $Destination -Force | Out-Null
$resolvedDestination=(Resolve-Path -LiteralPath $Destination).Path
if ($resolvedDestination -eq $sourceRoot) { throw '请选择源码目录以外的部署目录' }
foreach($name in @('server','admin','dist')) {
  New-Item -ItemType Directory -Path (Join-Path $Destination $name) -Force | Out-Null
  Copy-Item -Path (Join-Path $sourceRoot "$name\*") -Destination (Join-Path $Destination $name) -Recurse -Force
}
Copy-Item -LiteralPath (Join-Path $sourceRoot 'package.json'),(Join-Path $sourceRoot 'package-lock.json') -Destination $Destination -Force
foreach($name in @('data','logs','tools')) { New-Item -ItemType Directory -Path (Join-Path $Destination $name) -Force | Out-Null }
$envFile=Join-Path $Destination 'runtime.env'
if (!(Test-Path -LiteralPath $envFile)) {
  @('PORT=31880',"DATA_DIR=$($resolvedDestination.Replace('\','/'))/data",'ALLOWED_ORIGINS=https://shark-azz.github.io') | Set-Content -LiteralPath $envFile -Encoding utf8
}
Copy-Item -Path (Join-Path $sourceRoot 'deploy\windows\*.cmd') -Destination $Destination -Force
$tunnelTool=Join-Path $Destination 'tools\cloudflared.exe'
if (!(Test-Path -LiteralPath $tunnelTool)) {
  Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $tunnelTool
}
Set-Location -LiteralPath $Destination
& npm.cmd ci --omit=dev
if ($LASTEXITCODE -ne 0) { throw '后端安装失败' }
Write-Host "安装完成：$Destination。运行 启动管理面板.cmd，再在面板点击启动服务。"
Write-Host '已有棋局数据和 runtime.env 保留。升级前请先在面板停止服务，升级后重新启动。'
