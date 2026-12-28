using System;
using System.ServiceProcess;
using VijuPrintTracker.Core;
using VijuPrintTracker.Infrastructure;

namespace VijuPrintTracker.Service
{
    public sealed class VijuPrintTrackerService : ServiceBase
    {
        private PrintMonitoringEngine _engine;

        public VijuPrintTrackerService()
        {
            ServiceName = "VijuPrintTracker";
            CanStop = true;
            CanShutdown = true;
            AutoLog = true;
        }

        protected override void OnStart(string[] args)
        {
            var settings = new AppSettings();
            var repo = new SqlitePrintRepository(settings.DatabasePath);
            _engine = new PrintMonitoringEngine(
                new PrinterDetector(),
                repo,
                new PrintServiceEventLogMonitor(),
                settings);
            _engine.Start();
        }

        protected override void OnStop()
        {
            _engine?.Dispose();
            _engine = null;
        }

        protected override void OnShutdown()
        {
            OnStop();
        }

        public static void Main(string[] args)
        {
            if (Environment.UserInteractive)
            {
                var svc = new VijuPrintTrackerService();
                svc.OnStart(args);
                Console.WriteLine("VIJU PRINT TRACKER Service running interactively. Press Enter to stop.");
                Console.ReadLine();
                svc.OnStop();
                return;
            }

            Run(new VijuPrintTrackerService());
        }
    }
}
