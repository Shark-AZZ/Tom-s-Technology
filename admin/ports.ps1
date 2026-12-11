param([ValidateSet('Inspect','Release')][string]$Mode='Inspect',[switch]$GameOnly)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
$appRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
function IsNightProcess($item,[int]$portNumber) {
 if (!$item -or $item.Name -notmatch '^node(\.exe)?$') { return $false }
 $entry=Join-Path $appRoot $(if($portNumber -eq 42880){'server\index.js'}else{'admin\index.js'})
 $pattern='(^|[\s"])'+[regex]::Escape($entry)+'($|[\s"])'
 return [bool]($item.CommandLine.Replace('/','\') -match $pattern)
}
$connections=@(Get-NetTCPConnection -State Listen -ErrorAction Stop | Where-Object {$_.LocalPort -in @(42880,42881)})
$ports=@();$released=@();$blocked=@()
foreach($number in @(42880,42881)) {
 $rows=@($connections | Where-Object {$_.LocalPort -eq $number})
 foreach($owner in @($rows | Select-Object -ExpandProperty OwningProcess -Unique)) {
  $item=Get-CimInstance Win32_Process -Filter "ProcessId=$owner" -ErrorAction SilentlyContinue
  $owned=IsNightProcess $item $number
  if($Mode -eq 'Release' -and (!$GameOnly -or $number -eq 42880)) {
   if($owned -and $owner -ne $PID) {
    # Re-read identity immediately before terminating: a recycled PID must never
    # let the panel terminate an unrelated application.
    $fresh=Get-CimInstance Win32_Process -Filter "ProcessId=$owner" -ErrorAction SilentlyContinue
    if($fresh -and $fresh.CreationDate -eq $item.CreationDate -and (IsNightProcess $fresh $number)) {Stop-Process -Id $owner -ErrorAction Stop;$released+=@{port=$number;pid=$owner}}
   } else {$blocked+=@{port=$number;pid=$owner;name=$item.Name}}
  }
  $ports+=@{port=$number;pid=$owner;name=$item.Name;owned=$owned;state='listening'}
 }
 if(!$rows.Count){$ports+=@{port=$number;pid=0;name='';owned=$false;state='free'}}
}
@{ports=$ports;released=$released;blocked=$blocked} | ConvertTo-Json -Depth 4 -Compress
