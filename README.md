# VIJU PRINT TRACKER

Lightweight Windows desktop utility that monitors installed printers and automatically counts printing activity on **Windows 7 SP1 (32-bit & 64-bit)**, **Windows 10**, and **Windows 11**.

This repository contains:
1. **`windows-app/`** — Complete **C# / .NET Framework 4.8** Windows desktop solution (Win32 Print Spooler API, PrintService Event Log ID 307 monitor, SQLite local database, Windows Service + System Tray, WinForms dashboard, MSTest tests, Inno Setup installer, and PowerShell build scripts).
2. **`src/`** — Interactive web dashboard simulator and repository exporter for testing print tracking logic, 7-day cleanup, deduplication, and browsing/downloading the C# source files.
3. **`.github/workflows/release.yml`** — Automated GitHub Actions workflow that builds `x86` and `x64` Release binaries on `windows-latest`, runs tests, and publishes assets directly to **GitHub Releases**.

---

## Features

- **Automatic Printer Detection**: Detects local USB and network printers independently via `winspool.drv` (`EnumPrintersW`).
- **Strict Counter Separation**: Tracks **Total Print Jobs**, **Total Requested Copies**, **Total Requested Pages**, and **Confirmed Completed Pages** separately — never mixing jobs, copies, and pages.
- **Honest Driver Reporting**: Displays `Unknown` when a printer driver does not report physical page counts or start/completion timestamps. Never invents data.
- **Paper Size Tracking**: Supports `A4`, `A3`, `A5`, `Letter`, `Legal`, and `Custom` via Win32 `DEVMODEW` codes and dimensions.
- **Detailed History & Daily Reports**: Searchable, filterable print history (`Date | Time | Printer | Document | Paper Size | Copies | Pages | Status`), first/last print time of the day, job duration (when available), and CSV export.
- **7-Day Rolling SQLite Retention**: Stores data locally at `C:\ProgramData\VIJU Print Tracker\print_tracker.db` (WAL journaling, transactional upserts, duplicate prevention, integrity check, automatic daily deletion of records older than 7 days while preserving printer configs and settings).
- **Lightweight Background Operation**: Windows Service with `sc.exe` crash recovery + non-admin System Tray & WinForms dashboard (`asInvoker` manifest).
- **Offline & Private**: Never captures document contents. No telemetry, ads, accounts, or internet requirement.

---

## Download from GitHub Releases

Pushing to `main` (changing `windows-app/**` or `.github/workflows/release.yml`), pushing a `v*` tag, or clicking **Actions → Run workflow** automatically builds and publishes these 4 assets under **Releases**:

- `VIJU-PRINT-TRACKER-x86.exe` (32-bit binary)
- `VIJU-PRINT-TRACKER-x64.exe` (64-bit binary)
- `VIJU-PRINT-TRACKER-Windows-x86.zip` (recommended portable 32-bit package with `SQLite.Interop.dll` and `VijuPrintTracker.Service.exe`)
- `VIJU-PRINT-TRACKER-Windows-x64.zip` (recommended portable 64-bit package with `SQLite.Interop.dll` and `VijuPrintTracker.Service.exe`)

> **Recommended:** Download the **`.zip`** package matching your Windows architecture (32-bit or 64-bit) so native `SQLite.Interop.dll` stays next to `VIJU-PRINT-TRACKER.exe`.

---

## Windows 7 SP1 Prerequisites

- Windows 10 (1903+) and Windows 11 include **.NET Framework 4.8** built-in.
- On stock **Windows 7 SP1**, install:
  1. **KB4474419** (SHA-2 code signing support)
  2. **KB4490628** (Servicing stack update)
  3. **.NET Framework 4.8 Offline Installer**

See [`windows-app/docs/WIN7_COMPATIBILITY.md`](windows-app/docs/WIN7_COMPATIBILITY.md) for API notes and verification checklist.

---

## Installation & Background Service Setup

### Portable / Non-Admin Tray Mode
1. Extract `VIJU-PRINT-TRACKER-Windows-x86.zip` or `VIJU-PRINT-TRACKER-Windows-x64.zip`.
2. Run `VIJU-PRINT-TRACKER.exe`.
3. Optionally enable **Start automatically with Windows** inside Settings.

### Background Windows Service Mode (Recommended)
Run in an **Administrator** Command Prompt after extracting to `C:\Program Files\VIJU Print Tracker\`:

```cmd
wevtutil sl Microsoft-Windows-PrintService/Operational /e:true
sc create VijuPrintTracker binPath= "\"C:\Program Files\VIJU Print Tracker\VijuPrintTracker.Service.exe\"" start= auto DisplayName= "VIJU Print Tracker Monitoring Service"
sc failure VijuPrintTracker reset= 86400 actions= restart/5000/restart/10000/restart/30000
sc start VijuPrintTracker
```

To uninstall the service:
```cmd
sc stop VijuPrintTracker
sc delete VijuPrintTracker
```

Optional Inno Setup installer script: `windows-app/installer/VijuPrintTracker.iss`.

---

## Build Locally (Windows)

Using PowerShell with Visual Studio 2022 or MSBuild Tools:

```powershell
cd windows-app
.\scripts\build.ps1 -Version "1.0.0"
```

Outputs are generated inside `windows-app\dist\`.

---

## Run Interactive Web Dashboard Simulator

```bash
npm install
npm run dev
```

Run core logic unit tests:
```bash
npx --yes tsx --test src/lib/printEngine.test.ts
```

---

## License

MIT License — see [`windows-app/LICENSE`](windows-app/LICENSE).
