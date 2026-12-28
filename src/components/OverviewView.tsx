import React from 'react';
import {
  calculateCounters,
  formatTimeOrUnknown,
  toLocalDateKey,
} from '../lib/printEngine';
import type { AppSettings, PrinterStats, PrintJobRecord } from '../lib/types';

interface OverviewViewProps {
  jobs: PrintJobRecord[];
  printerStats: PrinterStats[];
  settings: AppSettings;
  onOpenSimulate: () => void;
  onViewHistory: () => void;
}

export function OverviewView({
  jobs,
  printerStats,
  settings,
  onOpenSimulate,
  onViewHistory,
}: OverviewViewProps) {
  const counters = calculateCounters(jobs);
  const recentJobs = [...jobs]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, 6);
  const monitoredCount = printerStats.filter((p) => p.printer.monitoringEnabled).length;
  const onlineCount = printerStats.filter((p) => p.printer.isOnline).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#D8DFE8] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            Overview
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Monitoring {monitoredCount} of {printerStats.length} printers · {onlineCount} online · {settings.retentionDays}-day rolling retention
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSimulate}
          className="inline-flex shrink-0 items-center justify-center rounded bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap"
        >
          Simulate Print Job
        </button>
      </div>

      {/* Primary strictly separated counters: Jobs vs Copies vs Requested Pages vs Confirmed Output */}
      <section aria-label="Print volume counters" className="grid grid-cols-1 gap-px overflow-hidden rounded border border-[#D8DFE8] bg-[#D8DFE8] sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-[#475569]">Total Print Jobs</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]" data-testid="counter-total-jobs">
            {counters.totalJobs}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Distinct spool submissions
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-[#475569]">Total Requested Copies</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]" data-testid="counter-requested-copies">
            {counters.totalRequestedCopies}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Sum of copy multipliers requested
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-[#475569]">Total Requested Pages</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]" data-testid="counter-requested-pages">
            {counters.totalRequestedPages}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {counters.unknownRequestedPageJobs > 0
              ? `${counters.unknownRequestedPageJobs} job(s) Unknown`
              : 'Pages × copies reported'}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-[#475569]">Confirmed Completed Pages</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#15803D]" data-testid="counter-confirmed-pages">
            {counters.totalConfirmedPages}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {counters.unknownConfirmedPageJobs > 0
              ? `${counters.unknownConfirmedPageJobs} job(s) Unknown output`
              : 'Verified by Event Log / driver'}
          </p>
        </div>
      </section>

      {/* Secondary job outcome breakdown */}
      <section aria-label="Job outcome breakdown" className="grid grid-cols-3 gap-px overflow-hidden rounded border border-[#D8DFE8] bg-[#D8DFE8]">
        <div className="bg-white px-4 py-3">
          <p className="text-xs text-[#475569]">Completed Jobs</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#15803D]">
            {counters.completedJobs}
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs text-[#475569]">Failed Jobs</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#B91C1C]">
            {counters.failedJobs}
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs text-[#475569]">Cancelled Jobs</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#B45309]">
            {counters.cancelledJobs}
          </p>
        </div>
      </section>

      {/* Recent Print Activity */}
      <section className="rounded border border-[#D8DFE8] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">Recent Print Activity</h2>
            <p className="text-xs text-[#64748B]">
              Latest records inside the {settings.retentionDays}-day window · Requested pages never mixed with confirmed output
            </p>
          </div>
          <button
            type="button"
            onClick={onViewHistory}
            className="shrink-0 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
          >
            View full history
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Time</th>
                <th className="px-4 py-2.5 font-medium">Printer</th>
                <th className="px-4 py-2.5 font-medium">Document</th>
                <th className="px-4 py-2.5 font-medium">Paper</th>
                <th className="px-4 py-2.5 text-right font-medium">Copies</th>
                <th className="px-4 py-2.5 text-right font-medium">Req. Pages</th>
                <th className="px-4 py-2.5 text-right font-medium">Confirmed</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {recentJobs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#64748B]">
                    No print jobs recorded yet. Click "Simulate Print Job" to test tracking.
                  </td>
                </tr>
              ) : (
                recentJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[#334155]">
                      {toLocalDateKey(job.submittedAt)}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[#334155]">
                      {formatTimeOrUnknown(job.submittedAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#0F172A]">{job.printerName}</td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-[#334155]">
                      {job.documentName}
                    </td>
                    <td className="px-4 py-2.5 text-[#334155]">{job.paperSize}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {job.requestedCopies}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {job.requestedPages === null ? 'Unknown' : job.requestedPages}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                      {job.confirmedPages === null ? 'Unknown' : job.confirmedPages}
                    </td>
                    <td className={`px-4 py-2.5 font-medium ${statusColorClass(job.status)}`}>
                      {job.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Compact per-printer snapshot */}
      <section className="rounded border border-[#D8DFE8] bg-white">
        <div className="border-b border-[#E2E8F0] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Printer Monitoring Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Printer</th>
                <th className="px-4 py-2.5 font-medium">Port</th>
                <th className="px-4 py-2.5 font-medium">State</th>
                <th className="px-4 py-2.5 font-medium">First Print Today</th>
                <th className="px-4 py-2.5 font-medium">Last Print</th>
                <th className="px-4 py-2.5 text-right font-medium">Jobs</th>
                <th className="px-4 py-2.5 text-right font-medium">Req. Pages</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {printerStats.map((ps) => (
                <tr key={ps.printer.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                    {ps.printer.name}
                    {ps.printer.isDefault && (
                      <span className="ml-1.5 font-normal text-[#64748B]">· Default</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#475569]">{ps.printer.portName}</td>
                  <td className="px-4 py-2.5 text-[#334155]">
                    {ps.printer.isOnline ? 'Online' : 'Offline'} · {ps.printer.monitoringEnabled ? 'Tracking' : 'Paused'}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-[#475569]">
                    {formatTimeOrUnknown(ps.firstPrintToday)}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-[#475569]">
                    {ps.lastPrintAt ? `${toLocalDateKey(ps.lastPrintAt)} ${formatTimeOrUnknown(ps.lastPrintAt)}` : 'Unknown'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                    {ps.counters.totalJobs}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                    {ps.counters.totalRequestedPages}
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

export function statusColorClass(status: string): string {
  if (status === 'Completed') return 'text-[#15803D]';
  if (status === 'Failed') return 'text-[#B91C1C]';
  if (status === 'Cancelled') return 'text-[#B45309]';
  if (status === 'Printing' || status === 'Spooled') return 'text-[#1D4ED8]';
  return 'text-[#475569]';
}
