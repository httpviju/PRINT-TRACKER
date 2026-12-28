import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Download, Search } from 'lucide-react';
import {
  calculateJobDurationSeconds,
  exportHistoryToCsv,
  filterPrintHistory,
  formatDateTimeOrUnknown,
  formatDurationOrUnknown,
  formatTimeOrUnknown,
  PAPER_SIZES,
  toLocalDateKey,
} from '../lib/printEngine';
import type { HistoryFilter, PrinterConfig, PrintJobRecord } from '../lib/types';
import { statusColorClass } from './OverviewView';

interface HistoryViewProps {
  jobs: PrintJobRecord[];
  printers: PrinterConfig[];
  initialPrinterFilter: string;
  onOpenSimulate: () => void;
}

export function HistoryView({
  jobs,
  printers,
  initialPrinterFilter,
  onOpenSimulate,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>({
    search: '',
    printerName: initialPrinterFilter || 'ALL',
    status: 'ALL',
    paperSize: 'ALL',
    dateFrom: '',
    dateTo: '',
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = filterPrintHistory(jobs, filter);

  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `viju-print-history-${toLocalDateKey(new Date().toISOString())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const resetFilters = () => {
    setFilter({
      search: '',
      printerName: 'ALL',
      status: 'ALL',
      paperSize: 'ALL',
      dateFrom: '',
      dateTo: '',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#D8DFE8] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            Detailed Print History
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Showing {filtered.length} of {jobs.length} stored records · Select a row to inspect driver timestamps and duration
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOpenSimulate}
            className="rounded bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
          >
            Simulate Print Job
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="grid grid-cols-1 gap-3 rounded border border-[#D8DFE8] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="history-search" className="mb-1 block text-xs font-medium text-[#475569]">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#94A3B8]" />
            <input
              id="history-search"
              type="text"
              placeholder="Document, printer, or job ID"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
              className="w-full rounded border border-[#CBD5E1] py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="history-printer" className="mb-1 block text-xs font-medium text-[#475569]">
            Printer
          </label>
          <select
            id="history-printer"
            value={filter.printerName}
            onChange={(e) => setFilter((f) => ({ ...f, printerName: e.target.value }))}
            className="w-full rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="ALL">All Printers</option>
            {printers.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="history-paper" className="mb-1 block text-xs font-medium text-[#475569]">
            Paper Size
          </label>
          <select
            id="history-paper"
            value={filter.paperSize}
            onChange={(e) => setFilter((f) => ({ ...f, paperSize: e.target.value }))}
            className="w-full rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="ALL">All Sizes</option>
            {PAPER_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="history-status" className="mb-1 block text-xs font-medium text-[#475569]">
            Status
          </label>
          <select
            id="history-status"
            value={filter.status}
            onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}
            className="w-full rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Printing">Printing</option>
            <option value="Spooled">Spooled</option>
          </select>
        </div>

        <div>
          <label htmlFor="history-from" className="mb-1 block text-xs font-medium text-[#475569]">
            From Date
          </label>
          <input
            id="history-from"
            type="date"
            value={filter.dateFrom}
            onChange={(e) => setFilter((f) => ({ ...f, dateFrom: e.target.value }))}
            className="w-full rounded border border-[#CBD5E1] px-2 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
      </div>

      {/* Main exact-columns table */}
      <section className="rounded border border-[#D8DFE8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="w-8 px-2 py-2.5" aria-label="Expand details" />
                <th className="px-3 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Time</th>
                <th className="px-3 py-2.5 font-medium">Printer</th>
                <th className="px-3 py-2.5 font-medium">Document</th>
                <th className="px-3 py-2.5 font-medium">Paper Size</th>
                <th className="px-3 py-2.5 text-right font-medium">Copies</th>
                <th className="px-3 py-2.5 text-right font-medium">Pages</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center">
                    <p className="text-sm text-[#475569]">No print records match the active filters.</p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-2 text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      Clear all filters
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map((job) => {
                  const isOpen = expandedId === job.id;
                  const durationSec = calculateJobDurationSeconds(job);
                  return (
                    <React.Fragment key={job.id}>
                      <tr className="hover:bg-[#F8FAFC]">
                        <td className="px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : job.id)}
                            aria-expanded={isOpen}
                            aria-label={`Inspect details for ${job.documentName}`}
                            className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#334155]">
                          {toLocalDateKey(job.submittedAt)}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#334155]">
                          {formatTimeOrUnknown(job.submittedAt)}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[#0F172A]">
                          {job.printerName}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-2.5 text-[#334155]">
                          {job.documentName}
                        </td>
                        <td className="px-3 py-2.5 text-[#334155]">{job.paperSize}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                          {job.requestedCopies}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                          {job.requestedPages === null ? 'Unknown' : job.requestedPages}
                        </td>
                        <td className={`px-3 py-2.5 font-medium ${statusColorClass(job.status)}`}>
                          {job.status}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={9} className="px-6 py-3.5">
                            <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-4">
                              <div>
                                <dt className="text-[#64748B]">Spooler Job ID</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">#{job.jobId}</dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Submission Timestamp</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                                  {formatDateTimeOrUnknown(job.submittedAt)}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Print Start Timestamp</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                                  {formatDateTimeOrUnknown(job.startedAt)}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Completion Timestamp</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                                  {formatDateTimeOrUnknown(job.completedAt)}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Job Duration</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                                  {formatDurationOrUnknown(durationSec)}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Requested Pages (Pages/Copy)</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                                  {job.requestedPages === null ? 'Unknown' : job.requestedPages}{' '}
                                  ({job.pagesPerCopy === null ? 'Unknown' : job.pagesPerCopy}/copy)
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Confirmed Completed Output</dt>
                                <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                                  {job.confirmedPages === null ? 'Unknown (not reported by driver)' : job.confirmedPages}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Capture Source</dt>
                                <dd className="mt-0.5 text-[#0F172A]">{job.captureSource}</dd>
                              </div>
                            </dl>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
