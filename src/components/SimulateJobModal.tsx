import React, { useState } from 'react';
import { X } from 'lucide-react';
import { buildDedupKey, calculateRequestedPages, PAPER_SIZES } from '../lib/printEngine';
import type { CaptureSource, JobStatus, PaperSizeType, PrinterConfig, PrintJobRecord } from '../lib/types';

interface SimulateJobModalProps {
  isOpen: boolean;
  printers: PrinterConfig[];
  nextJobId: number;
  onClose: () => void;
  onSubmit: (job: PrintJobRecord) => { duplicate: boolean };
}

export function SimulateJobModal({
  isOpen,
  printers,
  nextJobId,
  onClose,
  onSubmit,
}: SimulateJobModalProps) {
  const defaultPrinter = printers[0]?.name ?? 'HP LaserJet Pro M404dn';
  const [printerName, setPrinterName] = useState(defaultPrinter);
  const [jobId, setJobId] = useState(String(nextJobId));
  const [documentName, setDocumentName] = useState('Dispatch_Note_2026.pdf');
  const [paperSize, setPaperSize] = useState<PaperSizeType>('A4');
  const [requestedCopies, setRequestedCopies] = useState('2');
  const [pagesPerCopy, setPagesPerCopy] = useState('3');
  const [driverProvidesPages, setDriverProvidesPages] = useState(true);
  const [driverProvidesConfirmed, setDriverProvidesConfirmed] = useState(false);
  const [driverProvidesStart, setDriverProvidesStart] = useState(false);
  const [status, setStatus] = useState<JobStatus>('Completed');
  const [captureSource, setCaptureSource] = useState<CaptureSource>('Spooler API');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const docTrimmed = documentName.trim();
    const parsedJobId = Number.parseInt(jobId, 10);
    const parsedCopies = Number.parseInt(requestedCopies, 10);
    const parsedPages = driverProvidesPages ? Number.parseInt(pagesPerCopy, 10) : null;

    if (!docTrimmed) {
      setError('Enter a document name to simulate.');
      return;
    }
    if (Number.isNaN(parsedJobId) || parsedJobId < 1) {
      setError('Job ID must be a positive integer.');
      return;
    }
    if (Number.isNaN(parsedCopies) || parsedCopies < 1) {
      setError('Requested copies must be at least 1.');
      return;
    }
    if (driverProvidesPages && (parsedPages === null || Number.isNaN(parsedPages) || parsedPages < 0)) {
      setError('Pages per copy must be 0 or greater.');
      return;
    }

    const now = new Date();
    const submittedAt = now.toISOString();
    const startedAt = driverProvidesStart ? new Date(now.getTime() + 2000).toISOString() : null;
    const completedAt =
      status === 'Completed' ? new Date(now.getTime() + 18000).toISOString() : null;
    const reqPages = calculateRequestedPages(parsedPages, parsedCopies);

    const record: PrintJobRecord = {
      id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dedupKey: buildDedupKey(printerName, parsedJobId, submittedAt),
      printerName,
      jobId: parsedJobId,
      documentName: docTrimmed,
      paperSize,
      paperWidthMm: paperSize === 'A4' ? 210 : paperSize === 'A3' ? 297 : paperSize === 'A5' ? 148 : paperSize === 'Letter' || paperSize === 'Legal' ? 216 : null,
      paperLengthMm: paperSize === 'A4' ? 297 : paperSize === 'A3' ? 420 : paperSize === 'A5' ? 210 : paperSize === 'Letter' ? 279 : paperSize === 'Legal' ? 356 : null,
      requestedCopies: parsedCopies,
      pagesPerCopy: parsedPages,
      requestedPages: reqPages,
      confirmedPages:
        status === 'Failed'
          ? 0
          : status === 'Completed' && driverProvidesConfirmed
          ? reqPages
          : null,
      status,
      submittedAt,
      startedAt,
      completedAt,
      captureSource,
    };

    const result = onSubmit(record);
    if (result.duplicate) {
      setError(
        `Duplicate prevented: ${printerName} Job #${parsedJobId} already exists for today. Change Job ID or printer to add a new job.`
      );
      return;
    }

    setError(null);
    setJobId(String(parsedJobId + 1));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulate-job-title"
    >
      <div className="w-full max-w-lg rounded border border-[#CBD5E1] bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
          <div>
            <h2 id="simulate-job-title" className="text-base font-semibold text-[#0F172A]">
              Simulate Print Event
            </h2>
            <p className="text-xs text-[#64748B]">
              Injects a simulated spooler or Event Log 307 job without printing physically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulate dialog"
            className="rounded p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sim-printer" className="mb-1 block text-xs font-medium text-[#334155]">
                Printer
              </label>
              <select
                id="sim-printer"
                value={printerName}
                onChange={(e) => setPrinterName(e.target.value)}
                className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              >
                {printers.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-job-id" className="mb-1 block text-xs font-medium text-[#334155]">
                Spooler Job ID
              </label>
              <input
                id="sim-job-id"
                type="number"
                min={1}
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
                className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sim-doc" className="mb-1 block text-xs font-medium text-[#334155]">
              Document Name
            </label>
            <input
              id="sim-doc"
              type="text"
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="sim-paper" className="mb-1 block text-xs font-medium text-[#334155]">
                Paper Size
              </label>
              <select
                id="sim-paper"
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as PaperSizeType)}
                className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              >
                {PAPER_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-copies" className="mb-1 block text-xs font-medium text-[#334155]">
                Copies
              </label>
              <input
                id="sim-copies"
                type="number"
                min={1}
                value={requestedCopies}
                onChange={(e) => setRequestedCopies(e.target.value)}
                className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sim-pages" className="mb-1 block text-xs font-medium text-[#334155]">
                Pages / Copy
              </label>
              <input
                id="sim-pages"
                type="number"
                min={0}
                disabled={!driverProvidesPages}
                value={pagesPerCopy}
                onChange={(e) => setPagesPerCopy(e.target.value)}
                className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[#0F172A] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sim-status" className="mb-1 block text-xs font-medium text-[#334155]">
                Job Status
              </label>
              <select
                id="sim-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as JobStatus)}
                className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="Completed">Completed</option>
                <option value="Failed">Failed</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Printing">Printing</option>
                <option value="Spooled">Spooled</option>
              </select>
            </div>
            <div>
              <label htmlFor="sim-source" className="mb-1 block text-xs font-medium text-[#334155]">
                Capture Source
              </label>
              <select
                id="sim-source"
                value={captureSource}
                onChange={(e) => setCaptureSource(e.target.value as CaptureSource)}
                className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="Spooler API">Spooler API</option>
                <option value="Event Log 307">Event Log 307</option>
                <option value="Spooler + Event Log">Spooler + Event Log</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#E2E8F0] pt-3 text-xs text-[#334155]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={driverProvidesPages}
                onChange={(e) => setDriverProvidesPages(e.target.checked)}
              />
              Driver reports page count (uncheck to store as Unknown)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={driverProvidesConfirmed}
                onChange={(e) => setDriverProvidesConfirmed(e.target.checked)}
              />
              Driver confirms physical completed pages (uncheck to leave Unknown)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={driverProvidesStart}
                onChange={(e) => setDriverProvidesStart(e.target.checked)}
              />
              Driver supplies print start timestamp
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[#CBD5E1] bg-white px-4 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-[#1D4ED8] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF]"
            >
              Record Print Job
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
