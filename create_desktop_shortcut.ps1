# Creates a "Qabas" shortcut on the Desktop that launches the app silently (no CMD window).
# Usage (once):  right-click -> Run with PowerShell,  or:  powershell -ExecutionPolicy Bypass -File create_desktop_shortcut.ps1
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$pyw  = Get-Command pythonw.exe -ErrorAction SilentlyContinue
if (-not $pyw) { throw 'pythonw.exe not found in PATH. Install Python for Windows first.' }

$desktop  = [Environment]::GetFolderPath('Desktop')
$lnkPath  = Join-Path $desktop 'Qabas.lnk'
$shell    = New-Object -ComObject WScript.Shell
$lnk      = $shell.CreateShortcut($lnkPath)
$lnk.TargetPath       = $pyw.Source
$lnk.Arguments        = '"' + (Join-Path $here 'launch_qabas.pyw') + '"'
$lnk.WorkingDirectory = $here
$lnk.Description      = 'Qabas - English learning'
$edge = Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
if (Test-Path $edge) { $lnk.IconLocation = "$edge,0" }
$lnk.Save()
Write-Host "Shortcut created: $lnkPath"
