using System;
using System.Runtime.InteropServices;

namespace VijuPrintTracker.Infrastructure
{
    /// <summary>
    /// Windows 7 SP1+ compatible P/Invoke wrappers for winspool.drv.
    /// Does not depend on UWP WinRT or modern Windows 10/11-only print APIs.
    /// </summary>
    public static class Win32SpoolerNative
    {
        public const uint PRINTER_ENUM_LOCAL = 0x00000002;
        public const uint PRINTER_ENUM_CONNECTIONS = 0x00000004;
        public const uint PRINTER_ATTRIBUTE_NETWORK = 0x00000010;
        public const uint PRINTER_ATTRIBUTE_WORK_OFFLINE = 0x00000400;

        public const uint JOB_STATUS_PAUSED = 0x00000001;
        public const uint JOB_STATUS_ERROR = 0x00000002;
        public const uint JOB_STATUS_DELETING = 0x00000004;
        public const uint JOB_STATUS_SPOOLING = 0x00000008;
        public const uint JOB_STATUS_PRINTING = 0x00000010;
        public const uint JOB_STATUS_OFFLINE = 0x00000020;
        public const uint JOB_STATUS_PAPEROUT = 0x00000040;
        public const uint JOB_STATUS_PRINTED = 0x00000080;
        public const uint JOB_STATUS_DELETED = 0x00000100;
        public const uint JOB_STATUS_BLOCKED_DEVQ = 0x00000200;
        public const uint JOB_STATUS_COMPLETE = 0x00001000;

        public const uint PRINTER_CHANGE_JOB = 0x0000FF00;
        public const uint PRINTER_CHANGE_ADD_JOB = 0x00000100;
        public const uint PRINTER_CHANGE_SET_JOB = 0x00000200;
        public const uint PRINTER_CHANGE_DELETE_JOB = 0x00000400;
        public const uint PRINTER_CHANGE_WRITE_JOB = 0x00000800;

        [StructLayout(LayoutKind.Sequential)]
        public struct SYSTEMTIME
        {
            public ushort wYear;
            public ushort wMonth;
            public ushort wDayOfWeek;
            public ushort wDay;
            public ushort wHour;
            public ushort wMinute;
            public ushort wSecond;
            public ushort wMilliseconds;

            public DateTime? ToUtcDateTime()
            {
                if (wYear < 1980 || wMonth < 1 || wMonth > 12 || wDay < 1 || wDay > 31)
                {
                    return null;
                }
                try
                {
                    return new DateTime(wYear, wMonth, wDay, wHour, wMinute, wSecond, wMilliseconds, DateTimeKind.Utc);
                }
                catch
                {
                    return null;
                }
            }
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct PRINTER_INFO_2
        {
            public string pServerName;
            public string pPrinterName;
            public string pShareName;
            public string pPortName;
            public string pDriverName;
            public string pComment;
            public string pLocation;
            public IntPtr pDevMode;
            public string pSepFile;
            public string pPrintProcessor;
            public string pDatatype;
            public string pParameters;
            public IntPtr pSecurityDescriptor;
            public uint Attributes;
            public uint Priority;
            public uint DefaultPriority;
            public uint StartTime;
            public uint UntilTime;
            public uint Status;
            public uint cJobs;
            public uint AveragePPM;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct JOB_INFO_2
        {
            public uint JobId;
            public string pPrinterName;
            public string pMachineName;
            public string pUserName;
            public string pDocument;
            public string pNotifyName;
            public string pDatatype;
            public string pPrintProcessor;
            public string pParameters;
            public string pDriverName;
            public IntPtr pDevMode;
            public string pStatus;
            public IntPtr pSecurityDescriptor;
            public uint Status;
            public uint Priority;
            public uint Position;
            public uint StartTime;
            public uint UntilTime;
            public uint TotalPages;
            public uint Size;
            public SYSTEMTIME Submitted;
            public uint Time;
            public uint PagesPrinted;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct DEVMODEW
        {
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
            public string dmDeviceName;
            public ushort dmSpecVersion;
            public ushort dmDriverVersion;
            public ushort dmSize;
            public ushort dmDriverExtra;
            public uint dmFields;
            public short dmOrientation;
            public short dmPaperSize;
            public short dmPaperLength;
            public short dmPaperWidth;
            public short dmScale;
            public short dmCopies;
            public short dmDefaultSource;
            public short dmPrintQuality;
        }

        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern bool EnumPrintersW(
            uint flags,
            string name,
            uint level,
            IntPtr pPrinterEnum,
            uint cbBuf,
            out uint pcbNeeded,
            out uint pcReturned);

        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern bool OpenPrinterW(string pPrinterName, out IntPtr phPrinter, IntPtr pDefault);

        [DllImport("winspool.drv", SetLastError = true)]
        public static extern bool ClosePrinter(IntPtr hPrinter);

        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern bool EnumJobsW(
            IntPtr hPrinter,
            uint firstJob,
            uint noJobs,
            uint level,
            IntPtr pJob,
            uint cbBuf,
            out uint pcbNeeded,
            out uint pcReturned);

        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern bool GetDefaultPrinterW(System.Text.StringBuilder pszBuffer, ref int pcchBuffer);

        [DllImport("winspool.drv", SetLastError = true)]
        public static extern IntPtr FindFirstPrinterChangeNotification(
            IntPtr hPrinter,
            uint fdwFlags,
            uint fdwOptions,
            IntPtr pPrinterNotifyOptions);

        [DllImport("winspool.drv", SetLastError = true)]
        public static extern bool FindNextPrinterChangeNotification(
            IntPtr hChange,
            out uint pdwChange,
            IntPtr pPrinterNotifyOptions,
            out IntPtr ppPrinterNotifyInfo);

        [DllImport("winspool.drv", SetLastError = true)]
        public static extern bool FindClosePrinterChangeNotification(IntPtr hChange);
    }
}
