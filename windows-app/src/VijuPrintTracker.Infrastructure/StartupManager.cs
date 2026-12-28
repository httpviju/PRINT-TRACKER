using Microsoft.Win32;

namespace VijuPrintTracker.Infrastructure
{
    public static class StartupManager
    {
        private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string ValueName = "VijuPrintTrackerTray";

        public static bool IsUserStartupEnabled()
        {
            using (var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, false))
            {
                return key?.GetValue(ValueName) != null;
            }
        }

        public static void SetUserStartup(bool enabled, string exePath)
        {
            using (var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, true))
            {
                if (key == null) return;
                if (enabled)
                {
                    key.SetValue(ValueName, "\"" + exePath + "\" --tray");
                }
                else
                {
                    key.DeleteValue(ValueName, false);
                }
            }
        }
    }
}
