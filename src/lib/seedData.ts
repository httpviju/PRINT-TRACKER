import { buildDedupKey, calculateRequestedPages } from './printEngine';
import type { AppSettings, PrinterConfig, PrintJobRecord, TrackerState } from './types';

function isoHoursAgo(hoursAgo: number, now: Date): string {
  return new Date(now.getTime() - hoursAgo * 60 * 60 * 1000).toISOString();
}

function isoDaysAgoAt(daysAgo: number, hour: number, minute: number, second: number, now: Date): string {
  const d = new Date(now.getTime());
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, second, 0);
  if (d.getTime() > now.getTime()) {
    return new Date(now.getTime() - 2 * 60 * 1000).toISOString();
  }
  return d.toISOString();
}

function makeJob(params: {
  id: string;
  printerName: string;
  jobId: number;
  documentName: string;
  paperSize: PrintJobRecord['paperSize'];
  paperWidthMm: number | null;
  paperLengthMm: number | null;
  requestedCopies: number;
  pagesPerCopy: number | null;
  confirmedPages: number | null;
  status: PrintJobRecord['status'];
  submittedAt: string;
  startedOffsetSec: number | null;
  completedOffsetSec: number | null;
  captureSource: PrintJobRecord['captureSource'];
}): PrintJobRecord {
  const subMs = new Date(params.submittedAt).getTime();
  return {
    id: params.id,
    dedupKey: buildDedupKey(params.printerName, params.jobId, params.submittedAt),
    printerName: params.printerName,
    jobId: params.jobId,
    documentName: params.documentName,
    paperSize: params.paperSize,
    paperWidthMm: params.paperWidthMm,
    paperLengthMm: params.paperLengthMm,
    requestedCopies: params.requestedCopies,
    pagesPerCopy: params.pagesPerCopy,
    requestedPages: calculateRequestedPages(params.pagesPerCopy, params.requestedCopies),
    confirmedPages: params.confirmedPages,
    status: params.status,
    submittedAt: params.submittedAt,
    startedAt:
      params.startedOffsetSec === null ? null : new Date(subMs + params.startedOffsetSec * 1000).toISOString(),
    completedAt:
      params.completedOffsetSec === null ? null : new Date(subMs + params.completedOffsetSec * 1000).toISOString(),
    captureSource: params.captureSource,
  };
}

export function createSeedState(now: Date = new Date()): TrackerState {
  const printers: PrinterConfig[] = [
    {
      id: 'prt-hp-404',
      name: 'HP LaserJet Pro M404dn',
      portName: 'USB001',
      driverName: 'HP Universal Printing PCL 6',
      isDefault: true,
      isNetwork: false,
      isOnline: true,
      monitoringEnabled: true,
      defaultPaperSize: 'A4',
      driverReportsConfirmedPages: true,
    },
    {
      id: 'prt-canon-lbp',
      name: 'Canon imageRUNNER 2425',
      portName: 'IP_192.168.1.45',
      driverName: 'Canon Generic Plus UFR II',
      isDefault: false,
      isNetwork: true,
      isOnline: true,
      monitoringEnabled: true,
      defaultPaperSize: 'A3',
      driverReportsConfirmedPages: false,
    },
    {
      id: 'prt-epson-l3250',
      name: 'Epson L3250 Series',
      portName: 'USB002',
      driverName: 'EPSON L3250 ESC/P-R',
      isDefault: false,
      isNetwork: false,
      isOnline: true,
      monitoringEnabled: true,
      defaultPaperSize: 'A4',
      driverReportsConfirmedPages: false,
    },
    {
      id: 'prt-brother-hl',
      name: 'Brother HL-L2321D',
      portName: 'IP_192.168.1.82',
      driverName: 'Brother Laser Type1 Class Driver',
      isDefault: false,
      isNetwork: true,
      isOnline: false,
      monitoringEnabled: true,
      defaultPaperSize: 'Legal',
      driverReportsConfirmedPages: true,
    },
  ];

  const jobs: PrintJobRecord[] = [
    makeJob({
      id: 'job-101',
      printerName: 'HP LaserJet Pro M404dn',
      jobId: 418,
      documentName: 'GST_Invoice_Dec2026_1042.pdf',
      paperSize: 'A4',
      paperWidthMm: 210,
      paperLengthMm: 297,
      requestedCopies: 3,
      pagesPerCopy: 2,
      confirmedPages: 6,
      status: 'Completed',
      submittedAt: isoHoursAgo(0.4, now),
      startedOffsetSec: 2,
      completedOffsetSec: 21,
      captureSource: 'Spooler + Event Log',
    }),
    makeJob({
      id: 'job-102',
      printerName: 'Canon imageRUNNER 2425',
      jobId: 419,
      documentName: 'FloorPlan_BlockB_Rev4.dwg',
      paperSize: 'A3',
      paperWidthMm: 297,
      paperLengthMm: 420,
      requestedCopies: 2,
      pagesPerCopy: 4,
      confirmedPages: null, // Driver does not report physical completed pages
      status: 'Completed',
      submittedAt: isoHoursAgo(1.5, now),
      startedOffsetSec: null,
      completedOffsetSec: 44,
      captureSource: 'Spooler API',
    }),
    makeJob({
      id: 'job-103',
      printerName: 'Epson L3250 Series',
      jobId: 420,
      documentName: 'Delivery_Challan_889.xlsx',
      paperSize: 'A5',
      paperWidthMm: 148,
      paperLengthMm: 210,
      requestedCopies: 1,
      pagesPerCopy: 3,
      confirmedPages: null,
      status: 'Cancelled',
      submittedAt: isoHoursAgo(2.2, now),
      startedOffsetSec: null,
      completedOffsetSec: null,
      captureSource: 'Spooler API',
    }),
    makeJob({
      id: 'job-104',
      printerName: 'HP LaserJet Pro M404dn',
      jobId: 412,
      documentName: 'Monthly_Dispatch_Register.pdf',
      paperSize: 'Letter',
      paperWidthMm: 216,
      paperLengthMm: 279,
      requestedCopies: 2,
      pagesPerCopy: 5,
      confirmedPages: 10,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(1, 10, 14, 22, now),
      startedOffsetSec: 3,
      completedOffsetSec: 38,
      captureSource: 'Spooler + Event Log',
    }),
    makeJob({
      id: 'job-105',
      printerName: 'Brother HL-L2321D',
      jobId: 413,
      documentName: 'Vendor_Agreement_Draft.docx',
      paperSize: 'Legal',
      paperWidthMm: 216,
      paperLengthMm: 356,
      requestedCopies: 1,
      pagesPerCopy: 7,
      confirmedPages: 0,
      status: 'Failed',
      submittedAt: isoDaysAgoAt(1, 15, 48, 9, now),
      startedOffsetSec: 4,
      completedOffsetSec: null,
      captureSource: 'Spooler API',
    }),
    makeJob({
      id: 'job-106',
      printerName: 'Canon imageRUNNER 2425',
      jobId: 405,
      documentName: 'Poster_SafetyNotice_Print.pdf',
      paperSize: 'A3',
      paperWidthMm: 297,
      paperLengthMm: 420,
      requestedCopies: 5,
      pagesPerCopy: 1,
      confirmedPages: null,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(2, 11, 20, 40, now),
      startedOffsetSec: null,
      completedOffsetSec: 33,
      captureSource: 'Spooler API',
    }),
    makeJob({
      id: 'job-107',
      printerName: 'Epson L3250 Series',
      jobId: 406,
      documentName: 'Barcode_Label_Sheet_14.pdf',
      paperSize: 'Custom',
      paperWidthMm: 100,
      paperLengthMm: 150,
      requestedCopies: 4,
      pagesPerCopy: 1,
      confirmedPages: null,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(2, 16, 5, 11, now),
      startedOffsetSec: 2,
      completedOffsetSec: 18,
      captureSource: 'Spooler API',
    }),
    makeJob({
      id: 'job-108',
      printerName: 'HP LaserJet Pro M404dn',
      jobId: 398,
      documentName: 'Bank_Reconciliation_Q4.xlsx',
      paperSize: 'A4',
      paperWidthMm: 210,
      paperLengthMm: 297,
      requestedCopies: 1,
      pagesPerCopy: 12,
      confirmedPages: 12,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(3, 9, 42, 5, now),
      startedOffsetSec: 1,
      completedOffsetSec: 46,
      captureSource: 'Spooler + Event Log',
    }),
    makeJob({
      id: 'job-109',
      printerName: 'Brother HL-L2321D',
      jobId: 391,
      documentName: 'Lease_Renewal_ClauseB.pdf',
      paperSize: 'Legal',
      paperWidthMm: 216,
      paperLengthMm: 356,
      requestedCopies: 2,
      pagesPerCopy: 6,
      confirmedPages: 12,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(4, 14, 12, 30, now),
      startedOffsetSec: 3,
      completedOffsetSec: 52,
      captureSource: 'Spooler + Event Log',
    }),
    makeJob({
      id: 'job-110',
      printerName: 'HP LaserJet Pro M404dn',
      jobId: 384,
      documentName: 'Purchase_Order_PO9041.pdf',
      paperSize: 'A4',
      paperWidthMm: 210,
      paperLengthMm: 297,
      requestedCopies: 2,
      pagesPerCopy: 3,
      confirmedPages: 6,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(5, 11, 30, 18, now),
      startedOffsetSec: 2,
      completedOffsetSec: 19,
      captureSource: 'Spooler + Event Log',
    }),
    makeJob({
      id: 'job-111',
      printerName: 'Canon imageRUNNER 2425',
      jobId: 377,
      documentName: 'Site_Elevation_Drawings.pdf',
      paperSize: 'A3',
      paperWidthMm: 297,
      paperLengthMm: 420,
      requestedCopies: 1,
      pagesPerCopy: 8,
      confirmedPages: null,
      status: 'Completed',
      submittedAt: isoDaysAgoAt(6, 13, 18, 44, now),
      startedOffsetSec: null,
      completedOffsetSec: null,
      captureSource: 'Event Log 307',
    }),
  ];

  const settings: AppSettings = {
    databasePath: 'C:\\ProgramData\\VIJU Print Tracker\\print_tracker.db',
    retentionDays: 7,
    autoCleanupDaily: true,
    lastCleanupAt: isoHoursAgo(6, now),
    lastCleanupDeletedCount: 3,
    startupMode: 'WindowsService',
    startWithWindows: true,
    enableEventLogCorrelation: true,
    spoolerPollIntervalMs: 1500,
    captureDocumentNames: true,
    lastIntegrityCheckAt: isoHoursAgo(6, now),
    lastIntegrityStatus: 'OK',
  };

  return { printers, jobs, settings };
}
