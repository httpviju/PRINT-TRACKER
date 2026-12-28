import React, { useState } from 'react';
import { formatDateTimeOrUnknown } from '../lib/printEngine';
import type { AppSettings, StartupMode } from '../lib/types';

interface SettingsViewProps {
  settings: AppSettings;
  jobCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRunCleanup: () => number;
  onSeedExpiredRecord: () => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  settings,
  jobCount,
  onUpdateSettings,
  onRunCleanup,
  onSeedExpiredRecord,
  onResetDemoData,
}: SettingsViewProps) {
  const [message, setMessage] = useState<string | null>(null);

  const handleCleanup = () => {
    const deleted = onRunCleanup();
    setMessage(
      deleted > 0
        ? `Cleanup complete: deleted ${deleted} record(s) older than ${settings.retentionDays} days. Printer configs and settings preserved.`
        : `Cleanup complete: 0 expired records found older than ${settings.retentionDays} days.`
    );
  };

  const handleIntegrity = () => {
    onUpdateSettings({
      lastIntegrityCheckAt: new Date().toISOString(),
      lastIntegrityStatus: 'OK',
    });
    setMessage('Database check passed: PRAGMA integrity_check returned OK (simulated in browser preview).');
  };

  const handleSeedExpired = () => {
    onSeedExpiredRecord();
    setMessage('Added a simulated 9-day-old print record. Click "Run 7-Day Cleanup Now" to verify automatic deletion.');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFE8] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Configure local SQLite retention, background startup behavior, and monitoring sources.
        </p>
      </div>

      {message && (
        <div
          className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A]"
          role="status"
        >
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded border border-[#D8DFE8] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">Database &amp; 7-Day Retention</h2>
          <div className="space-y-1 text-xs">
            <p className="font-medium text-[#334155]">SQLite Database Path</p>
            <p className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A] break-all">
              {settings.databasePath}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="retention-days" className="mb-1 block font-medium text-[#334155]">
                Rolling Retention (Days)
              </label>
              <input
                id="retention-days"
                type="number"
                min={1}
                max={30}
                value={settings.retentionDays}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(30, Number(e.target.value) || 7));
                  onUpdateSettings({ retentionDays: val });
                }}
                className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 font-mono tabular-nums text-[#0F172A]"
              />
            </div>
            <div>
              <p className="mb-1 font-medium text-[#334155]">Stored Records</p>
              <p className="py-1.5 font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                {jobCount} jobs
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <input
              type="checkbox"
              checked={settings.autoCleanupDaily}
              onChange={(e) => onUpdateSettings({ autoCleanupDaily: e.target.checked })}
            />
            Run automatic cleanup once daily (preserves printers and settings)
          </label>

          <p className="text-xs text-[#64748B]">
            Last cleanup: {formatDateTimeOrUnknown(settings.lastCleanupAt)} · Deleted {settings.lastCleanupDeletedCount} record(s)
            <br />
            Last integrity check: {formatDateTimeOrUnknown(settings.lastIntegrityCheckAt)} · {settings.lastIntegrityStatus}
          </p>

          <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3">
            <button
              type="button"
              onClick={handleCleanup}
              className="rounded bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF]"
            >
              Run 7-Day Cleanup Now
            </button>
            <button
              type="button"
              onClick={handleSeedExpired}
              className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              Seed 9-Day-Old Test Record
            </button>
            <button
              type="button"
              onClick={handleIntegrity}
              className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              Verify Integrity
            </button>
          </div>
        </section>

        <section className="space-y-4 rounded border border-[#D8DFE8] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">Background Startup &amp; Monitoring</h2>

          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <input
              type="checkbox"
              checked={settings.startWithWindows}
              onChange={(e) => onUpdateSettings({ startWithWindows: e.target.checked })}
            />
            Start automatically when Windows starts
          </label>

          <div className="space-y-1 text-xs">
            <label htmlFor="startup-mode" className="block font-medium text-[#334155]">
              Background Architecture
            </label>
            <select
              id="startup-mode"
              value={settings.startupMode}
              onChange={(e) => onUpdateSettings({ startupMode: e.target.value as StartupMode })}
              className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[#0F172A]"
            >
              <option value="WindowsService">Windows Service + System Tray (recommended, auto-restarts on crash)</option>
              <option value="UserTrayOnly">User Tray Only (HKCU Run key, no admin permission required)</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <input
              type="checkbox"
              checked={settings.enableEventLogCorrelation}
              onChange={(e) => onUpdateSettings({ enableEventLogCorrelation: e.target.checked })}
            />
            Correlate PrintService Event Log ID 307 (requires enabling Operational log on Win7)
          </label>

          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <input
              type="checkbox"
              checked={settings.captureDocumentNames}
              onChange={(e) => onUpdateSettings({ captureDocumentNames: e.target.checked })}
            />
            Store document titles (document contents are never captured)
          </label>

          <div>
            <label htmlFor="poll-interval" className="mb-1 block text-xs font-medium text-[#334155]">
              Spooler Polling Interval (ms)
            </label>
            <input
              id="poll-interval"
              type="number"
              min={500}
              max={10000}
              step={250}
              value={settings.spoolerPollIntervalMs}
              onChange={(e) =>
                onUpdateSettings({
                  spoolerPollIntervalMs: Math.max(500, Math.min(10000, Number(e.target.value) || 1500)),
                })
              }
              className="w-36 rounded border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A]"
            />
          </div>

          <div className="border-t border-[#E2E8F0] pt-3">
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setMessage('Demo print records restored to initial 7-day seed state.');
              }}
              className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              Reset Simulated Demo Data
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
