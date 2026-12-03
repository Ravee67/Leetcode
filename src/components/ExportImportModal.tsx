import React, { useRef, useState } from 'react';
import { Download, Upload, X, CheckCircle2, AlertCircle, FileJson } from 'lucide-react';
import type { UserProgress } from '../types';
import {
  exportProgressJson,
  mergeUserProgress,
  parseImportedProgress,
} from '../services/storageService';

interface ExportImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  progress: UserProgress;
  onUpdateProgress: (next: UserProgress) => void;
}

export const ExportImportModal: React.FC<ExportImportModalProps> = ({
  isOpen,
  onClose,
  progress,
  onUpdateProgress,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  if (!isOpen) return null;

  const solvedCount = Object.keys(progress.solved).length;
  const bookmarkCount = Object.keys(progress.bookmarked).length;
  const notesCount = Object.keys(progress.notes).length;

  const handleDownload = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `leetprep-progress-${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'success',
      message: `Exported ${solvedCount} solved, ${bookmarkCount} bookmarked, and ${notesCount} notes.`,
    });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const incoming = parseImportedProgress(text);
      const next =
        importMode === 'merge'
          ? mergeUserProgress(progress, incoming)
          : {
              ...incoming,
              lastCompany: progress.lastCompany,
              lastTimeframe: progress.lastTimeframe,
            };

      onUpdateProgress(next);

      const inSolved = Object.keys(incoming.solved).length;
      const inBookmarked = Object.keys(incoming.bookmarked).length;
      const inNotes = Object.keys(incoming.notes).length;
      setFeedback({
        type: 'success',
        message: `${importMode === 'merge' ? 'Merged' : 'Restored'} ${inSolved} solved, ${inBookmarked} bookmarked, and ${inNotes} notes.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not parse JSON backup file.',
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-import-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-[#363636] dark:bg-[#282828]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-[#363636]">
          <div>
            <h2
              id="export-import-title"
              className="text-lg font-semibold text-neutral-900 dark:text-[#EFF1F6]"
            >
              Backup & Restore Progress
            </h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Your progress is saved locally in this browser. Export a JSON snapshot to move between
              devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#363636] dark:hover:text-[#EFF1F6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary metrics */}
        <div className="mt-5 grid grid-cols-3 gap-3 border-b border-neutral-200 pb-5 dark:border-[#363636]">
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 dark:border-[#363636] dark:bg-[#1E1E1E]">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Solved</div>
            <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#00897B] dark:text-[#00B8A3]">
              {solvedCount}
            </div>
          </div>
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 dark:border-[#363636] dark:bg-[#1E1E1E]">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Bookmarked</div>
            <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#B7791F] dark:text-[#FFC01E]">
              {bookmarkCount}
            </div>
          </div>
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 dark:border-[#363636] dark:bg-[#1E1E1E]">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Study Notes</div>
            <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-neutral-900 dark:text-[#EFF1F6]">
              {notesCount}
            </div>
          </div>
        </div>

        {/* Export action */}
        <div className="mt-5 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-neutral-900 dark:text-[#EFF1F6]">
                Export Progress (JSON)
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Downloads solved problems, bookmarks, and personal notes.
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#FFA116] px-4 py-2 text-sm font-semibold text-[#1A1A1A] transition-colors hover:bg-[#FFB03A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA116]"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
          </div>

          {/* Import section */}
          <div className="border-t border-neutral-200 pt-5 dark:border-[#363636]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-neutral-900 dark:text-[#EFF1F6]">
                  Import Progress (JSON)
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  Choose whether to merge with or replace current browser data.
                </div>
              </div>

              <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 dark:border-[#363636] dark:bg-[#1E1E1E]">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    importMode === 'merge'
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#333333] dark:text-[#EFF1F6]'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#EFF1F6]'
                  }`}
                >
                  Merge
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    importMode === 'replace'
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#333333] dark:text-[#EFF1F6]'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-[#EFF1F6]'
                  }`}
                >
                  Replace
                </button>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-4 py-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-100 dark:border-[#454545] dark:bg-[#1E1E1E] dark:text-neutral-300 dark:hover:border-[#5A5A5A] dark:hover:bg-[#242424]"
            >
              <Upload className="h-4 w-4" />
              <span>Select JSON Backup File</span>
              <FileJson className="h-4 w-4 text-neutral-400" />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>
    </div>
  );
};
