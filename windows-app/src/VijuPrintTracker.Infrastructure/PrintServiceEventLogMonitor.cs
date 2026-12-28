using System;
using System.Collections.Generic;
using System.Diagnostics.Eventing.Reader;
using VijuPrintTracker.Core;

namespace VijuPrintTracker.Infrastructure
{
    /// <summary>
    /// Reads completed print job records from Microsoft-Windows-PrintService/Operational (Event ID 307).
    /// On Windows 7 SP1 this log is disabled by default and must be enabled once via:
    /// wevtutil sl Microsoft-Windows-PrintService/Operational /e:true
    /// </summary>
    public sealed class PrintServiceEventLogMonitor
    {
        private const string LogName = "Microsoft-Windows-PrintService/Operational";

        public bool IsOperationalLogEnabled()
        {
            try
            {
                using (var config = new EventLogConfiguration(LogName))
                {
                    return config.IsEnabled;
                }
            }
            catch
            {
                return false;
            }
        }

        public List<PrintJobRecord> ReadRecentCompletedJobs(DateTime sinceUtc, bool captureDocumentNames)
        {
            var records = new List<PrintJobRecord>();
            if (!IsOperationalLogEnabled())
            {
                return records;
            }

            string queryStr = string.Format(
                "*[System[(EventID=307) and TimeCreated[@SystemTime>='{0}']]]",
                sinceUtc.ToUniversalTime().ToString("o"));

            var query = new EventLogQuery(LogName, PathType.LogName, queryStr);
            try
            {
                using (var reader = new EventLogReader(query))
                {
                    EventRecord ev;
                    while ((ev = reader.ReadEvent()) != null)
                    {
                        using (ev)
                        {
                            var record = ParseEvent307(ev, captureDocumentNames);
                            if (record != null)
                            {
                                records.Add(record);
                            }
                        }
                    }
                }
            }
            catch
            {
                // Return records collected so far; log access can fail for restricted accounts.
            }

            return records;
        }

        private static PrintJobRecord ParseEvent307(EventRecord ev, bool captureDocumentNames)
        {
            if (ev.Properties == null || ev.Properties.Count < 8)
            {
                return null;
            }

            // Standard PrintService Event ID 307 payload order:
            // [0] JobId, [1] DocumentName, [2] UserName, [3] MachineName,
            // [4] PrinterName, [5] PortName, [6] SizeBytes, [7] PagesPrinted
            int jobId;
            int.TryParse(Convert.ToString(ev.Properties[0].Value), out jobId);
            string docName = captureDocumentNames ? Convert.ToString(ev.Properties[1].Value) : "(Hidden)";
            string printerName = Convert.ToString(ev.Properties[4].Value);
            int pages;
            int? confirmedPages = int.TryParse(Convert.ToString(ev.Properties[7].Value), out pages) && pages > 0
                ? pages
                : (int?)null;

            DateTime completedUtc = (ev.TimeCreated ?? DateTime.UtcNow).ToUniversalTime();
            return new PrintJobRecord
            {
                PrinterName = string.IsNullOrWhiteSpace(printerName) ? "Unknown" : printerName,
                JobId = jobId,
                DocumentName = string.IsNullOrWhiteSpace(docName) ? "Untitled Document" : docName,
                RequestedCopies = 1,
                PagesPerCopy = null,
                RequestedPages = null,
                ConfirmedPages = confirmedPages,
                PaperSize = PaperSizeType.Custom,
                Status = JobStatus.Completed,
                SubmittedAtUtc = completedUtc,
                StartedAtUtc = null,
                CompletedAtUtc = completedUtc,
                CaptureSource = "Event Log 307",
                DedupKey = DeduplicationKeyBuilder.Build(printerName, jobId, completedUtc)
            };
        }
    }
}
