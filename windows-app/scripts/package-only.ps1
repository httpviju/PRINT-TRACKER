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
$standaloneExeOut = Join-Path $root "dist\VIJU-PRINT-TRACKER-$Platform.exe"

if (Test-Path $stageDir) { Remove-Item -Recurse -Force $stageDir }
New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

$appCandidates = @(
    (Join-Path $root "src\VijuPrintTracker.App\bin\$Platform\Release\net48"),
    (Join-Path $root "src\VijuPrintTracker.App\bin\Release\net48")
)
$svcCandidates = @(
    (Join-Path $root "src\VijuPrintTracker.Service\bin\$Platform\Release\net48"),
    (Join-Path $root "src\VijuPrintTracker.Service\bin\Release\net48")
)

$appOut = $appCandidates | Where-Object { Test-Path (Join-Path $_ "VIJU-PRINT-TRACKER.exe") } | Select-Object -First 1
if (-not $appOut) {
    throw "VIJU-PRINT-TRACKER.exe not found for $Platform. Checked: $($appCandidates -join ', ')"
}

$svcOut = $svcCandidates | Where-Object { Test-Path (Join-Path $_ "VijuPrintTracker.Service.exe") } | Select-Object -First 1
if (-not $svcOut) {
    throw "VijuPrintTracker.Service.exe not found for $Platform. Checked: $($svcCandidates -join ', ')"
}

Copy-Item -Path (Join-Path $appOut "*") -Destination $stageDir -Recurse -Force
Copy-Item -Path (Join-Path $svcOut "VijuPrintTracker.Service.exe") -Destination $stageDir -Force
Copy-Item -Path (Join-Path $root "README.md") -Destination $stageDir -Force
Copy-Item -Path (Join-Path $root "LICENSE") -Destination $stageDir -Force
Copy-Item -Path (Join-Path $root "docs\WIN7_COMPATIBILITY.md") -Destination $stageDir -Force

# Also publish standalone EXE directly inside dist\ for direct GitHub Release asset listing
Copy-Item -Path (Join-Path $appOut "VIJU-PRINT-TRACKER.exe") -Destination $standaloneExeOut -Force

if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
Compress-Archive -Path (Join-Path $stageDir "*") -DestinationPath $zipPath -CompressionLevel Optimal

Write-Host "Packaged $zipPath (v$Version)"
Write-Host "Copied standalone EXE: $standaloneExeOut"
