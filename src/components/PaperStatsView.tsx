import React from 'react';
import { calculatePaperSizeStats } from '../lib/printEngine';
import type { PrintJobRecord } from '../lib/types';

interface PaperStatsViewProps {
  jobs: PrintJobRecord[];
}

export function PaperStatsView({ jobs }: PaperStatsViewProps) {
  const stats = calculatePaperSizeStats(jobs);
  const maxRequestedPages = Math.max(1, ...stats.map((s) => s.requestedPages));
  const totalJobs = Math.max(1, stats.reduce((acc, s) => acc + s.jobs, 0));

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFE8] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
          Paper Size Statistics
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Breakdown across A4, A3, A5, Letter, Legal, and Custom paper sizes mapped from Win32 DEVMODEW dimensions.
        </p>
      </div>

      <section className="rounded border border-[#D8DFE8] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Requested Pages by Paper Size</h2>
        <div className="mt-4 space-y-3">
          {stats.map((row) => {
            const widthPct = Math.round((row.requestedPages / maxRequestedPages) * 100);
            const confirmedPct =
              row.requestedPages > 0
                ? Math.min(100, Math.round((row.confirmedPages / maxRequestedPages) * 100))
                : 0;
            return (
              <div key={row.paperSize} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-2 font-medium text-[#0F172A] sm:col-span-2">
                  {row.paperSize}
                </div>
                <div className="col-span-7 sm:col-span-8">
                  <div className="relative h-5 w-full overflow-hidden rounded bg-[#F1F5F9]">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#BFDBFE]"
                      style={{ width: `${widthPct}%` }}
                      title={`Requested pages: ${row.requestedPages}`}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-[#1D4ED8]"
                      style={{ width: `${confirmedPct}%` }}
                      title={`Confirmed pages: ${row.confirmedPages}`}
                    />
                  </div>
                </div>
                <div className="col-span-3 text-right font-mono tabular-nums text-[#334155] sm:col-span-2">
                  {row.requestedPages} req
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-[#64748B]">
          Dark blue: confirmed completed pages reported by driver/Event Log · Light blue: requested pages
        </p>
      </section>

      <section className="rounded border border-[#D8DFE8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Paper Size</th>
                <th className="px-4 py-2.5 text-right font-medium">Print Jobs</th>
                <th className="px-4 py-2.5 text-right font-medium">Share of Jobs</th>
                <th className="px-4 py-2.5 text-right font-medium">Requested Copies</th>
                <th className="px-4 py-2.5 text-right font-medium">Requested Pages</th>
                <th className="px-4 py-2.5 text-right font-medium">Confirmed Pages</th>
                <th className="px-4 py-2.5 text-right font-medium">Unknown Output Jobs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {stats.map((row) => (
                <tr key={row.paperSize} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5 font-medium text-[#0F172A]">{row.paperSize}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                    {row.jobs}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                    {((row.jobs / totalJobs) * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                    {row.requestedCopies}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                    {row.requestedPages}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#15803D]">
                    {row.confirmedPages}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                    {row.unknownConfirmedJobs}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
