param(
    [string]$Version = "1.0.0"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "Restoring NuGet packages..."
nuget restore VijuPrintTracker.sln

foreach ($platform in @("x86", "x64")) {
    Write-Host "Building Release ($platform)..."
    msbuild VijuPrintTracker.sln /p:Configuration=Release /p:Platform=$platform /p:Deterministic=true /m

    Write-Host "Running unit tests ($platform)..."
    dotnet test tests\VijuPrintTracker.Tests\VijuPrintTracker.Tests.csproj -c Release --no-build -p:Platform=$platform

    Write-Host "Packaging ZIP ($platform)..."
    & "$PSScriptRoot\package-only.ps1" -Platform $platform -Version $Version
}

Write-Host "Done. Release archives are inside dist\."
