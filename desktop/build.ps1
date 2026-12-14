param([string]$Output='E:\BoardGamesNext\app\NightChessPanel.exe')
$ErrorActionPreference='Stop'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'Windows .NET Framework 4.x compiler is required' }
New-Item -ItemType Directory -Path (Split-Path -Parent $Output) -Force | Out-Null
& $compiler /nologo /target:winexe /optimize+ /codepage:65001 "/out:$Output" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /reference:System.Security.dll (Join-Path $PSScriptRoot 'NightChessPanel.cs') (Join-Path $PSScriptRoot 'PanelFeedback.cs')
if ($LASTEXITCODE -ne 0) { throw 'Native panel compilation failed' }
Write-Host "Created native Windows panel: $Output"
