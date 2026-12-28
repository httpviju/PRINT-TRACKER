using System;
using System.IO;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using VijuPrintTracker.Core;
using VijuPrintTracker.Infrastructure;

namespace VijuPrintTracker.Tests
{
    [TestClass]
    public sealed class PrintTrackerTests
    {
        [TestMethod]
        public void PaperSizeClassifier_MapsStandardWin32CodesAndDimensions()
        {
            Assert.AreEqual(PaperSizeType.A4, PaperSizeClassifier.Classify(PaperSizeClassifier.DMPAPER_A4, null, null));
            Assert.AreEqual(PaperSizeType.A3, PaperSizeClassifier.Classify(PaperSizeClassifier.DMPAPER_A3, null, null));
            Assert.AreEqual(PaperSizeType.A5, PaperSizeClassifier.Classify(PaperSizeClassifier.DMPAPER_A5, null, null));
            Assert.AreEqual(PaperSizeType.Letter, PaperSizeClassifier.Classify(PaperSizeClassifier.DMPAPER_LETTER, null, null));
            Assert.AreEqual(PaperSizeType.Legal, PaperSizeClassifier.Classify(PaperSizeClassifier.DMPAPER_LEGAL, null, null));
            Assert.AreEqual(PaperSizeType.A4, PaperSizeClassifier.Classify(null, 2100, 2970));
            Assert.AreEqual(PaperSizeType.Custom, PaperSizeClassifier.Classify(null, 1000, 1500));
            Assert.AreEqual(PaperSizeType.Custom, PaperSizeClassifier.Classify(null, null, null));
        }

        [TestMethod]
        public void Counters_StrictlySeparateJobsCopiesRequestedPagesAndConfirmedPages()
        {
            var jobs = new[]
            {
                new PrintJobRecord { RequestedCopies = 3, PagesPerCopy = 4, RequestedPages = PrintCountersCalculator.CalculateRequestedPages(4, 3), ConfirmedPages = 12, Status = JobStatus.Completed },
                new PrintJobRecord { RequestedCopies = 2, PagesPerCopy = 5, RequestedPages = PrintCountersCalculator.CalculateRequestedPages(5, 2), ConfirmedPages = null, Status = JobStatus.Completed },
                new PrintJobRecord { RequestedCopies = 1, PagesPerCopy = 2, RequestedPages = PrintCountersCalculator.CalculateRequestedPages(2, 1), ConfirmedPages = 0, Status = JobStatus.Failed },
                new PrintJobRecord { RequestedCopies = 4, PagesPerCopy = null, RequestedPages = null, ConfirmedPages = null, Status = JobStatus.Cancelled }
            };

            var summary = PrintCountersCalculator.Summarize(jobs);
            Assert.AreEqual(4, summary.TotalJobs);
            Assert.AreEqual(10, summary.TotalRequestedCopies);
            Assert.AreEqual(24, summary.TotalRequestedPages);
            Assert.AreEqual(1, summary.UnknownRequestedPageJobs);
            Assert.AreEqual(12, summary.TotalConfirmedPages);
            Assert.AreEqual(2, summary.UnknownConfirmedPageJobs);
            Assert.AreEqual(2, summary.CompletedJobs);
            Assert.AreEqual(1, summary.FailedJobs);
            Assert.AreEqual(1, summary.CancelledJobs);
        }

        [TestMethod]
        public void DedupKey_MatchesSamePrinterJobIdAndLocalDay()
        {
            var ts1 = new DateTime(2026, 12, 27, 8, 0, 0, DateTimeKind.Utc);
            var ts2 = new DateTime(2026, 12, 27, 8, 5, 0, DateTimeKind.Utc);
            Assert.AreEqual(
                DeduplicationKeyBuilder.Build("HP LaserJet", 42, ts1),
                DeduplicationKeyBuilder.Build("  hp laserjet ", 42, ts2));
            Assert.AreNotEqual(
                DeduplicationKeyBuilder.Build("HP LaserJet", 42, ts1),
                DeduplicationKeyBuilder.Build("Canon 2425", 42, ts2));
        }

        [TestMethod]
        public void Duration_ReturnsNullWhenCompletionTimestampIsMissing()
        {
            var job = new PrintJobRecord
            {
                SubmittedAtUtc = new DateTime(2026, 12, 27, 10, 0, 0, DateTimeKind.Utc),
                CompletedAtUtc = null
            };
            Assert.IsNull(job.GetDurationSeconds());
        }

        [TestMethod]
        public void SqliteRepository_DeduplicatesAndEnforcesSevenDayRetention()
        {
            string tempDb = Path.Combine(Path.GetTempPath(), "viju_test_" + Guid.NewGuid().ToString("N") + ".db");
            try
            {
                var repo = new SqlitePrintRepository(tempDb);
                repo.InitializeAndRecover();
                Assert.IsTrue(repo.VerifyIntegrity());

                var now = new DateTime(2026, 12, 27, 12, 0, 0, DateTimeKind.Utc);
                repo.UpsertJob(new PrintJobRecord
                {
                    PrinterName = "HP M404dn",
                    JobId = 10,
                    DocumentName = "Recent.pdf",
                    PaperSize = PaperSizeType.A4,
                    RequestedCopies = 2,
                    PagesPerCopy = 3,
                    RequestedPages = 6,
                    ConfirmedPages = 6,
                    Status = JobStatus.Completed,
                    SubmittedAtUtc = now.AddDays(-2),
                    CaptureSource = "Spooler API"
                });
                // Duplicate simulated event for same printer/jobId/day
                repo.UpsertJob(new PrintJobRecord
                {
                    PrinterName = "HP M404dn",
                    JobId = 10,
                    DocumentName = "Recent.pdf",
                    PaperSize = PaperSizeType.A4,
                    RequestedCopies = 2,
                    PagesPerCopy = 3,
                    RequestedPages = 6,
                    ConfirmedPages = 6,
                    Status = JobStatus.Completed,
                    SubmittedAtUtc = now.AddDays(-2).AddSeconds(20),
                    CaptureSource = "Event Log 307"
                });
                repo.UpsertJob(new PrintJobRecord
                {
                    PrinterName = "Canon 2425",
                    JobId = 11,
                    DocumentName = "Expired.pdf",
                    PaperSize = PaperSizeType.A3,
                    RequestedCopies = 1,
                    PagesPerCopy = 4,
                    RequestedPages = 4,
                    ConfirmedPages = null,
                    Status = JobStatus.Completed,
                    SubmittedAtUtc = now.AddDays(-9),
                    CaptureSource = "Spooler API"
                });

                Assert.AreEqual(2, repo.GetAllJobs().Count);
                int deleted = repo.PurgeExpiredJobs(7, now);
                Assert.AreEqual(1, deleted);
                Assert.AreEqual(1, repo.GetAllJobs().Count);
                Assert.AreEqual("Recent.pdf", repo.GetAllJobs()[0].DocumentName);
            }
            finally
            {
                if (File.Exists(tempDb)) File.Delete(tempDb);
            }
        }
    }
}
