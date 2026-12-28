import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadRepositoryZip } from '../lib/repoFiles';

export function PackagingView() {
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const handleDownload = async () => {
    const res = await downloadRepositoryZip();
    setDownloadMsg(`Exported ${res.fileName} containing ${res.fileCount} source, test, installer, and workflow files.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#D8DFE8] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            Packaging &amp; Releases
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Build commands, Windows 7 SP1 compatibility notes, and GitHub Actions release automation.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Download Repository ZIP
        </button>
      </div>

      {downloadMsg && (
        <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A]" role="status">
          {downloadMsg}
        </div>
      )}

      <section className="rounded border border-[#D8DFE8] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Verification &amp; Runtime Honesty</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#334155]">
          This workspace runs on a Linux container without MSBuild, .NET Framework 4.8, or Windows 7 SP1 hardware. All C#, SQLite, WinForms, Inno Setup, and GitHub Actions files are generated and ready to compile, but native Windows binaries (<span className="font-mono text-xs">VIJU-PRINT-TRACKER.exe</span>) and Windows 7 compatibility must be built and verified on a Windows host or GitHub Actions <span className="font-mono text-xs">windows-latest</span> runner.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded border border-[#D8DFE8] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">OS Compatibility Matrix</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-3 py-2 font-medium">Windows Version</th>
                  <th className="px-3 py-2 font-medium">Package</th>
                  <th className="px-3 py-2 font-medium">Prerequisite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#334155]">
                <tr>
                  <td className="px-3 py-2 font-medium text-[#0F172A]">Windows 7 SP1 (32-bit)</td>
                  <td className="px-3 py-2 font-mono">x86 ZIP</td>
                  <td className="px-3 py-2">KB4474419 + KB4490628 + .NET 4.8 offline installer</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-[#0F172A]">Windows 7 SP1 (64-bit)</td>
                  <td className="px-3 py-2 font-mono">x64 ZIP</td>
                  <td className="px-3 py-2">KB4474419 + KB4490628 + .NET 4.8 offline installer</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-[#0F172A]">Windows 10 (x86/x64)</td>
                  <td className="px-3 py-2 font-mono">x86 / x64 ZIP</td>
                  <td className="px-3 py-2">.NET 4.8 built-in on 1903+</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-[#0F172A]">Windows 11 (x64)</td>
                  <td className="px-3 py-2 font-mono">x64 ZIP</td>
                  <td className="px-3 py-2">.NET 4.8 built-in</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[#64748B]">
            Separate x86 and x64 archives are shipped because native <span className="font-mono">SQLite.Interop.dll</span> must match process architecture. Microsoft does not support embedding the full .NET Framework 4.8 CLR into a single standalone EXE.
          </p>
        </section>

        <section className="space-y-3 rounded border border-[#D8DFE8] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">Exact Windows Build &amp; Release Commands</h2>
          <pre className="overflow-x-auto rounded bg-[#0F172A] p-3.5 font-mono text-xs leading-relaxed text-[#E2E8F0]">
{`# 1. Build both x86 and x64 Release ZIPs locally
.\\scripts\\build.ps1 -Version "1.0.0"

# 2. Trigger automated GitHub Actions Release
git init
git add .
git commit -m "Initial VIJU PRINT TRACKER v1.0.0"
git tag v1.0.0
git push origin main --tags`}
          </pre>
          <p className="text-xs text-[#475569]">
            Push a <span className="font-mono">v*</span> tag — or click <strong>Run workflow</strong> in GitHub Actions (default tag <span className="font-mono">v1.0.0</span>) — to publish all 4 assets directly inside <strong>Releases</strong>:
          </p>
          <ul className="space-y-1 font-mono text-xs text-[#0F172A]">
            <li>VIJU-PRINT-TRACKER-x86.exe</li>
            <li>VIJU-PRINT-TRACKER-x64.exe</li>
            <li>VIJU-PRINT-TRACKER-Windows-x86.zip</li>
            <li>VIJU-PRINT-TRACKER-Windows-x64.zip</li>
          </ul>
          <p className="text-[11px] text-[#64748B]">
            Note: Download the <strong>.zip</strong> archive for portable use so <span className="font-mono">SQLite.Interop.dll</span> and <span className="font-mono">VijuPrintTracker.Service.exe</span> stay alongside the EXE.
          </p>
        </section>
      </div>

      <section className="rounded border border-[#D8DFE8] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Windows 7 Service Install &amp; Event Log Setup (Elevated Prompt)</h2>
        <pre className="mt-3 overflow-x-auto rounded bg-[#0F172A] p-3.5 font-mono text-xs leading-relaxed text-[#E2E8F0]">
{`wevtutil sl Microsoft-Windows-PrintService/Operational /e:true
sc create VijuPrintTracker binPath= "\\"C:\\Program Files\\VIJU Print Tracker\\VijuPrintTracker.Service.exe\\"" start= auto DisplayName= "VIJU Print Tracker Monitoring Service"
sc failure VijuPrintTracker reset= 86400 actions= restart/5000/restart/10000/restart/30000
sc start VijuPrintTracker`}
        </pre>
        <p className="mt-2.5 text-xs text-[#64748B]">
          Ordinary dashboard viewing runs with <span className="font-mono">asInvoker</span> manifest permissions and does not require Administrator rights.
        </p>
      </section>
    </div>
  );
}
