# VIJU PRINT TRACKER

Lightweight Windows desktop utility for monitoring installed printers and counting print jobs, requested copies, requested pages, and confirmed output (when reported by the printer driver or Windows PrintService Event Log).

## Target Operating Systems
- Windows 7 SP1 (32-bit x86 and 64-bit x64) — requires .NET Framework 4.8 and SHA-2 signing update (KB4474419)
- Windows 10 (x86 / x64)
- Windows 11 (x64)

## Architecture
- **VijuPrintTracker.Core** — Pure models, paper-size classifier (`DMPAPER_*` + dimensions), deduplication key builder, strict counter separation, 7-day rolling retention policy.
- **VijuPrintTracker.Infrastructure** — Win32 Print Spooler P/Invoke (`winspool.drv`), `PrintService/Operational` Event Log monitor (Event IDs 307/801/805/842), dual-source correlation engine, SQLite repository (`System.Data.SQLite`, WAL mode, integrity recovery) at `C:\ProgramData\VIJU Print Tracker\print_tracker.db`.
- **VijuPrintTracker.Service** — Headless Windows Service (`LocalSystem`) with automatic `sc.exe` crash recovery so monitoring continues when the dashboard is closed or no user is signed in.
- **VijuPrintTracker.App** — Lightweight Windows Forms dashboard + system tray icon (`asInvoker` manifest — no admin elevation required for viewing).
- **VijuPrintTracker.Tests** — MSTest unit and integration tests using simulated print events (never sends physical print jobs).

## Build Commands (Windows with Visual Studio 2022 / Build Tools)

```powershell
# Restore NuGet packages and build both x86 and x64 Release packages
.\scripts\build.ps1 -Version "1.0.0"

# Or run MSBuild directly
nuget restore VijuPrintTracker.sln
msbuild VijuPrintTracker.sln /p:Configuration=Release /p:Platform=x86
msbuild VijuPrintTracker.sln /p:Configuration=Release /p:Platform=x64
```

## Outputs
Separate architecture packages are produced because `SQLite.Interop.dll` is native code:
- `dist\VIJU-PRINT-TRACKER-x86.exe` (32-bit standalone app binary — place with DLLs from the x86 ZIP when running)
- `dist\VIJU-PRINT-TRACKER-x64.exe` (64-bit standalone app binary — place with DLLs from the x64 ZIP when running)
- `dist\VIJU-PRINT-TRACKER-Windows-x86.zip` (complete portable package: `VIJU-PRINT-TRACKER.exe` + `VijuPrintTracker.Service.exe` + x86 native SQLite interop)
- `dist\VIJU-PRINT-TRACKER-Windows-x64.zip` (complete portable package: `VIJU-PRINT-TRACKER.exe` + `VijuPrintTracker.Service.exe` + x64 native SQLite interop)

## Installation & Uninstallation
### Portable / Non-Admin Mode
1. Extract the ZIP matching your Windows architecture (x86 or x64).
2. Run `VIJU-PRINT-TRACKER.exe` — optionally enable **Start with Windows (Tray)** in Settings.

### Background Windows Service Mode (Recommended)
Run from an **elevated** Command Prompt:
```cmd
sc create VijuPrintTracker binPath= "\"C:\Program Files\VIJU Print Tracker\VijuPrintTracker.Service.exe\"" start= auto DisplayName= "VIJU Print Tracker Monitoring Service"
sc failure VijuPrintTracker reset= 86400 actions= restart/5000/restart/10000/restart/30000
sc start VijuPrintTracker
```
Optional Inno Setup installer script: `installer\VijuPrintTracker.iss`.

To uninstall the service:
```cmd
sc stop VijuPrintTracker
sc delete VijuPrintTracker
```
Delete `C:\ProgramData\VIJU Print Tracker\` only if you want to remove stored history.

## GitHub Release Automation
Push a version tag to trigger `.github/workflows/release.yml`:
```bash
git tag v1.0.0
git push origin v1.0.0
```
GitHub Actions restores dependencies, compiles x86 and x64 Release builds on `windows-latest`, executes simulated tests, creates both ZIP archives, and publishes release assets.

## Important Compatibility Honesty
See `docs/WIN7_COMPATIBILITY.md` for Windows 7 SP1 prerequisites and driver limitations.
- This repository does **not** fabricate driver page counts or physical print completion timestamps; unavailable values are stored as `NULL` and displayed as `Unknown`.
- Windows 7 SP1 builds target `.NET Framework 4.8`, which must be installed on Windows 7 SP1 (it is not preinstalled on stock Windows 7). A single zero-dependency executable that embeds the entire .NET Framework 4.8 runtime is not technically supported by Microsoft.
- Verify on a real Windows 7 SP1 VM/PC before labeling a release as Windows 7 tested.

## Privacy
No document content is captured. No telemetry, ads, cloud sync, or internet connection is used.
