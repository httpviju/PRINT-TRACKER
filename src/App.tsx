import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Code2,
  History,
  LayoutDashboard,
  Menu,
  Package,
  Printer,
  Settings,
  X,
} from 'lucide-react';
import {
  applyRetentionCleanup,
  buildDedupKey,
  calculatePrinterStats,
  ingestPrintJob,
} from './lib/printEngine';
import { createSeedState } from './lib/seedData';
import type { AppSettings, PrintJobRecord, TrackerState } from './lib/types';
import { DailyReportsView } from './components/DailyReportsView';
import { HistoryView } from './components/HistoryView';
import { OverviewView } from './components/OverviewView';
import { PackagingView } from './components/PackagingView';
import { PaperStatsView } from './components/PaperStatsView';
import { PrintersView } from './components/PrintersView';
import { SettingsView } from './components/SettingsView';
import { SimulateJobModal } from './components/SimulateJobModal';
import { SourceRepoView } from './components/SourceRepoView';

type NavSection =
  | 'overview'
  | 'printers'
  | 'paper-stats'
  | 'history'
  | 'daily-reports'
  | 'settings'
  | 'source-repo'
  | 'packaging';

const STORAGE_KEY = 'viju_print_tracker_state_v1';

function loadInitialState(): TrackerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TrackerState;
      if (parsed && Array.isArray(parsed.printers) && Array.isArray(parsed.jobs) && parsed.settings) {
        return parsed;
      }
    }
  } catch {
    // Fall back to deterministic seed state when storage is unavailable or invalid.
  }
  return createSeedState();
}

const DASHBOARD_NAV: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'printers', label: 'Printers', icon: Printer },
  { id: 'paper-stats', label: 'Paper Size Stats', icon: BarChart3 },
  { id: 'history', label: 'Print History', icon: History },
  { id: 'daily-reports', label: 'Daily Reports', icon: CalendarDays },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const REPO_NAV: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'source-repo', label: 'Source Repository', icon: Code2 },
  { id: 'packaging', label: 'Packaging & Releases', icon: Package },
];

export default function App() {
  const [state, setState] = useState<TrackerState>(() => loadInitialState());
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [simulateOpen, setSimulateOpen] = useState(false);
  const [historyPrinterFilter, setHistoryPrinterFilter] = useState('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in constrained browsers.
    }
  }, [state]);

  const printerStats = useMemo(
    () => calculatePrinterStats(state.printers, state.jobs),
    [state.printers, state.jobs]
  );

  const nextJobId = useMemo(() => {
    const maxId = state.jobs.reduce((acc, j) => Math.max(acc, j.jobId), 420);
    return maxId + 1;
  }, [state.jobs]);

  const handleIngestJob = (incoming: PrintJobRecord): { duplicate: boolean } => {
    const res = ingestPrintJob(state.jobs, incoming);
    if (res.duplicate) {
      return { duplicate: true };
    }
    setState((prev) => {
      const next = ingestPrintJob(prev.jobs, incoming);
      return next.duplicate ? prev : { ...prev, jobs: next.jobs };
    });
    setNotice(`Recorded ${incoming.documentName} on ${incoming.printerName} (#${incoming.jobId}).`);
    setTimeout(() => setNotice(null), 4000);
    return { duplicate: false };
  };

  const handleToggleMonitoring = (printerId: string) => {
    setState((prev) => ({
      ...prev,
      printers: prev.printers.map((p) =>
        p.id === printerId ? { ...p, monitoringEnabled: !p.monitoringEnabled } : p
      ),
    }));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleRunCleanup = (): number => {
    const now = new Date();
    const res = applyRetentionCleanup(state.jobs, state.settings.retentionDays, now);
    setState((prev) => {
      const next = applyRetentionCleanup(prev.jobs, prev.settings.retentionDays, now);
      return {
        ...prev,
        jobs: next.retained,
        settings: {
          ...prev.settings,
          lastCleanupAt: now.toISOString(),
          lastCleanupDeletedCount: next.deletedCount,
        },
      };
    });
    return res.deletedCount;
  };

  const handleSeedExpiredRecord = () => {
    const nineDaysAgo = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString();
    const printer = state.printers[0]?.name ?? 'HP LaserJet Pro M404dn';
    const expiredJob: PrintJobRecord = {
      id: `expired-${Date.now()}`,
      dedupKey: buildDedupKey(printer, 999, nineDaysAgo),
      printerName: printer,
      jobId: 999,
      documentName: 'Expired_Archive_9DaysOld.pdf',
      paperSize: 'A4',
      paperWidthMm: 210,
      paperLengthMm: 297,
      requestedCopies: 1,
      pagesPerCopy: 2,
      requestedPages: 2,
      confirmedPages: 2,
      status: 'Completed',
      submittedAt: nineDaysAgo,
      startedAt: null,
      completedAt: nineDaysAgo,
      captureSource: 'Spooler API',
    };
    setState((prev) => {
      const res = ingestPrintJob(prev.jobs, expiredJob);
      return res.duplicate ? prev : { ...prev, jobs: res.jobs };
    });
  };

  const handleResetDemoData = () => {
    setState(createSeedState());
  };

  const navigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    if (section !== 'history') {
      setHistoryPrinterFilter('ALL');
    }
  };

  const handleSelectPrinterHistory = (printerName: string) => {
    setHistoryPrinterFilter(printerName);
    setActiveSection('history');
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A]">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-[#D8DFE8] bg-white px-4 lg:hidden no-print">
        <span className="text-sm font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
          VIJU PRINT TRACKER
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="rounded p-1.5 text-[#334155] hover:bg-[#F1F5F9]"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      <div className="mx-auto flex min-h-screen w-full max-w-[1600px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-[#D8DFE8] bg-white lg:flex no-print">
          <div className="border-b border-[#E2E8F0] px-5 py-4">
            <p className="text-sm font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
              VIJU PRINT TRACKER
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Windows 7 SP1 · 10 · 11
            </p>
          </div>

          <nav aria-label="Dashboard sections" className="flex-1 space-y-5 px-3 py-4">
            <div>
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold text-[#64748B]">
                Dashboard
              </p>
              <ul className="space-y-0.5">
                {DASHBOARD_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="border-t border-[#E2E8F0] pt-4">
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold text-[#64748B]">
                Windows C# Deliverable
              </p>
              <ul className="space-y-0.5">
                {REPO_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>

          <div className="border-t border-[#E2E8F0] px-4 py-3 text-[11px] text-[#64748B]">
            Local storage simulator · Offline-first
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden no-print">
            <div
              className="fixed inset-0 bg-slate-900/35"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Mobile navigation"
              className="relative z-10 flex w-64 flex-col bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                <span className="text-sm font-bold text-[#0F172A]">VIJU PRINT TRACKER</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4 p-3">
                <ul className="space-y-0.5">
                  {DASHBOARD_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => navigate(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-left text-sm ${
                            activeSection === item.id
                              ? 'bg-[#EFF6FF] font-medium text-[#1D4ED8]'
                              : 'text-[#334155]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <ul className="space-y-0.5 border-t border-[#E2E8F0] pt-3">
                  {REPO_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => navigate(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-left text-sm ${
                            activeSection === item.id
                              ? 'bg-[#EFF6FF] font-medium text-[#1D4ED8]'
                              : 'text-[#334155]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </nav>
          </div>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1 p-5 sm:p-7">
          {notice && (
            <div
              className="mb-4 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2 text-xs text-[#166534] no-print"
              role="status"
            >
              {notice}
            </div>
          )}

          {activeSection === 'overview' && (
            <OverviewView
              jobs={state.jobs}
              printerStats={printerStats}
              settings={state.settings}
              onOpenSimulate={() => setSimulateOpen(true)}
              onViewHistory={() => navigate('history')}
            />
          )}
          {activeSection === 'printers' && (
            <PrintersView
              printerStats={printerStats}
              onToggleMonitoring={handleToggleMonitoring}
              onSelectPrinterHistory={handleSelectPrinterHistory}
            />
          )}
          {activeSection === 'paper-stats' && <PaperStatsView jobs={state.jobs} />}
          {activeSection === 'history' && (
            <HistoryView
              key={historyPrinterFilter}
              jobs={state.jobs}
              printers={state.printers}
              initialPrinterFilter={historyPrinterFilter}
              onOpenSimulate={() => setSimulateOpen(true)}
            />
          )}
          {activeSection === 'daily-reports' && (
            <DailyReportsView jobs={state.jobs} printers={state.printers} />
          )}
          {activeSection === 'settings' && (
            <SettingsView
              settings={state.settings}
              jobCount={state.jobs.length}
              onUpdateSettings={handleUpdateSettings}
              onRunCleanup={handleRunCleanup}
              onSeedExpiredRecord={handleSeedExpiredRecord}
              onResetDemoData={handleResetDemoData}
            />
          )}
          {activeSection === 'source-repo' && <SourceRepoView />}
          {activeSection === 'packaging' && <PackagingView />}
        </main>
      </div>

      <SimulateJobModal
        isOpen={simulateOpen}
        printers={state.printers}
        nextJobId={nextJobId}
        onClose={() => setSimulateOpen(false)}
        onSubmit={handleIngestJob}
      />
    </div>
  );
}
