using System;
using System.Collections.Generic;
using System.Linq;

namespace VijuPrintTracker.Core
{
    public static class PrintCountersCalculator
    {
        public static int? CalculateRequestedPages(int? pagesPerCopy, int requestedCopies)
        {
            if (!pagesPerCopy.HasValue || pagesPerCopy.Value < 0)
            {
                return null;
            }
            int safeCopies = requestedCopies < 1 ? 1 : requestedCopies;
            return pagesPerCopy.Value * safeCopies;
        }

        public static CounterSummary Summarize(IEnumerable<PrintJobRecord> jobs)
        {
            var summary = new CounterSummary();
            if (jobs == null)
            {
                return summary;
            }

            foreach (var job in jobs)
            {
                summary.TotalJobs++;
                summary.TotalRequestedCopies += Math.Max(0, job.RequestedCopies);

                if (job.RequestedPages.HasValue)
                {
                    summary.TotalRequestedPages += Math.Max(0, job.RequestedPages.Value);
                }
                else
                {
                    summary.UnknownRequestedPageJobs++;
                }

                if (job.ConfirmedPages.HasValue)
                {
                    summary.TotalConfirmedPages += Math.Max(0, job.ConfirmedPages.Value);
                }
                else
                {
                    summary.UnknownConfirmedPageJobs++;
                }

                switch (job.Status)
                {
                    case JobStatus.Completed:
                        summary.CompletedJobs++;
                        break;
                    case JobStatus.Failed:
                        summary.FailedJobs++;
                        break;
                    case JobStatus.Cancelled:
                        summary.CancelledJobs++;
                        break;
                }
            }

            return summary;
        }

        public static List<DailyReportRow> BuildDailyReports(IEnumerable<PrintJobRecord> jobs)
        {
            if (jobs == null)
            {
                return new List<DailyReportRow>();
            }

            return jobs
                .GroupBy(j => j.SubmittedAtUtc.ToLocalTime().ToString("yyyy-MM-dd"))
                .OrderByDescending(g => g.Key)
                .Select(g =>
                {
                    var ordered = g.OrderBy(j => j.SubmittedAtUtc).ToList();
                    var c = Summarize(ordered);
                    return new DailyReportRow
                    {
                        DateKey = g.Key,
                        TotalJobs = c.TotalJobs,
                        RequestedCopies = c.TotalRequestedCopies,
                        RequestedPages = c.TotalRequestedPages,
                        ConfirmedPages = c.TotalConfirmedPages,
                        CompletedJobs = c.CompletedJobs,
                        FailedJobs = c.FailedJobs,
                        CancelledJobs = c.CancelledJobs,
                        FirstPrintAtUtc = ordered.Count > 0 ? ordered[0].SubmittedAtUtc : (DateTime?)null,
                        LastPrintAtUtc = ordered.Count > 0 ? ordered[ordered.Count - 1].SubmittedAtUtc : (DateTime?)null
                    };
                })
                .ToList();
        }
    }
}
