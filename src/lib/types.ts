export type PaperSizeType = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal' | 'Custom';

export type JobStatus =
  | 'Completed'
  | 'Printing'
  | 'Spooled'
  | 'Failed'
  | 'Cancelled'
  | 'Unknown';

export type CaptureSource = 'Spooler API' | 'Event Log 307' | 'Spooler + Event Log';

export type StartupMode = 'WindowsService' | 'UserTrayOnly';

export interface PrinterConfig {
  id: string;
  name: string;
  portName: string;
  driverName: string;
  isDefault: boolean;
  isNetwork: boolean;
  isOnline: boolean;
  monitoringEnabled: boolean;
  defaultPaperSize: PaperSizeType;
  driverReportsConfirmedPages: boolean;
}

export interface PrintJobRecord {
  id: string;
  dedupKey: string;
  printerName: string;
  jobId: number;
  documentName: string;
  paperSize: PaperSizeType;
  paperWidthMm: number | null;
  paperLengthMm: number | null;
  requestedCopies: number;
  pagesPerCopy: number | null;
  /** Requested total pages (pagesPerCopy * requestedCopies), or null if driver omitted page count. */
  requestedPages: number | null;
  /** Confirmed completed physical pages reported by Event Log 307 or driver. Null means Unknown. */
  confirmedPages: number | null;
  status: JobStatus;
  submittedAt: string; // ISO string
  startedAt: string | null; // ISO string or null when driver does not provide it
  completedAt: string | null; // ISO string or null when unavailable
  captureSource: CaptureSource;
}

export interface AppSettings {
  databasePath: string;
  retentionDays: number;
  autoCleanupDaily: boolean;
  lastCleanupAt: string | null;
  lastCleanupDeletedCount: number;
  startupMode: StartupMode;
  startWithWindows: boolean;
  enableEventLogCorrelation: boolean;
  spoolerPollIntervalMs: number;
  captureDocumentNames: boolean;
  lastIntegrityCheckAt: string | null;
  lastIntegrityStatus: 'OK' | 'Not Checked';
}

export interface CounterSummary {
  totalJobs: number;
  totalRequestedCopies: number;
  totalRequestedPages: number;
  unknownRequestedPageJobs: number;
  totalConfirmedPages: number;
  unknownConfirmedPageJobs: number;
  completedJobs: number;
  failedJobs: number;
  cancelledJobs: number;
  activeJobs: number;
}

export interface PrinterStats {
  printer: PrinterConfig;
  counters: CounterSummary;
  firstPrintToday: string | null;
  lastPrintAt: string | null;
  lastPrintDurationSec: number | null;
}

export interface PaperSizeStats {
  paperSize: PaperSizeType;
  jobs: number;
  requestedCopies: number;
  requestedPages: number;
  confirmedPages: number;
  unknownConfirmedJobs: number;
}

export interface DailyReportRow {
  dateKey: string; // YYYY-MM-DD local
  totalJobs: number;
  requestedCopies: number;
  requestedPages: number;
  confirmedPages: number;
  completedJobs: number;
  failedJobs: number;
  cancelledJobs: number;
  firstPrintAt: string | null;
  lastPrintAt: string | null;
}

export interface CleanupResult {
  retained: PrintJobRecord[];
  deletedCount: number;
  cutoffIso: string;
}

export interface TrackerState {
  printers: PrinterConfig[];
  jobs: PrintJobRecord[];
  settings: AppSettings;
}

export interface HistoryFilter {
  search: string;
  printerName: string; // 'ALL' or exact printer name
  status: string; // 'ALL' or JobStatus
  dateFrom: string; // YYYY-MM-DD or ''
  dateTo: string; // YYYY-MM-DD or ''
  paperSize: string; // 'ALL' or PaperSizeType
}
