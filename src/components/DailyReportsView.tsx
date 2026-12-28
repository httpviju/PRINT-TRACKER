import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import { buildDailyReports, formatTimeOrUnknown } from '../lib/printEngine';
import type { PrinterConfig, PrintJobRecord } from '../lib/types';

interface DailyReportsViewProps {
  jobs: PrintJobRecord[];
  printers: PrinterConfig[];
}

export function DailyReportsView({ jobs, printers }: DailyReportsViewProps) {
  const [printerFilter, setPrinterFilter] = useState('ALL');
  const rows = buildDailyReports(jobs, printerFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#D8DFE8] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            Daily Reports
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Day-by-day summary across the rolling 7-day window with first and last print times.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 no-print">
          <label htmlFor="daily-printer" className="text-xs font-medium text-[#475569]">
            Printer:
          </label>
          <select
            id="daily-printer"
            value={printerFilter}
            onChange={(e) => setPrinterFilter(e.target.value)}
            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="ALL">All Printers</option>
            {printers.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
        </div>
      </div>

      <section className="rounded border border-[#D8DFE8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">First Print</th>
                <th className="px-4 py-2.5 font-medium">Last Print</th>
                <th className="px-4 py-2.5 text-right font-medium">Total Jobs</th>
                <th className="px-4 py-2.5 text-right font-medium">Req. Copies</th>
                <th className="px-4 py-2.5 text-right font-medium">Req. Pages</th>
                <th className="px-4 py-2.5 text-right font-medium">Confirmed Pages</th>
                <th className="px-4 py-2.5 text-right font-medium">Completed</th>
                <th className="px-4 py-2.5 text-right font-medium">Failed</th>
                <th className="px-4 py-2.5 text-right font-medium">Cancelled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-[#64748B]">
                    No daily records available for the selected printer.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.dateKey} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 font-mono font-medium tabular-nums text-[#0F172A]">
                      {r.dateKey}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[#475569]">
                      {formatTimeOrUnknown(r.firstPrintAt)}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[#475569]">
                      {formatTimeOrUnknown(r.lastPrintAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {r.totalJobs}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {r.requestedCopies}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {r.requestedPages}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#15803D]">
                      {r.confirmedPages}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#15803D]">
                      {r.completedJobs}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#B91C1C]">
                      {r.failedJobs}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#B45309]">
                      {r.cancelledJobs}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
