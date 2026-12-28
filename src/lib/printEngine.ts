import type {
  CleanupResult,
  CounterSummary,
  DailyReportRow,
  HistoryFilter,
  PaperSizeStats,
  PaperSizeType,
  PrinterConfig,
  PrinterStats,
  PrintJobRecord,
} from './types';

export const PAPER_SIZES: PaperSizeType[] = ['A4', 'A3', 'A5', 'Letter', 'Legal', 'Custom'];

/**
 * Classifies paper size from Win32 DEVMODEW dmPaperSize ID (DMPAPER_*)
 * and optional tenth-millimeter dimensions. Never guesses when missing.
 */
export function classifyPaperSize(
  dmPaperSize?: number | null,
  widthTenthsMm?: number | null,
  lengthTenthsMm?: number | null
): PaperSizeType {
  // Standard Win32 DMPAPER_* constants (wingdi.h)
  if (dmPaperSize === 9 || dmPaperSize === 70) return 'A4'; // DMPAPER_A4 / A4_EXTRA
  if (dmPaperSize === 8) return 'A3'; // DMPAPER_A3
  if (dmPaperSize === 11) return 'A5'; // DMPAPER_A5
  if (dmPaperSize === 1) return 'Letter'; // DMPAPER_LETTER
  if (dmPaperSize === 5) return 'Legal'; // DMPAPER_LEGAL

  if (widthTenthsMm && lengthTenthsMm && widthTenthsMm > 0 && lengthTenthsMm > 0) {
    const wMm = widthTenthsMm / 10;
    const lMm = lengthTenthsMm / 10;
    const minSide = Math.min(wMm, lMm);
    const maxSide = Math.max(wMm, lMm);
    const close = (a: number, b: number, tol = 3) => Math.abs(a - b) <= tol;

    if (close(minSide, 210) && close(maxSide, 297)) return 'A4';
    if (close(minSide, 297) && close(maxSide, 420)) return 'A3';
    if (close(minSide, 148) && close(maxSide, 210)) return 'A5';
    if (close(minSide, 215.9) && close(maxSide, 279.4)) return 'Letter';
    if (close(minSide, 215.9) && close(maxSide, 355.6)) return 'Legal';
  }

  return 'Custom';
}

/**
 * Formats a YYYY-MM-DD local date key from an ISO timestamp.
 */
export function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats time as HH:mm:ss local or 'Unknown' when missing.
 */
export function formatTimeOrUnknown(iso: string | null | undefined): string {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

/**
 * Formats date and time cleanly or returns 'Unknown' when driver omitted it.
 */
export function formatDateTimeOrUnknown(iso: string | null | undefined): string {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return `${toLocalDateKey(iso)} ${formatTimeOrUnknown(iso)}`;
}

/**
 * Computes job duration in seconds only when valid start/submission and completion exist.
 * Prefers startedAt over submittedAt if available; never invents missing durations.
 */
export function calculateJobDurationSeconds(job: Pick<PrintJobRecord, 'startedAt' | 'submittedAt' | 'completedAt'>): number | null {
  if (!job.completedAt) return null;
  const end = new Date(job.completedAt).getTime();
  const startIso = job.startedAt ?? job.submittedAt;
  if (!startIso) return null;
  const start = new Date(startIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 1000);
}

export function formatDurationOrUnknown(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds) || seconds < 0) {
    return 'Unknown';
  }
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

/**
 * Builds a deterministic deduplication key mirroring SQLite UNIQUE index logic.
 * Prevents duplicate records when both Spooler API and Event Log 307 report the same job.
 */
export function buildDedupKey(printerName: string, jobId: number, submittedAtIso: string): string {
  const normalizedPrinter = printerName.trim().toLowerCase();
  const dayKey = toLocalDateKey(submittedAtIso);
  return `${normalizedPrinter}|${jobId}|${dayKey}`;
}

/**
 * Calculates total requested pages strictly from pagesPerCopy * requestedCopies.
 * Returns null if the driver did not supply pagesPerCopy.
 */
export function calculateRequestedPages(pagesPerCopy: number | null, requestedCopies: number): number | null {
  if (pagesPerCopy === null || pagesPerCopy < 0) return null;
  const copies = Math.max(1, Math.floor(requestedCopies));
  return Math.floor(pagesPerCopy) * copies;
}

/**
 * Computes strictly separated counters: Jobs vs Requested Copies vs Requested Pages vs Confirmed Pages.
 */
export function calculateCounters(jobs: PrintJobRecord[]): CounterSummary {
  const summary: CounterSummary = {
    totalJobs: jobs.length,
    totalRequestedCopies: 0,
    totalRequestedPages: 0,
    unknownRequestedPageJobs: 0,
    totalConfirmedPages: 0,
    unknownConfirmedPageJobs: 0,
    completedJobs: 0,
    failedJobs: 0,
    cancelledJobs: 0,
    activeJobs: 0,
  };

  for (const job of jobs) {
    summary.totalRequestedCopies += Math.max(0, job.requestedCopies);

    if (job.requestedPages === null) {
      summary.unknownRequestedPageJobs += 1;
    } else {
      summary.totalRequestedPages += Math.max(0, job.requestedPages);
    }

    if (job.confirmedPages === null) {
      summary.unknownConfirmedPageJobs += 1;
    } else {
      summary.totalConfirmedPages += Math.max(0, job.confirmedPages);
    }

    if (job.status === 'Completed') summary.completedJobs += 1;
    else if (job.status === 'Failed') summary.failedJobs += 1;
    else if (job.status === 'Cancelled') summary.cancelledJobs += 1;
    else if (job.status === 'Printing' || job.status === 'Spooled') summary.activeJobs += 1;
  }

  return summary;
}

/**
 * Computes independent metrics per installed printer, including first print today & last print time.
 */
export function calculatePrinterStats(
  printers: PrinterConfig[],
  jobs: PrintJobRecord[],
  referenceNow: Date = new Date()
): PrinterStats[] {
  const todayKey = toLocalDateKey(referenceNow.toISOString());

  return printers.map((printer) => {
    const printerJobs = jobs.filter(
      (j) => j.printerName.toLowerCase() === printer.name.toLowerCase()
    );
    const counters = calculateCounters(printerJobs);

    const sortedAsc = [...printerJobs].sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    );

    const todayJobs = sortedAsc.filter((j) => toLocalDateKey(j.submittedAt) === todayKey);
    const firstPrintToday = todayJobs.length > 0 ? todayJobs[0].submittedAt : null;
    const latestJob = sortedAsc.length > 0 ? sortedAsc[sortedAsc.length - 1] : null;

    return {
      printer,
      counters,
      firstPrintToday,
      lastPrintAt: latestJob ? latestJob.submittedAt : null,
      lastPrintDurationSec: latestJob ? calculateJobDurationSeconds(latestJob) : null,
    };
  });
}

/**
 * Computes paper-size statistics across all supported sizes.
 */
export function calculatePaperSizeStats(jobs: PrintJobRecord[]): PaperSizeStats[] {
  const buckets = new Map<PaperSizeType, PaperSizeStats>();
  for (const size of PAPER_SIZES) {
    buckets.set(size, {
      paperSize: size,
      jobs: 0,
      requestedCopies: 0,
      requestedPages: 0,
      confirmedPages: 0,
      unknownConfirmedJobs: 0,
    });
  }

  for (const job of jobs) {
    const bucket = buckets.get(job.paperSize) ?? buckets.get('Custom')!;
    bucket.jobs += 1;
    bucket.requestedCopies += Math.max(0, job.requestedCopies);
    if (job.requestedPages !== null) bucket.requestedPages += Math.max(0, job.requestedPages);
    if (job.confirmedPages === null) bucket.unknownConfirmedJobs += 1;
    else bucket.confirmedPages += Math.max(0, job.confirmedPages);
  }

  return PAPER_SIZES.map((s) => buckets.get(s)!);
}

/**
 * Aggregates jobs into daily report rows sorted newest date first.
 */
export function buildDailyReports(jobs: PrintJobRecord[], printerFilter = 'ALL'): DailyReportRow[] {
  const filtered =
    printerFilter === 'ALL'
      ? jobs
      : jobs.filter((j) => j.printerName.toLowerCase() === printerFilter.toLowerCase());

  const byDay = new Map<string, PrintJobRecord[]>();
  for (const job of filtered) {
    const key = toLocalDateKey(job.submittedAt);
    const list = byDay.get(key) ?? [];
    list.push(job);
    byDay.set(key, list);
  }

  const rows: DailyReportRow[] = [];
  for (const [dateKey, dayJobs] of byDay.entries()) {
    const counters = calculateCounters(dayJobs);
    const sorted = [...dayJobs].sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    );
    rows.push({
      dateKey,
      totalJobs: counters.totalJobs,
      requestedCopies: counters.totalRequestedCopies,
      requestedPages: counters.totalRequestedPages,
      confirmedPages: counters.totalConfirmedPages,
      completedJobs: counters.completedJobs,
      failedJobs: counters.failedJobs,
      cancelledJobs: counters.cancelledJobs,
      firstPrintAt: sorted.length > 0 ? sorted[0].submittedAt : null,
      lastPrintAt: sorted.length > 0 ? sorted[sorted.length - 1].submittedAt : null,
    });
  }

  return rows.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

/**
 * Filters print history by search query, printer, status, paper size, and local date range.
 */
export function filterPrintHistory(jobs: PrintJobRecord[], filter: HistoryFilter): PrintJobRecord[] {
  const q = filter.search.trim().toLowerCase();

  return jobs
    .filter((job) => {
      if (filter.printerName !== 'ALL' && job.printerName !== filter.printerName) return false;
      if (filter.status !== 'ALL' && job.status !== filter.status) return false;
      if (filter.paperSize !== 'ALL' && job.paperSize !== filter.paperSize) return false;

      const dayKey = toLocalDateKey(job.submittedAt);
      if (filter.dateFrom && dayKey < filter.dateFrom) return false;
      if (filter.dateTo && dayKey > filter.dateTo) return false;

      if (q) {
        const hay = `${job.printerName} ${job.documentName} ${job.paperSize} ${job.status} ${job.jobId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    })
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
}

/**
 * Applies the rolling N-day retention policy. Deletes records strictly older than retentionDays * 24h.
 * Never touches printer configurations or application settings.
 */
export function applyRetentionCleanup(
  jobs: PrintJobRecord[],
  retentionDays = 7,
  referenceNow: Date = new Date()
): CleanupResult {
  const days = Math.max(1, Math.floor(retentionDays));
  const cutoffMs = referenceNow.getTime() - days * 24 * 60 * 60 * 1000;
  const retained: PrintJobRecord[] = [];
  let deletedCount = 0;

  for (const job of jobs) {
    const ts = new Date(job.submittedAt).getTime();
    if (Number.isNaN(ts) || ts >= cutoffMs) {
      retained.push(job);
    } else {
      deletedCount += 1;
    }
  }

  return {
    retained,
    deletedCount,
    cutoffIso: new Date(cutoffMs).toISOString(),
  };
}

/**
 * Attempts to ingest a print event while preventing duplicates by dedupKey.
 */
export function ingestPrintJob(
  existingJobs: PrintJobRecord[],
  incoming: PrintJobRecord
): { jobs: PrintJobRecord[]; duplicate: boolean } {
  const exists = existingJobs.some((j) => j.dedupKey === incoming.dedupKey);
  if (exists) {
    return { jobs: existingJobs, duplicate: true };
  }
  return {
    jobs: [incoming, ...existingJobs],
    duplicate: false,
  };
}

/**
 * Generates RFC 4180 CSV export for print history with Unknown labels preserved.
 */
export function exportHistoryToCsv(jobs: PrintJobRecord[]): string {
  const escape = (val: string | number | null): string => {
    const s = val === null ? 'Unknown' : String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers = [
    'Date',
    'Time',
    'Printer',
    'Job ID',
    'Document',
    'Paper Size',
    'Requested Copies',
    'Pages Per Copy',
    'Requested Pages',
    'Confirmed Pages',
    'Status',
    'Start Time',
    'Completion Time',
    'Duration',
    'Source',
  ];

  const rows = jobs.map((j) => [
    toLocalDateKey(j.submittedAt),
    formatTimeOrUnknown(j.submittedAt),
    j.printerName,
    j.jobId,
    j.documentName,
    j.paperSize,
    j.requestedCopies,
    j.pagesPerCopy,
    j.requestedPages,
    j.confirmedPages,
    j.status,
    formatDateTimeOrUnknown(j.startedAt),
    formatDateTimeOrUnknown(j.completedAt),
    formatDurationOrUnknown(calculateJobDurationSeconds(j)),
    j.captureSource,
  ]);

  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}
