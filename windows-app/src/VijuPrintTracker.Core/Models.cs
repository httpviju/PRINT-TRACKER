using System;

namespace VijuPrintTracker.Core
{
    public enum PaperSizeType
    {
        A4,
        A3,
        A5,
        Letter,
        Legal,
        Custom
    }

    public enum JobStatus
    {
        Completed,
        Printing,
        Spooled,
        Failed,
        Cancelled,
        Unknown
    }

    public sealed class PrinterInfo
    {
        public string Name { get; set; }
        public string PortName { get; set; }
        public string DriverName { get; set; }
        public bool IsDefault { get; set; }
        public bool IsNetwork { get; set; }
        public bool IsOnline { get; set; }
        public bool MonitoringEnabled { get; set; } = true;
        public PaperSizeType DefaultPaperSize { get; set; } = PaperSizeType.A4;
    }

    public sealed class PrintJobRecord
    {
        public long Id { get; set; }
        public string DedupKey { get; set; }
        public string PrinterName { get; set; }
        public int JobId { get; set; }
        public string DocumentName { get; set; }
        public PaperSizeType PaperSize { get; set; } = PaperSizeType.Custom;
        public double? PaperWidthMm { get; set; }
        public double? PaperLengthMm { get; set; }
        public int RequestedCopies { get; set; } = 1;
        public int? PagesPerCopy { get; set; }
        public int? RequestedPages { get; set; }
        /// <summary>
        /// Confirmed completed physical pages reported by Event Log 307 or spooler driver.
        /// Remains null ("Unknown") when the driver does not report confirmed output.
        /// </summary>
        public int? ConfirmedPages { get; set; }
        public JobStatus Status { get; set; } = JobStatus.Unknown;
        public DateTime SubmittedAtUtc { get; set; }
        public DateTime? StartedAtUtc { get; set; }
        public DateTime? CompletedAtUtc { get; set; }
        public string CaptureSource { get; set; }

        public int? GetDurationSeconds()
        {
            if (!CompletedAtUtc.HasValue)
            {
                return null;
            }
            var start = StartedAtUtc ?? SubmittedAtUtc;
            var diff = CompletedAtUtc.Value - start;
            return diff.TotalSeconds < 0 ? (int?)null : (int)Math.Round(diff.TotalSeconds);
        }
    }

    public sealed class CounterSummary
    {
        public int TotalJobs { get; set; }
        public int TotalRequestedCopies { get; set; }
        public int TotalRequestedPages { get; set; }
        public int UnknownRequestedPageJobs { get; set; }
        public int TotalConfirmedPages { get; set; }
        public int UnknownConfirmedPageJobs { get; set; }
        public int CompletedJobs { get; set; }
        public int FailedJobs { get; set; }
        public int CancelledJobs { get; set; }
    }

    public sealed class DailyReportRow
    {
        public string DateKey { get; set; }
        public int TotalJobs { get; set; }
        public int RequestedCopies { get; set; }
        public int RequestedPages { get; set; }
        public int ConfirmedPages { get; set; }
        public int CompletedJobs { get; set; }
        public int FailedJobs { get; set; }
        public int CancelledJobs { get; set; }
        public DateTime? FirstPrintAtUtc { get; set; }
        public DateTime? LastPrintAtUtc { get; set; }
    }

    public sealed class AppSettings
    {
        public string DatabasePath { get; set; } = @"C:\ProgramData\VIJU Print Tracker\print_tracker.db";
        public int RetentionDays { get; set; } = 7;
        public bool AutoCleanupDaily { get; set; } = true;
        public bool EnableEventLogCorrelation { get; set; } = true;
        public bool CaptureDocumentNames { get; set; } = true;
        public int PollIntervalMs { get; set; } = 1500;
        public DateTime? LastCleanupUtc { get; set; }
    }
}
