using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;
using VijuPrintTracker.Core;
using VijuPrintTracker.Infrastructure;

namespace VijuPrintTracker.App
{
    public sealed class MainForm : Form
    {
        private readonly SqlitePrintRepository _repository;
        private readonly AppSettings _settings;
        private readonly PrintMonitoringEngine _engine;
        private readonly TabControl _tabs;
        private readonly DataGridView _historyGrid;
        private readonly DataGridView _printersGrid;
        private readonly DataGridView _paperGrid;
        private readonly DataGridView _dailyGrid;
        private readonly Label _overviewStatsLabel;
        private readonly Label _statusLabel;
        private readonly Timer _refreshTimer;

        public MainForm(SqlitePrintRepository repository, AppSettings settings, PrintMonitoringEngine engine)
        {
            _repository = repository;
            _settings = settings;
            _engine = engine;

            Text = "VIJU PRINT TRACKER";
            Size = new Size(1040, 660);
            MinimumSize = new Size(820, 520);
            StartPosition = FormStartPosition.CenterScreen;
            Font = new Font("Segoe UI", 9F, FontStyle.Regular);

            _statusLabel = new Label
            {
                Dock = DockStyle.Bottom,
                Height = 26,
                Padding = new Padding(8, 5, 8, 4),
                BackColor = Color.FromArgb(241, 245, 249),
                Text = "Database: " + _settings.DatabasePath
            };

            _tabs = new TabControl { Dock = DockStyle.Fill };

            _overviewStatsLabel = new Label
            {
                Dock = DockStyle.Fill,
                Padding = new Padding(16),
                Font = new Font("Segoe UI", 10.5F, FontStyle.Regular)
            };
            var overviewTab = new TabPage("1. Overview");
            overviewTab.Controls.Add(_overviewStatsLabel);

            _printersGrid = CreateReadOnlyGrid();
            var printersTab = new TabPage("2. Printers");
            printersTab.Controls.Add(_printersGrid);

            _paperGrid = CreateReadOnlyGrid();
            var paperTab = new TabPage("3. Paper Size Statistics");
            paperTab.Controls.Add(_paperGrid);

            _historyGrid = CreateReadOnlyGrid();
            var historyTab = new TabPage("4. Detailed Print History");
            historyTab.Controls.Add(_historyGrid);

            _dailyGrid = CreateReadOnlyGrid();
            var dailyTab = new TabPage("5. Daily Reports");
            dailyTab.Controls.Add(_dailyGrid);

            var settingsTab = BuildSettingsTab();

            _tabs.TabPages.AddRange(new[] { overviewTab, printersTab, paperTab, historyTab, dailyTab, settingsTab });
            Controls.Add(_tabs);
            Controls.Add(_statusLabel);

            FormClosing += (s, e) =>
            {
                if (e.CloseReason == CloseReason.UserClosing)
                {
                    e.Cancel = true;
                    Hide();
                }
            };

            _refreshTimer = new Timer { Interval = 5000 };
            _refreshTimer.Tick += (s, e) => RefreshData();
            _refreshTimer.Start();

            RefreshData();
        }

        private TabPage BuildSettingsTab()
        {
            var tab = new TabPage("6. Settings");
            var panel = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, Padding = new Padding(16) };

            var startCheck = new CheckBox
            {
                Text = "Start VIJU PRINT TRACKER automatically with Windows (Tray mode, no admin required)",
                AutoSize = true,
                Checked = StartupManager.IsUserStartupEnabled()
            };
            startCheck.CheckedChanged += (s, e) =>
                StartupManager.SetUserStartup(startCheck.Checked, Application.ExecutablePath);

            var cleanupBtn = new Button { Text = "Run 7-Day Rolling Cleanup Now", AutoSize = true, Margin = new Padding(0, 12, 0, 6) };
            cleanupBtn.Click += (s, e) =>
            {
                int deleted = _repository.PurgeExpiredJobs(_settings.RetentionDays, DateTime.UtcNow);
                MessageBox.Show("Deleted " + deleted + " expired history records older than 7 days.", "Cleanup Complete");
                RefreshData();
            };

            var integrityBtn = new Button { Text = "Verify SQLite Database Integrity", AutoSize = true, Margin = new Padding(0, 6, 0, 6) };
            integrityBtn.Click += (s, e) =>
            {
                bool ok = _repository.VerifyIntegrity();
                MessageBox.Show(ok ? "SQLite integrity_check returned: OK" : "Integrity issue detected.", "Database Check");
            };

            panel.Controls.Add(startCheck);
            panel.Controls.Add(new Label { Text = "Database Location: " + _settings.DatabasePath, AutoSize = true, Margin = new Padding(0, 12, 0, 4) });
            panel.Controls.Add(new Label { Text = "Retention Policy: Keep latest 7 rolling days of print history.", AutoSize = true, Margin = new Padding(0, 4, 0, 4) });
            panel.Controls.Add(cleanupBtn);
            panel.Controls.Add(integrityBtn);
            tab.Controls.Add(panel);
            return tab;
        }

        private static DataGridView CreateReadOnlyGrid()
        {
            return new DataGridView
            {
                Dock = DockStyle.Fill,
                ReadOnly = true,
                AllowUserToAddRows = false,
                AllowUserToDeleteRows = false,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                RowHeadersVisible = false,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect,
                BackgroundColor = Color.White
            };
        }

        public void RefreshData()
        {
            var jobs = _repository.GetAllJobs();
            var c = PrintCountersCalculator.Summarize(jobs);

            _overviewStatsLabel.Text =
                "VIJU PRINT TRACKER — 7-Day Rolling Summary\r\n\r\n" +
                "Total Print Jobs: " + c.TotalJobs + "\r\n" +
                "Total Requested Copies: " + c.TotalRequestedCopies + "\r\n" +
                "Total Requested Pages: " + c.TotalRequestedPages + "  (Unknown on " + c.UnknownRequestedPageJobs + " jobs)\r\n" +
                "Confirmed Completed Pages: " + c.TotalConfirmedPages + "  (Unknown on " + c.UnknownConfirmedPageJobs + " jobs)\r\n\r\n" +
                "Completed Jobs: " + c.CompletedJobs + "\r\n" +
                "Failed Jobs: " + c.FailedJobs + "\r\n" +
                "Cancelled Jobs: " + c.CancelledJobs;

            _historyGrid.DataSource = jobs.Select(j => new
            {
                Date = j.SubmittedAtUtc.ToLocalTime().ToString("yyyy-MM-dd"),
                Time = j.SubmittedAtUtc.ToLocalTime().ToString("HH:mm:ss"),
                Printer = j.PrinterName,
                Document = j.DocumentName,
                PaperSize = j.PaperSize.ToString(),
                Copies = j.RequestedCopies,
                Pages = j.RequestedPages.HasValue ? j.RequestedPages.Value.ToString() : "Unknown",
                ConfirmedOutput = j.ConfirmedPages.HasValue ? j.ConfirmedPages.Value.ToString() : "Unknown",
                Status = j.Status.ToString(),
                Duration = j.GetDurationSeconds().HasValue ? j.GetDurationSeconds().Value + "s" : "Unknown"
            }).ToList();

            _printersGrid.DataSource = new PrinterDetector().DetectInstalledPrinters().Select(p => new
            {
                p.Name,
                p.PortName,
                p.DriverName,
                DefaultPaper = p.DefaultPaperSize.ToString(),
                Online = p.IsOnline ? "Online" : "Offline",
                Network = p.IsNetwork ? "Network" : "Local"
            }).ToList();

            _paperGrid.DataSource = jobs.GroupBy(j => j.PaperSize).Select(g => new
            {
                PaperSize = g.Key.ToString(),
                Jobs = g.Count(),
                RequestedCopies = g.Sum(x => x.RequestedCopies),
                RequestedPages = g.Sum(x => x.RequestedPages ?? 0),
                ConfirmedPages = g.Sum(x => x.ConfirmedPages ?? 0)
            }).ToList();

            _dailyGrid.DataSource = PrintCountersCalculator.BuildDailyReports(jobs).Select(r => new
            {
                r.DateKey,
                r.TotalJobs,
                r.RequestedCopies,
                r.RequestedPages,
                r.ConfirmedPages,
                r.CompletedJobs,
                r.FailedJobs,
                r.CancelledJobs,
                FirstPrint = r.FirstPrintAtUtc.HasValue ? r.FirstPrintAtUtc.Value.ToLocalTime().ToString("HH:mm:ss") : "Unknown",
                LastPrint = r.LastPrintAtUtc.HasValue ? r.LastPrintAtUtc.Value.ToLocalTime().ToString("HH:mm:ss") : "Unknown"
            }).ToList();

            _statusLabel.Text = "Monitoring: " + (_engine.IsRunning ? "Active" : "Stopped") +
                                "  |  Database: " + _settings.DatabasePath +
                                "  |  Jobs Stored (7d): " + jobs.Count;
        }
    }
}
