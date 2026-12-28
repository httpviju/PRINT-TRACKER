import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRetentionCleanup,
  buildDailyReports,
  buildDedupKey,
  calculateCounters,
  calculateJobDurationSeconds,
  calculatePaperSizeStats,
  calculatePrinterStats,
  calculateRequestedPages,
  classifyPaperSize,
  exportHistoryToCsv,
  filterPrintHistory,
  formatDateTimeOrUnknown,
  formatDurationOrUnknown,
  ingestPrintJob,
} from './printEngine';
import type { PrinterConfig, PrintJobRecord } from './types';

function makeSampleJob(overrides: Partial<PrintJobRecord> = {}): PrintJobRecord {
  const submittedAt = overrides.submittedAt ?? '2026-12-27T10:00:00.000Z';
  const printerName = overrides.printerName ?? 'HP LaserJet Pro M404dn';
  const jobId = overrides.jobId ?? 100;
  return {
    id: overrides.id ?? `j-${jobId}`,
    dedupKey: overrides.dedupKey ?? buildDedupKey(printerName, jobId, submittedAt),
    printerName,
    jobId,
    documentName: overrides.documentName ?? 'Sample.pdf',
    paperSize: overrides.paperSize ?? 'A4',
    paperWidthMm: overrides.paperWidthMm ?? 210,
    paperLengthMm: overrides.paperLengthMm ?? 297,
    requestedCopies: overrides.requestedCopies ?? 2,
    pagesPerCopy: overrides.pagesPerCopy === undefined ? 3 : overrides.pagesPerCopy,
    requestedPages:
      overrides.requestedPages === undefined
        ? calculateRequestedPages(
            overrides.pagesPerCopy === undefined ? 3 : overrides.pagesPerCopy,
            overrides.requestedCopies ?? 2
          )
        : overrides.requestedPages,
    confirmedPages: overrides.confirmedPages === undefined ? null : overrides.confirmedPages,
    status: overrides.status ?? 'Completed',
    submittedAt,
    startedAt: overrides.startedAt === undefined ? null : overrides.startedAt,
    completedAt: overrides.completedAt === undefined ? null : overrides.completedAt,
    captureSource: overrides.captureSource ?? 'Spooler API',
  };
}

test('classifyPaperSize maps Win32 DMPAPER IDs and dimensions safely', () => {
  assert.equal(classifyPaperSize(9), 'A4');
  assert.equal(classifyPaperSize(8), 'A3');
  assert.equal(classifyPaperSize(11), 'A5');
  assert.equal(classifyPaperSize(1), 'Letter');
  assert.equal(classifyPaperSize(5), 'Legal');
  assert.equal(classifyPaperSize(null, 2100, 2970), 'A4');
  assert.equal(classifyPaperSize(null, 2970, 4200), 'A3');
  assert.equal(classifyPaperSize(null, 1000, 1500), 'Custom');
  assert.equal(classifyPaperSize(null, null, null), 'Custom');
});

test('calculateCounters strictly separates jobs, copies, requested pages, and confirmed pages', () => {
  const jobs = [
    makeSampleJob({ id: '1', jobId: 1, requestedCopies: 3, pagesPerCopy: 4, confirmedPages: 12, status: 'Completed' }),
    makeSampleJob({ id: '2', jobId: 2, requestedCopies: 2, pagesPerCopy: 5, confirmedPages: null, status: 'Completed' }),
    makeSampleJob({ id: '3', jobId: 3, requestedCopies: 1, pagesPerCopy: 2, confirmedPages: 0, status: 'Failed' }),
    makeSampleJob({ id: '4', jobId: 4, requestedCopies: 4, pagesPerCopy: null, confirmedPages: null, status: 'Cancelled' }),
  ];

  const c = calculateCounters(jobs);
  assert.equal(c.totalJobs, 4);
  assert.equal(c.totalRequestedCopies, 10);
  assert.equal(c.totalRequestedPages, 24);
  assert.equal(c.unknownRequestedPageJobs, 1);
  assert.equal(c.totalConfirmedPages, 12);
  assert.equal(c.unknownConfirmedPageJobs, 2);
  assert.equal(c.completedJobs, 2);
  assert.equal(c.failedJobs, 1);
  assert.equal(c.cancelledJobs, 1);
});

test('duplicate event prevention rejects matching printer/jobId/day', () => {
  const first = makeSampleJob({ printerName: 'HP LaserJet Pro M404dn', jobId: 501, submittedAt: '2026-12-27T08:15:00.000Z' });
  const duplicate = makeSampleJob({
    id: 'dup-id',
    printerName: '  hp laserjet pro m404dn  ',
    jobId: 501,
    submittedAt: '2026-12-27T08:15:25.000Z',
  });
  const differentPrinter = makeSampleJob({
    id: 'other-id',
    printerName: 'Canon imageRUNNER 2425',
    jobId: 501,
    submittedAt: '2026-12-27T08:15:25.000Z',
  });

  const step1 = ingestPrintJob([], first);
  assert.equal(step1.duplicate, false);
  assert.equal(step1.jobs.length, 1);

  const step2 = ingestPrintJob(step1.jobs, duplicate);
  assert.equal(step2.duplicate, true);
  assert.equal(step2.jobs.length, 1);

  const step3 = ingestPrintJob(step2.jobs, differentPrinter);
  assert.equal(step3.duplicate, false);
  assert.equal(step3.jobs.length, 2);
});

test('missing timestamps and durations return Unknown rather than fabricating values', () => {
  assert.equal(formatDateTimeOrUnknown(null), 'Unknown');
  assert.equal(calculateJobDurationSeconds({ submittedAt: '2026-12-27T10:00:00Z', startedAt: null, completedAt: null }), null);
  assert.equal(formatDurationOrUnknown(null), 'Unknown');
  assert.equal(
    calculateJobDurationSeconds({
      submittedAt: '2026-12-27T10:00:00Z',
      startedAt: '2026-12-27T10:00:05Z',
      completedAt: '2026-12-27T10:00:35Z',
    }),
    30
  );
  assert.equal(formatDurationOrUnknown(75), '1m 15s');
});

test('7-day rolling retention removes expired records and preserves recent ones', () => {
  const now = new Date('2026-12-27T12:00:00.000Z');
  const recent = makeSampleJob({ id: 'recent', jobId: 1, submittedAt: '2026-12-21T12:00:00.000Z' }); // 6 days old
  const edge = makeSampleJob({ id: 'edge', jobId: 2, submittedAt: '2026-12-20T12:00:00.000Z' }); // exactly 7 days old
  const expired = makeSampleJob({ id: 'expired', jobId: 3, submittedAt: '2026-12-19T11:59:59.000Z' }); // >7 days old

  const res = applyRetentionCleanup([recent, edge, expired], 7, now);
  assert.equal(res.deletedCount, 1);
  assert.deepEqual(
    res.retained.map((j) => j.id),
    ['recent', 'edge']
  );
});

test('multi-printer stats, paper size stats, daily reports, filter, and CSV export', () => {
  const now = new Date('2026-12-27T15:00:00.000Z');
  const printers: PrinterConfig[] = [
    {
      id: 'p1',
      name: 'Printer A',
      portName: 'USB001',
      driverName: 'Driver A',
      isDefault: true,
      isNetwork: false,
      isOnline: true,
      monitoringEnabled: true,
      defaultPaperSize: 'A4',
      driverReportsConfirmedPages: true,
    },
    {
      id: 'p2',
      name: 'Printer B',
      portName: 'IP_1',
      driverName: 'Driver B',
      isDefault: false,
      isNetwork: true,
      isOnline: true,
      monitoringEnabled: true,
      defaultPaperSize: 'A3',
      driverReportsConfirmedPages: false,
    },
  ];
  const jobs = [
    makeSampleJob({ id: 'a1', printerName: 'Printer A', jobId: 1, paperSize: 'A4', documentName: 'Alpha.pdf', submittedAt: '2026-12-27T08:00:00.000Z', confirmedPages: 6 }),
    makeSampleJob({ id: 'a2', printerName: 'Printer A', jobId: 2, paperSize: 'A4', documentName: 'Beta.pdf', submittedAt: '2026-12-27T11:00:00.000Z', confirmedPages: 6 }),
    makeSampleJob({ id: 'b1', printerName: 'Printer B', jobId: 3, paperSize: 'A3', documentName: 'Blueprint.dwg', submittedAt: '2026-12-26T09:00:00.000Z', confirmedPages: null }),
  ];

  const pStats = calculatePrinterStats(printers, jobs, now);
  assert.equal(pStats[0].counters.totalJobs, 2);
  assert.equal(pStats[0].firstPrintToday, '2026-12-27T08:00:00.000Z');
  assert.equal(pStats[0].lastPrintAt, '2026-12-27T11:00:00.000Z');
  assert.equal(pStats[1].counters.totalJobs, 1);

  const paperStats = calculatePaperSizeStats(jobs);
  assert.equal(paperStats.find((x) => x.paperSize === 'A4')?.jobs, 2);
  assert.equal(paperStats.find((x) => x.paperSize === 'A3')?.unknownConfirmedJobs, 1);

  const reports = buildDailyReports(jobs);
  assert.equal(reports.length, 2);

  const filtered = filterPrintHistory(jobs, {
    search: 'blueprint',
    printerName: 'ALL',
    status: 'ALL',
    dateFrom: '',
    dateTo: '',
    paperSize: 'A3',
  });
  assert.equal(filtered.length, 1);

  const csv = exportHistoryToCsv(filtered);
  assert.ok(csv.includes('Blueprint.dwg'));
  assert.ok(csv.includes('Unknown'));
});
