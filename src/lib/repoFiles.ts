import JSZip from 'jszip';

export interface RepoFile {
  path: string; // relative path inside repo, e.g. src/VijuPrintTracker.Core/Models.cs
  content: string;
  phase: string;
  language: string;
  bytes: number;
}

const rawModules = import.meta.glob<string>(
  [
    '/windows-app/**/*',
    '/windows-app/.gitignore',
    '/windows-app/.github/**/*',
  ],
  { query: '?raw', import: 'default', eager: true }
);

function detectPhase(relPath: string): string {
  if (relPath.endsWith('.sln') || relPath === 'README.md' || relPath === 'LICENSE' || relPath === '.gitignore') {
    return 'Phase 1: Project Structure';
  }
  if (relPath.includes('PrinterDetector') || relPath.includes('Win32SpoolerNative')) {
    return 'Phase 2: Printer Detection';
  }
  if (relPath.includes('PrintMonitoringEngine') || relPath.includes('PrintServiceEventLogMonitor')) {
    return 'Phase 3: Monitoring Engine';
  }
  if (relPath.includes('SqlitePrintRepository')) {
    return 'Phase 4: SQLite Database';
  }
  if (relPath.includes('Models.cs') || relPath.includes('PaperSizeClassifier') || relPath.includes('PrintCountersCalculator') || relPath.includes('DeduplicationKeyBuilder') || relPath.endsWith('Core.csproj') || relPath.endsWith('Infrastructure.csproj')) {
    return 'Phase 5: History & Counters';
  }
  if (relPath.includes('RetentionPolicy')) {
    return 'Phase 6: 7-Day Cleanup';
  }
  if (relPath.includes('Service') || relPath.includes('StartupManager')) {
    return 'Phase 7: Background Startup';
  }
  if (relPath.includes('VijuPrintTracker.App')) {
    return 'Phase 8: WinForms Dashboard';
  }
  if (relPath.includes('tests/')) {
    return 'Phase 9: Tests';
  }
  if (relPath.includes('installer/') || relPath.includes('scripts/') || relPath.includes('docs/')) {
    return 'Phase 10: Packaging & Win7 Docs';
  }
  if (relPath.includes('.github/')) {
    return 'Phase 11: GitHub Actions';
  }
  return 'Phase 1: Project Structure';
}

function detectLanguage(relPath: string): string {
  if (relPath.endsWith('.cs')) return 'C#';
  if (relPath.endsWith('.csproj') || relPath.endsWith('.manifest')) return 'XML';
  if (relPath.endsWith('.sln')) return 'SLN';
  if (relPath.endsWith('.yml') || relPath.endsWith('.yaml')) return 'YAML';
  if (relPath.endsWith('.ps1')) return 'PowerShell';
  if (relPath.endsWith('.iss')) return 'Inno Setup';
  if (relPath.endsWith('.md')) return 'Markdown';
  return 'Text';
}

export function getRepositoryFiles(): RepoFile[] {
  const files: RepoFile[] = [];
  for (const [fullPath, content] of Object.entries(rawModules)) {
    const relPath = fullPath.replace(/^\/windows-app\//, '');
    if (!relPath || typeof content !== 'string') continue;
    files.push({
      path: relPath,
      content,
      phase: detectPhase(relPath),
      language: detectLanguage(relPath),
      bytes: new TextEncoder().encode(content).length,
    });
  }

  return files.sort((a, b) => a.path.localeCompare(b.path));
}

export async function downloadRepositoryZip(): Promise<{ fileName: string; fileCount: number }> {
  const files = getRepositoryFiles();
  const zip = new JSZip();
  const root = zip.folder('VIJU-PRINT-TRACKER');

  for (const file of files) {
    root?.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const fileName = 'VIJU-PRINT-TRACKER-Repository.zip';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { fileName, fileCount: files.length };
}
