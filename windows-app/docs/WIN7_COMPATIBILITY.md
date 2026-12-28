# Windows 7 SP1 Compatibility & API Verification Notes

## Runtime Requirements
- **OS**: Windows 7 SP1 (Build 7601, x86 or x64), Windows 10, Windows 11.
- **.NET Framework 4.8**: Required runtime. Windows 10 (1903+) and Windows 11 include it built-in. On Windows 7 SP1, install Microsoft updates **KB4474419** (SHA-2 code signing support) and **KB4490628** before installing the **.NET Framework 4.8 Offline Installer** (`ndp48-x86-x64-allos-enu.exe`).
- **Why separate x86 and x64 builds?** `System.Data.SQLite` depends on native `SQLite.Interop.dll`, which must match the process bitness. Packaging dedicated x86 and x64 ZIP archives avoids `BadImageFormatException` on Windows 7 32-bit and 64-bit machines.
- **Can .NET Framework 4.8 be embedded inside a single EXE?** No. Microsoft does not support bundling the .NET Framework 4.8 CLR inside a standalone EXE (unlike .NET 6/8 self-contained builds, which drop Windows 7 support on modern versions). Users on Windows 7 SP1 without .NET 4.8 must install the official offline redistributable once.

## Win32 APIs Used (Windows 7 SP1 Safe)
All P/Invoke calls target `winspool.drv` functions available since Windows 2000/XP/7:
- `EnumPrintersW` (Level 2)
- `OpenPrinterW` / `ClosePrinter`
- `EnumJobsW` (Level 2 — provides `pDocument`, `Status`, `TotalPages`, `PagesPrinted`, `Submitted`, `pDevMode`)
- `GetJobW` (Level 2)
- `FindFirstPrinterChangeNotification` / `FindNextPrinterChangeNotification` / `FindClosePrinterChangeNotification`

## APIs Explicitly Avoided for Windows 7 Compatibility
- `Windows.Printing.*` / UWP WinRT Print APIs (Windows 8+/10+ only)
- `System.Printing` WPF PrintQueue (heavier WPF dependency; not required)
- Modern `Microsoft.Data.Sqlite` with newer `e_sqlite3` binaries lacking Win7 CRT exports
- .NET 7 / 8 / 9 runtime (unsupported on Windows 7 SP1)

## PrintService Event Log Caveat on Windows 7
- The `Microsoft-Windows-PrintService/Operational` log is **disabled by default** on Windows 7 SP1.
- Enable it once as Administrator if you want Event ID `307` correlation:
  `wevtutil sl Microsoft-Windows-PrintService/Operational /e:true`
- Even when enabled, **RAW**, **host-based**, and some **XPS** drivers report `TotalPages = 0` or `PagesPrinted = 0` to Windows Spooler. When this occurs, VIJU PRINT TRACKER stores `NULL` in SQLite and displays `Unknown` rather than guessing.

## Verification Checklist Before Release
1. Test on a clean Windows 7 SP1 x86 VM (confirm .NET 4.8 + `SQLite.Interop.dll` loads).
2. Test on a clean Windows 7 SP1 x64 VM (confirm service installs, recovers after `taskkill /F`, and non-admin user can open dashboard).
3. Test on Windows 10 and Windows 11 with at least two printer drivers (one PCL/PS, one PDF/XPS virtual printer).
4. Note: Source code generated in a Linux build environment has NOT been executed on Windows 7 SP1 hardware until those checks are performed.
