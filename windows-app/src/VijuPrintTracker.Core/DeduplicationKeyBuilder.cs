using System;

namespace VijuPrintTracker.Core
{
    public static class DeduplicationKeyBuilder
    {
        /// <summary>
        /// Produces a stable key across Spooler API and Event Log 307 so the same job
        /// on the same printer and local day is updated/merged rather than duplicated.
        /// </summary>
        public static string Build(string printerName, int jobId, DateTime submittedAtUtc)
        {
            string normalizedPrinter = (printerName ?? "unknown").Trim().ToLowerInvariant();
            string dayKey = submittedAtUtc.ToLocalTime().ToString("yyyy-MM-dd");
            return normalizedPrinter + "|" + jobId + "|" + dayKey;
        }
    }
}
