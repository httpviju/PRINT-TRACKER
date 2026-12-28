param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("x86", "x64")]
    [string]$Platform,
    [string]$Version = "1.0.0"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$stageDir = Join-Path $root "dist\stage-$Platform"
$zipPath = Join-Path $root "dist\VIJU-PRINT-TRACKER-Windows-$Platform.zip"

if (Test-Path $stageDir) { Remove-Item -Recurse -Force $stageDir }
New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

$appOut = Join-Path $root "src\VijuPrintTracker.App\bin\$Platform\Release\net48"
$svcOut = Join-Path $root "src\VijuPrintTracker.Service\bin\$Platform\Release\net48"

Copy-Item -Path (Join-Path $appOut "*") -Destination $stageDir -Recurse -Force
Copy-Item -Path (Join-Path $svcOut "VijuPrintTracker.Service.exe") -Destination $stageDir -Force
Copy-Item -Path (Join-Path $root "README.md") -Destination $stageDir -Force
Copy-Item -Path (Join-Path $root "LICENSE") -Destination $stageDir -Force
Copy-Item -Path (Join-Path $root "docs\WIN7_COMPATIBILITY.md") -Destination $stageDir -Force

if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
Compress-Archive -Path (Join-Path $stageDir "*") -DestinationPath $zipPath -CompressionLevel Optimal

Write-Host "Packaged $zipPath (v$Version)"
