using System;

namespace VijuPrintTracker.Core
{
    public static class PaperSizeClassifier
    {
        // Win32 DMPAPER_* constants from wingdi.h (compatible with Windows 7 SP1+)
        public const short DMPAPER_LETTER = 1;
        public const short DMPAPER_LEGAL = 5;
        public const short DMPAPER_A3 = 8;
        public const short DMPAPER_A4 = 9;
        public const short DMPAPER_A5 = 11;
        public const short DMPAPER_A4_EXTRA = 70;

        public static PaperSizeType Classify(short? dmPaperSize, short? widthTenthsMm, short? lengthTenthsMm)
        {
            if (dmPaperSize.HasValue)
            {
                switch (dmPaperSize.Value)
                {
                    case DMPAPER_A4:
                    case DMPAPER_A4_EXTRA:
                        return PaperSizeType.A4;
                    case DMPAPER_A3:
                        return PaperSizeType.A3;
                    case DMPAPER_A5:
                        return PaperSizeType.A5;
                    case DMPAPER_LETTER:
                        return PaperSizeType.Letter;
                    case DMPAPER_LEGAL:
                        return PaperSizeType.Legal;
                }
            }

            if (widthTenthsMm.HasValue && lengthTenthsMm.HasValue &&
                widthTenthsMm.Value > 0 && lengthTenthsMm.Value > 0)
            {
                double wMm = widthTenthsMm.Value / 10.0;
                double lMm = lengthTenthsMm.Value / 10.0;
                double minSide = Math.Min(wMm, lMm);
                double maxSide = Math.Max(wMm, lMm);

                if (IsClose(minSide, 210.0) && IsClose(maxSide, 297.0)) return PaperSizeType.A4;
                if (IsClose(minSide, 297.0) && IsClose(maxSide, 420.0)) return PaperSizeType.A3;
                if (IsClose(minSide, 148.0) && IsClose(maxSide, 210.0)) return PaperSizeType.A5;
                if (IsClose(minSide, 215.9) && IsClose(maxSide, 279.4)) return PaperSizeType.Letter;
                if (IsClose(minSide, 215.9) && IsClose(maxSide, 355.6)) return PaperSizeType.Legal;
            }

            return PaperSizeType.Custom;
        }

        private static bool IsClose(double actual, double target, double toleranceMm = 3.0)
        {
            return Math.Abs(actual - target) <= toleranceMm;
        }
    }
}
