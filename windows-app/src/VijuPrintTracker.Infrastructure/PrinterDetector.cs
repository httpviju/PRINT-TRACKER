using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using VijuPrintTracker.Core;

namespace VijuPrintTracker.Infrastructure
{
    public interface IPrinterDetector
    {
        List<PrinterInfo> DetectInstalledPrinters();
    }

    public sealed class PrinterDetector : IPrinterDetector
    {
        public List<PrinterInfo> DetectInstalledPrinters()
        {
            var result = new List<PrinterInfo>();
            string defaultPrinterName = TryGetDefaultPrinterName();

            uint flags = Win32SpoolerNative.PRINTER_ENUM_LOCAL | Win32SpoolerNative.PRINTER_ENUM_CONNECTIONS;
            uint cbNeeded = 0;
            uint cReturned = 0;

            Win32SpoolerNative.EnumPrintersW(flags, null, 2, IntPtr.Zero, 0, out cbNeeded, out cReturned);
            if (cbNeeded == 0)
            {
                return result;
            }

            IntPtr buffer = Marshal.AllocHGlobal((int)cbNeeded);
            try
            {
                if (!Win32SpoolerNative.EnumPrintersW(flags, null, 2, buffer, cbNeeded, out cbNeeded, out cReturned))
                {
                    return result;
                }

                int structSize = Marshal.SizeOf(typeof(Win32SpoolerNative.PRINTER_INFO_2));
                for (int i = 0; i < cReturned; i++)
                {
                    IntPtr ptr = IntPtr.Add(buffer, i * structSize);
                    var info = (Win32SpoolerNative.PRINTER_INFO_2)Marshal.PtrToStructure(
                        ptr, typeof(Win32SpoolerNative.PRINTER_INFO_2));

                    if (string.IsNullOrWhiteSpace(info.pPrinterName))
                    {
                        continue;
                    }

                    PaperSizeType defaultPaper = PaperSizeType.A4;
                    if (info.pDevMode != IntPtr.Zero)
                    {
                        try
                        {
                            var dm = (Win32SpoolerNative.DEVMODEW)Marshal.PtrToStructure(
                                info.pDevMode, typeof(Win32SpoolerNative.DEVMODEW));
                            defaultPaper = PaperSizeClassifier.Classify(dm.dmPaperSize, dm.dmPaperWidth, dm.dmPaperLength);
                        }
                        catch
                        {
                            defaultPaper = PaperSizeType.Custom;
                        }
                    }

                    bool isNetwork = (info.Attributes & Win32SpoolerNative.PRINTER_ATTRIBUTE_NETWORK) != 0;
                    bool isOffline = (info.Attributes & Win32SpoolerNative.PRINTER_ATTRIBUTE_WORK_OFFLINE) != 0 ||
                                     info.Status != 0;

                    result.Add(new PrinterInfo
                    {
                        Name = info.pPrinterName,
                        PortName = info.pPortName ?? "Unknown",
                        DriverName = info.pDriverName ?? "Unknown",
                        IsDefault = string.Equals(info.pPrinterName, defaultPrinterName, StringComparison.OrdinalIgnoreCase),
                        IsNetwork = isNetwork,
                        IsOnline = !isOffline,
                        MonitoringEnabled = true,
                        DefaultPaperSize = defaultPaper
                    });
                }
            }
            finally
            {
                Marshal.FreeHGlobal(buffer);
            }

            return result;
        }

        private static string TryGetDefaultPrinterName()
        {
            int size = 0;
            Win32SpoolerNative.GetDefaultPrinterW(null, ref size);
            if (size <= 0)
            {
                return null;
            }
            var sb = new StringBuilder(size);
            return Win32SpoolerNative.GetDefaultPrinterW(sb, ref size) ? sb.ToString() : null;
        }
    }
}
