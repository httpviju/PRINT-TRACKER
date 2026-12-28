using System;
using System.Collections.Generic;
using System.Data.SQLite;
using System.IO;
using VijuPrintTracker.Core;

namespace VijuPrintTracker.Infrastructure
{
    public sealed class SqlitePrintRepository
    {
        private readonly string _dbPath;
        private readonly string _connectionString;

        public SqlitePrintRepository(string dbPath = @"C:\ProgramData\VIJU Print Tracker\print_tracker.db")
        {
            _dbPath = dbPath;
            _connectionString = string.Format("Data Source={0};Version=3;Busy Timeout=5000;Foreign Keys=True;", _dbPath);
        }

        public string DatabasePath => _dbPath;

        public void InitializeAndRecover()
        {
            string dir = Path.GetDirectoryName(_dbPath);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
            {
                Directory.CreateDirectory(dir);
            }

            if (File.Exists(_dbPath) && !VerifyIntegrity())
            {
                string backup = _dbPath + ".corrupt." + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + ".bak";
                File.Move(_dbPath, backup);
            }

            using (var conn = OpenConnection())
            {
                using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = @"
                        PRAGMA journal_mode = WAL;
                        PRAGMA synchronous = NORMAL;

                        CREATE TABLE IF NOT EXISTS printers (
                            name TEXT PRIMARY KEY,
                            port_name TEXT NOT NULL,
                            driver_name TEXT NOT NULL,
                            is_default INTEGER NOT NULL DEFAULT 0,
                            is_network INTEGER NOT NULL DEFAULT 0,
                            monitoring_enabled INTEGER NOT NULL DEFAULT 1,
                            default_paper_size TEXT NOT NULL DEFAULT 'A4',
                            updated_at_utc TEXT NOT NULL
                        );

                        CREATE TABLE IF NOT EXISTS print_jobs (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            dedup_key TEXT NOT NULL UNIQUE,
                            printer_name TEXT NOT NULL,
                            job_id INTEGER NOT NULL,
                            document_name TEXT NOT NULL,
                            paper_size TEXT NOT NULL,
                            paper_width_mm REAL NULL,
                            paper_length_mm REAL NULL,
                            requested_copies INTEGER NOT NULL,
                            pages_per_copy INTEGER NULL,
                            requested_pages INTEGER NULL,
                            confirmed_pages INTEGER NULL,
                            status TEXT NOT NULL,
                            submitted_at_utc TEXT NOT NULL,
                            started_at_utc TEXT NULL,
                            completed_at_utc TEXT NULL,
                            capture_source TEXT NOT NULL
                        );

                        CREATE INDEX IF NOT EXISTS idx_jobs_submitted ON print_jobs(submitted_at_utc DESC);
                        CREATE INDEX IF NOT EXISTS idx_jobs_printer ON print_jobs(printer_name);

                        CREATE TABLE IF NOT EXISTS app_settings (
                            key TEXT PRIMARY KEY,
                            value TEXT NOT NULL
                        );";
                    cmd.ExecuteNonQuery();
                }
            }
        }

        public bool VerifyIntegrity()
        {
            try
            {
                using (var conn = OpenConnection())
                using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = "PRAGMA integrity_check;";
                    var result = Convert.ToString(cmd.ExecuteScalar());
                    return string.Equals(result, "ok", StringComparison.OrdinalIgnoreCase);
                }
            }
            catch
            {
                return false;
            }
        }

        public void UpsertJob(PrintJobRecord job)
        {
            if (string.IsNullOrEmpty(job.DedupKey))
            {
                job.DedupKey = DeduplicationKeyBuilder.Build(job.PrinterName, job.JobId, job.SubmittedAtUtc);
            }

            using (var conn = OpenConnection())
            using (var tx = conn.BeginTransaction())
            using (var cmd = conn.CreateCommand())
            {
                cmd.Transaction = tx;
                cmd.CommandText = @"
                    INSERT INTO print_jobs (
                        dedup_key, printer_name, job_id, document_name, paper_size,
                        paper_width_mm, paper_length_mm, requested_copies, pages_per_copy,
                        requested_pages, confirmed_pages, status, submitted_at_utc,
                        started_at_utc, completed_at_utc, capture_source
                    ) VALUES (
                        @dedup_key, @printer_name, @job_id, @document_name, @paper_size,
                        @paper_width_mm, @paper_length_mm, @requested_copies, @pages_per_copy,
                        @requested_pages, @confirmed_pages, @status, @submitted_at_utc,
                        @started_at_utc, @completed_at_utc, @capture_source
                    )
                    ON CONFLICT(dedup_key) DO UPDATE SET
                        document_name = CASE WHEN excluded.document_name != '' THEN excluded.document_name ELSE print_jobs.document_name END,
                        paper_size = CASE WHEN excluded.paper_size != 'Custom' THEN excluded.paper_size ELSE print_jobs.paper_size END,
                        requested_copies = MAX(print_jobs.requested_copies, excluded.requested_copies),
                        pages_per_copy = COALESCE(excluded.pages_per_copy, print_jobs.pages_per_copy),
                        requested_pages = COALESCE(excluded.requested_pages, print_jobs.requested_pages),
                        confirmed_pages = COALESCE(excluded.confirmed_pages, print_jobs.confirmed_pages),
                        status = excluded.status,
                        started_at_utc = COALESCE(print_jobs.started_at_utc, excluded.started_at_utc),
                        completed_at_utc = COALESCE(excluded.completed_at_utc, print_jobs.completed_at_utc),
                        capture_source = CASE
                            WHEN print_jobs.capture_source != excluded.capture_source THEN 'Spooler + Event Log'
                            ELSE print_jobs.capture_source
                        END;";

                cmd.Parameters.AddWithValue("@dedup_key", job.DedupKey);
                cmd.Parameters.AddWithValue("@printer_name", job.PrinterName ?? "Unknown");
                cmd.Parameters.AddWithValue("@job_id", job.JobId);
                cmd.Parameters.AddWithValue("@document_name", job.DocumentName ?? "Untitled Document");
                cmd.Parameters.AddWithValue("@paper_size", job.PaperSize.ToString());
                cmd.Parameters.AddWithValue("@paper_width_mm", (object)job.PaperWidthMm ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@paper_length_mm", (object)job.PaperLengthMm ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@requested_copies", Math.Max(1, job.RequestedCopies));
                cmd.Parameters.AddWithValue("@pages_per_copy", (object)job.PagesPerCopy ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@requested_pages", (object)job.RequestedPages ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@confirmed_pages", (object)job.ConfirmedPages ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@status", job.Status.ToString());
                cmd.Parameters.AddWithValue("@submitted_at_utc", job.SubmittedAtUtc.ToUniversalTime().ToString("o"));
                cmd.Parameters.AddWithValue("@started_at_utc", job.StartedAtUtc.HasValue ? (object)job.StartedAtUtc.Value.ToUniversalTime().ToString("o") : DBNull.Value);
                cmd.Parameters.AddWithValue("@completed_at_utc", job.CompletedAtUtc.HasValue ? (object)job.CompletedAtUtc.Value.ToUniversalTime().ToString("o") : DBNull.Value);
                cmd.Parameters.AddWithValue("@capture_source", job.CaptureSource ?? "Spooler API");

                cmd.ExecuteNonQuery();
                tx.Commit();
            }
        }

        public void UpsertPrinter(PrinterInfo printer)
        {
            using (var conn = OpenConnection())
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = @"
                    INSERT INTO printers (name, port_name, driver_name, is_default, is_network, monitoring_enabled, default_paper_size, updated_at_utc)
                    VALUES (@name, @port, @driver, @is_default, @is_network, @enabled, @paper, @updated)
                    ON CONFLICT(name) DO UPDATE SET
                        port_name = excluded.port_name,
                        driver_name = excluded.driver_name,
                        is_default = excluded.is_default,
                        is_network = excluded.is_network,
                        default_paper_size = excluded.default_paper_size,
                        updated_at_utc = excluded.updated_at_utc;";

                cmd.Parameters.AddWithValue("@name", printer.Name);
                cmd.Parameters.AddWithValue("@port", printer.PortName ?? "Unknown");
                cmd.Parameters.AddWithValue("@driver", printer.DriverName ?? "Unknown");
                cmd.Parameters.AddWithValue("@is_default", printer.IsDefault ? 1 : 0);
                cmd.Parameters.AddWithValue("@is_network", printer.IsNetwork ? 1 : 0);
                cmd.Parameters.AddWithValue("@enabled", printer.MonitoringEnabled ? 1 : 0);
                cmd.Parameters.AddWithValue("@paper", printer.DefaultPaperSize.ToString());
                cmd.Parameters.AddWithValue("@updated", DateTime.UtcNow.ToString("o"));
                cmd.ExecuteNonQuery();
            }
        }

        public List<PrintJobRecord> GetAllJobs()
        {
            var list = new List<PrintJobRecord>();
            using (var conn = OpenConnection())
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "SELECT * FROM print_jobs ORDER BY submitted_at_utc DESC;";
                using (var reader = cmd.ExecuteReader())
                {
                    while (reader.Read())
                    {
                        PaperSizeType paper;
                        Enum.TryParse(Convert.ToString(reader["paper_size"]), out paper);
                        JobStatus status;
                        Enum.TryParse(Convert.ToString(reader["status"]), out status);

                        list.Add(new PrintJobRecord
                        {
                            Id = Convert.ToInt64(reader["id"]),
                            DedupKey = Convert.ToString(reader["dedup_key"]),
                            PrinterName = Convert.ToString(reader["printer_name"]),
                            JobId = Convert.ToInt32(reader["job_id"]),
                            DocumentName = Convert.ToString(reader["document_name"]),
                            PaperSize = paper,
                            PaperWidthMm = reader["paper_width_mm"] == DBNull.Value ? (double?)null : Convert.ToDouble(reader["paper_width_mm"]),
                            PaperLengthMm = reader["paper_length_mm"] == DBNull.Value ? (double?)null : Convert.ToDouble(reader["paper_length_mm"]),
                            RequestedCopies = Convert.ToInt32(reader["requested_copies"]),
                            PagesPerCopy = reader["pages_per_copy"] == DBNull.Value ? (int?)null : Convert.ToInt32(reader["pages_per_copy"]),
                            RequestedPages = reader["requested_pages"] == DBNull.Value ? (int?)null : Convert.ToInt32(reader["requested_pages"]),
                            ConfirmedPages = reader["confirmed_pages"] == DBNull.Value ? (int?)null : Convert.ToInt32(reader["confirmed_pages"]),
                            Status = status,
                            SubmittedAtUtc = DateTime.Parse(Convert.ToString(reader["submitted_at_utc"])).ToUniversalTime(),
                            StartedAtUtc = reader["started_at_utc"] == DBNull.Value ? (DateTime?)null : DateTime.Parse(Convert.ToString(reader["started_at_utc"])).ToUniversalTime(),
                            CompletedAtUtc = reader["completed_at_utc"] == DBNull.Value ? (DateTime?)null : DateTime.Parse(Convert.ToString(reader["completed_at_utc"])).ToUniversalTime(),
                            CaptureSource = Convert.ToString(reader["capture_source"])
                        });
                    }
                }
            }
            return list;
        }

        public int PurgeExpiredJobs(int retentionDays, DateTime nowUtc)
        {
            var policy = new RetentionPolicy(retentionDays);
            string cutoffIso = policy.GetCutoffUtc(nowUtc).ToString("o");

            using (var conn = OpenConnection())
            using (var tx = conn.BeginTransaction())
            using (var cmd = conn.CreateCommand())
            {
                cmd.Transaction = tx;
                cmd.CommandText = "DELETE FROM print_jobs WHERE submitted_at_utc < @cutoff;";
                cmd.Parameters.AddWithValue("@cutoff", cutoffIso);
                int deleted = cmd.ExecuteNonQuery();
                tx.Commit();
                return deleted;
            }
        }

        public void SaveSetting(string key, string value)
        {
            using (var conn = OpenConnection())
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = @"
                    INSERT INTO app_settings (key, value) VALUES (@k, @v)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value;";
                cmd.Parameters.AddWithValue("@k", key);
                cmd.Parameters.AddWithValue("@v", value ?? string.Empty);
                cmd.ExecuteNonQuery();
            }
        }

        public string GetSetting(string key, string fallback = null)
        {
            using (var conn = OpenConnection())
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = "SELECT value FROM app_settings WHERE key = @k;";
                cmd.Parameters.AddWithValue("@k", key);
                var obj = cmd.ExecuteScalar();
                return obj == null || obj == DBNull.Value ? fallback : Convert.ToString(obj);
            }
        }

        private SQLiteConnection OpenConnection()
        {
            var conn = new SQLiteConnection(_connectionString);
            conn.Open();
            return conn;
        }
    }
}
