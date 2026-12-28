using System;
using System.Collections.Generic;
using System.Linq;

namespace VijuPrintTracker.Core
{
    public sealed class RetentionPolicy
    {
        public int RetentionDays { get; }

        public RetentionPolicy(int retentionDays = 7)
        {
            RetentionDays = retentionDays < 1 ? 7 : retentionDays;
        }

        public DateTime GetCutoffUtc(DateTime nowUtc)
        {
            return nowUtc.ToUniversalTime().AddDays(-RetentionDays);
        }

        public bool IsExpired(DateTime recordSubmittedUtc, DateTime nowUtc)
        {
            return recordSubmittedUtc.ToUniversalTime() < GetCutoffUtc(nowUtc);
        }

        public List<PrintJobRecord> FilterRetained(IEnumerable<PrintJobRecord> records, DateTime nowUtc, out int deletedCount)
        {
            var cutoff = GetCutoffUtc(nowUtc);
            var retained = new List<PrintJobRecord>();
            deletedCount = 0;

            foreach (var r in records ?? Enumerable.Empty<PrintJobRecord>())
            {
                if (r.SubmittedAtUtc.ToUniversalTime() >= cutoff)
                {
                    retained.Add(r);
                }
                else
                {
                    deletedCount++;
                }
            }

            return retained;
        }
    }
}
