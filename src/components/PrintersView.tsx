import React from 'react';
import {
  formatDateTimeOrUnknown,
  formatDurationOrUnknown,
  formatTimeOrUnknown,
} from '../lib/printEngine';
import type { PrinterStats } from '../lib/types';

interface PrintersViewProps {
  printerStats: PrinterStats[];
  onToggleMonitoring: (printerId: string) => void;
  onSelectPrinterHistory: (printerName: string) => void;
}

export function PrintersView({
  printerStats,
  onToggleMonitoring,
  onSelectPrinterHistory,
}: PrintersViewProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFE8] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
          Printers
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Independent counters and monitoring controls for every detected Windows printer.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {printerStats.map((ps) => {
          const { printer, counters } = ps;
          return (
            <section
              key={printer.id}
              className="flex flex-col justify-between rounded border border-[#D8DFE8] bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F172A]">
                      {printer.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {printer.driverName} · {printer.portName} · {printer.isNetwork ? 'Network' : 'Local USB'}
                      {printer.isDefault ? ' · Default' : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium whitespace-nowrap ${
                      printer.isOnline ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {printer.isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#64748B]">Jobs</dt>
                    <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#0F172A]">
                      {counters.totalJobs}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Req. Copies</dt>
                    <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#0F172A]">
                      {counters.totalRequestedCopies}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Req. Pages</dt>
                    <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#0F172A]">
                      {counters.totalRequestedPages}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Confirmed Pages</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#15803D]">
                      {counters.totalConfirmedPages}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Default Paper</dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A]">{printer.defaultPaperSize}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Driver Output Report</dt>
                    <dd className="mt-0.5 text-[#334155]">
                      {printer.driverReportsConfirmedPages ? 'Supported' : 'Unavailable'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 space-y-1 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
                  <p>
                    First print today:{' '}
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {formatTimeOrUnknown(ps.firstPrintToday)}
                    </span>
                  </p>
                  <p>
                    Last print time:{' '}
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {formatDateTimeOrUnknown(ps.lastPrintAt)}
                    </span>
                    {' · '}Duration:{' '}
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {formatDurationOrUnknown(ps.lastPrintDurationSec)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={printer.monitoringEnabled}
                    onChange={() => onToggleMonitoring(printer.id)}
                  />
                  Monitor this printer
                </label>
                <button
                  type="button"
                  onClick={() => onSelectPrinterHistory(printer.name)}
                  className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  View printer history
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
