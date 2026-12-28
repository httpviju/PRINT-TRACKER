using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;
using VijuPrintTracker.Core;
using VijuPrintTracker.Infrastructure;

namespace VijuPrintTracker.App
{
    public sealed class TrayApplicationContext : ApplicationContext
    {
        private readonly NotifyIcon _trayIcon;
        private readonly SqlitePrintRepository _repository;
        private readonly PrintMonitoringEngine _localEngine;
        private readonly AppSettings _settings;
        private MainForm _dashboardForm;

        public TrayApplicationContext(bool startMinimized)
        {
            _settings = new AppSettings();
            _repository = new SqlitePrintRepository(_settings.DatabasePath);
            _repository.InitializeAndRecover();

            // Run lightweight local monitoring loop when the Windows Service is not installed
            _localEngine = new PrintMonitoringEngine(
                new PrinterDetector(),
                _repository,
                new PrintServiceEventLogMonitor(),
                _settings);
            _localEngine.Start();

            var menu = new ContextMenuStrip();
            menu.Items.Add("Open Dashboard", null, (s, e) => ShowDashboard());
            menu.Items.Add("Run 7-Day Cleanup", null, (s, e) =>
            {
                int deleted = _repository.PurgeExpiredJobs(_settings.RetentionDays, DateTime.UtcNow);
                MessageBox.Show("Removed " + deleted + " records older than 7 days.", "VIJU PRINT TRACKER");
            });
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Exit", null, (s, e) => ExitApplication());

            _trayIcon = new NotifyIcon
            {
                Icon = SystemIcons.Application,
                Text = "VIJU PRINT TRACKER - Monitoring Active",
                ContextMenuStrip = menu,
                Visible = true
            };
            _trayIcon.DoubleClick += (s, e) => ShowDashboard();

            if (!startMinimized)
            {
                ShowDashboard();
            }
        }

        private void ShowDashboard()
        {
            if (_dashboardForm == null || _dashboardForm.IsDisposed)
            {
                _dashboardForm = new MainForm(_repository, _settings, _localEngine);
            }
            _dashboardForm.Show();
            _dashboardForm.WindowState = FormWindowState.Normal;
            _dashboardForm.BringToFront();
        }

        private void ExitApplication()
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
            _localEngine.Dispose();
            Application.Exit();
        }

        [STAThread]
        public static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            bool startMinimized = args != null && args.Any(a => a.Equals("--tray", StringComparison.OrdinalIgnoreCase));
            Application.Run(new TrayApplicationContext(startMinimized));
        }
    }
}
