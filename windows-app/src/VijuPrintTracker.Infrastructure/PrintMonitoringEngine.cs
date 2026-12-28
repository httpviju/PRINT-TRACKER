using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;
using VijuPrintTracker.Core;

namespace VijuPrintTracker.Infrastructure
{
    public sealed class PrintMonitoringEngine : IDisposable
    {
        private readonly IPrinterDetector _printerDetector;
        private readonly SqlitePrintRepository _repository;
        private readonly PrintServiceEventLogMonitor _eventLogMonitor;
        private readonly AppSettings _settings;
        private Timer _pollTimer;
        private DateTime _lastCleanupDate = DateTime.MinValue;
        private DateTime _lastEventLogReadUtc = DateTime.UtcNow.AddMinutes(-15);
        private int _isPolling;

        public bool IsRunning { get; private set; }
        public DateTime? LastHeartbeatUtc { get; private set; }

        public PrintMonitoringEngine(
            IPrinterDetector printerDetector,
            SqlitePrintRepository repository,
            PrintServiceEventLogMonitor eventLogMonitor,
            AppSettings settings)
        {
            _printerDetector = printerDetector;
            _repository = repository;
            _eventLogMonitor = eventLogMonitor;
            _settings = settings;
        }

        public void Start()
        {
            if (IsRunning) return;
            _repository.InitializeAndRecover();
            RunDailyCleanupIfDue(DateTime.UtcNow);
            PollOnce();
            int interval = Math.Max(500, _settings.PollIntervalMs);
            _pollTimer = new Timer(_ => PollOnce(), null, interval, interval);
            IsRunning = true;
        }

        public void Stop()
        {
            IsRunning = false;
            _pollTimer?.Dispose();
            _pollTimer = null;
        }

        public void PollOnce()
        {
            if (Interlocked.Exchange(ref _isPolling, 1) == 1)
            {
                return;
            }

            try
            {
                LastHeartbeatUtc = DateTime.UtcNow;
                var printers = _printerDetector.DetectInstalledPrinters();
                foreach (var printer in printers)
                {
                    _repository.UpsertPrinter(printer);
                    if (printer.MonitoringEnabled)
                    {
                        PollPrinterQueue(printer.Name);
                    }
                }

                if (_settings.EnableEventLogCorrelation)
                {
                    var eventJobs = _eventLogMonitor.ReadRecentCompletedJobs(_lastEventLogReadUtc, _settings.CaptureDocumentNames);
                    foreach (var job in eventJobs)
                    {
                        _repository.UpsertJob(job);
                    }
                    _lastEventLogReadUtc = DateTime.UtcNow.AddSeconds(-30);
                }

                RunDailyCleanupIfDue(DateTime.UtcNow);
            }
            catch
            {
                // Keep monitoring loop alive across transient spooler restarts or offline printers.
            }
            finally
            {
                Interlocked.Exchange(ref _isPolling, 0);
            }
        }

        private void PollPrinterQueue(string printerName)
        {
            IntPtr hPrinter;
            if (!Win32SpoolerNative.OpenPrinterW(printerName, out hPrinter, IntPtr.Zero))
            {
                return;
            }

            try
            {
                uint cbNeeded = 0;
                uint cReturned = 0;
                Win32SpoolerNative.EnumJobsW(hPrinter, 0, 128, 2, IntPtr.Zero, 0, out cbNeeded, out cReturned);
                if (cbNeeded == 0) return;

                IntPtr buffer = Marshal.AllocHGlobal((int)cbNeeded);
                try
                {
                    if (!Win32SpoolerNative.EnumJobsW(hPrinter, 0, 128, 2, buffer, cbNeeded, out cbNeeded, out cReturned))
                    {
                        return;
                    }

                    int structSize = Marshal.SizeOf(typeof(Win32SpoolerNative.JOB_INFO_2));
                    for (int i = 0; i < cReturned; i++)
                    {
                        var info = (Win32SpoolerNative.JOB_INFO_2)Marshal.PtrToStructure(
                            IntPtr.Add(buffer, i * structSize), typeof(Win32SpoolerNative.JOB_INFO_2));
                        _repository.UpsertJob(MapJobInfo(printerName, info));
                    }
                }
                finally
                {
                    Marshal.FreeHGlobal(buffer);
                }
            }
            finally
            {
                Win32SpoolerNative.ClosePrinter(hPrinter);
            }
        }

        private PrintJobRecord MapJobInfo(string printerName, Win32SpoolerNative.JOB_INFO_2 info)
        {
            short? dmPaper = null;
            short? dmWidth = null;
            short? dmLength = null;
            int copies = 1;

            if (info.pDevMode != IntPtr.Zero)
            {
                try
                {
                    var dm = (Win32SpoolerNative.DEVMODEW)Marshal.PtrToStructure(
                        info.pDevMode, typeof(Win32SpoolerNative.DEVMODEW));
                    dmPaper = dm.dmPaperSize;
                    dmWidth = dm.dmPaperWidth;
                    dmLength = dm.dmPaperLength;
                    copies = dm.dmCopies > 0 ? dm.dmCopies : 1;
                }
                catch
                {
                    copies = 1;
                }
            }

            DateTime submittedUtc = info.Submitted.ToUtcDateTime() ?? DateTime.UtcNow;
            int? pagesPerCopy = info.TotalPages > 0 ? (int?)info.TotalPages : null;
            int? confirmedPages = info.PagesPrinted > 0 ? (int?)info.PagesPrinted : null;
            JobStatus status = MapStatus(info.Status);

            return new PrintJobRecord
            {
                PrinterName = printerName,
                JobId = (int)info.JobId,
                DocumentName = _settings.CaptureDocumentNames
                    ? (string.IsNullOrWhiteSpace(info.pDocument) ? "Untitled Document" : info.pDocument)
                    : "(Hidden)",
                PaperSize = PaperSizeClassifier.Classify(dmPaper, dmWidth, dmLength),
                PaperWidthMm = dmWidth.HasValue && dmWidth.Value > 0 ? (double?)(dmWidth.Value / 10.0) : null,
                PaperLengthMm = dmLength.HasValue && dmLength.Value > 0 ? (double?)(dmLength.Value / 10.0) : null,
                RequestedCopies = copies,
                PagesPerCopy = pagesPerCopy,
                RequestedPages = PrintCountersCalculator.CalculateRequestedPages(pagesPerCopy, copies),
                ConfirmedPages = confirmedPages,
                Status = status,
                SubmittedAtUtc = submittedUtc,
                StartedAtUtc = status == JobStatus.Printing ? (DateTime?)DateTime.UtcNow : null,
                CompletedAtUtc = status == JobStatus.Completed ? (DateTime?)DateTime.UtcNow : null,
                CaptureSource = "Spooler API",
                DedupKey = DeduplicationKeyBuilder.Build(printerName, (int)info.JobId, submittedUtc)
            };
        }

        private static JobStatus MapStatus(uint statusFlags)
        {
            if ((statusFlags & Win32SpoolerNative.JOB_STATUS_ERROR) != 0 ||
                (statusFlags & Win32SpoolerNative.JOB_STATUS_BLOCKED_DEVQ) != 0 ||
                (statusFlags & Win32SpoolerNative.JOB_STATUS_PAPEROUT) != 0)
            {
                return JobStatus.Failed;
            }
            if ((statusFlags & Win32SpoolerNative.JOB_STATUS_DELETING) != 0 ||
                (statusFlags & Win32SpoolerNative.JOB_STATUS_DELETED) != 0)
            {
                return JobStatus.Cancelled;
            }
            if ((statusFlags & Win32SpoolerNative.JOB_STATUS_COMPLETE) != 0 ||
                (statusFlags & Win32SpoolerNative.JOB_STATUS_PRINTED) != 0)
            {
                return JobStatus.Completed;
            }
            if ((statusFlags & Win32SpoolerNative.JOB_STATUS_PRINTING) != 0)
            {
                return JobStatus.Printing;
            }
            if ((statusFlags & Win32SpoolerNative.JOB_STATUS_SPOOLING) != 0)
            {
                return JobStatus.Spooled;
            }
            return JobStatus.Unknown;
        }

        private void RunDailyCleanupIfDue(DateTime nowUtc)
        {
            if (!_settings.AutoCleanupDaily) return;
            if (_lastCleanupDate.Date == nowUtc.Date) return;

            _repository.PurgeExpiredJobs(_settings.RetentionDays, nowUtc);
            _repository.SaveSetting("last_cleanup_utc", nowUtc.ToString("o"));
            _lastCleanupDate = nowUtc.Date;
        }

        public void Dispose()
        {
            Stop();
        }
    }
}
