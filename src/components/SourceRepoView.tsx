import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { downloadRepositoryZip, getRepositoryFiles } from '../lib/repoFiles';

export function SourceRepoView() {
  const files = useMemo(() => getRepositoryFiles(), []);
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('Win32SpoolerNative.cs'))?.path ?? files[0]?.path ?? ''
  );
  const [copied, setCopied] = useState(false);
  const [zipStatus, setZipStatus] = useState<string | null>(null);

  const selectedFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const groupedByPhase = useMemo(() => {
    const map = new Map<string, typeof files>();
    for (const file of files) {
      const list = map.get(file.phase) ?? [];
      list.push(file);
      map.set(file.phase, list);
    }
    const phaseNum = (label: string) => {
      const m = label.match(/Phase\s+(\d+)/i);
      return m ? Number.parseInt(m[1], 10) : 999;
    };
    return [...map.entries()].sort((a, b) => phaseNum(a[0]) - phaseNum(b[0]));
  }, [files]);

  const handleCopy = async () => {
    if (!selectedFile) return;
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadZip = async () => {
    const res = await downloadRepositoryZip();
    setZipStatus(`Downloaded ${res.fileName} (${res.fileCount} files).`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#D8DFE8] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            Source Repository
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            {files.length} files · C# .NET Framework 4.8 · Win32 Spooler API · SQLite · Inno Setup · GitHub Actions
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadZip}
          className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Download Repository ZIP
        </button>
      </div>

      {zipStatus && (
        <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-xs text-[#1E3A8A]" role="status">
          {zipStatus}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <nav
          aria-label="Repository files"
          className="max-h-[260px] overflow-y-auto rounded border border-[#D8DFE8] bg-white p-3 lg:col-span-4 lg:max-h-[620px]"
        >
          {groupedByPhase.map(([phase, phaseFiles]) => (
            <div key={phase} className="mb-3 last:mb-0">
              <p className="px-2 py-1 text-xs font-semibold text-[#475569]">{phase}</p>
              <ul className="space-y-0.5">
                {phaseFiles.map((f) => {
                  const fileName = f.path.split('/').pop() ?? f.path;
                  const active = f.path === selectedFile?.path;
                  return (
                    <li key={f.path}>
                      <button
                        type="button"
                        onClick={() => setSelectedPath(f.path)}
                        className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#EFF6FF] font-medium text-[#1D4ED8]'
                            : 'text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <span className="truncate">{fileName}</span>
                        <span className="ml-2 shrink-0 text-[11px] text-[#64748B]">{f.language}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <section className="flex min-w-0 flex-col rounded border border-[#D8DFE8] bg-white lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-[#0F172A]">
                {selectedFile?.path}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {selectedFile?.phase} · {selectedFile?.language} · {selectedFile?.bytes.toLocaleString()} bytes
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-[560px] overflow-auto bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
            <code>{selectedFile?.content}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
