import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Save, Star, Trash2, X } from 'lucide-react';
import type { Difficulty, Problem, ProblemNote } from '../types';

interface NotesDrawerProps {
  problem: Problem | null;
  note: ProblemNote | undefined;
  isSolved: boolean;
  isBookmarked: boolean;
  onToggleSolved: (key: string) => void;
  onToggleBookmark: (key: string) => void;
  onSaveNote: (key: string, text: string) => void;
  onClose: () => void;
}

const DIFFICULTY_TEXT: Record<Difficulty, string> = {
  Easy: 'text-[#00897B] dark:text-[#00B8A3]',
  Medium: 'text-[#B7791F] dark:text-[#FFC01E]',
  Hard: 'text-[#E11D48] dark:text-[#FF375F]',
};

export const NotesDrawer: React.FC<NotesDrawerProps> = ({
  problem,
  note,
  isSolved,
  isBookmarked,
  onToggleSolved,
  onToggleBookmark,
  onSaveNote,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(note?.text ?? '');
    setSavedNotice(false);
  }, [problem?.key, note?.text]);

  useEffect(() => {
    if (!problem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        onSaveNote(problem.key, draft);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 1800);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [problem, draft, onSaveNote, onClose]);

  if (!problem) return null;

  const isDirty = draft !== (note?.text ?? '');

  const handleSave = () => {
    onSaveNote(problem.key, draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleClear = () => {
    setDraft('');
    onSaveNote(problem.key, '');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notes-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-neutral-200 bg-white shadow-2xl dark:border-[#363636] dark:bg-[#242424]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-6 py-4 dark:border-[#343434]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span className={`font-semibold ${DIFFICULTY_TEXT[problem.difficulty]}`}>
                {problem.difficulty}
              </span>
              {problem.frequency !== null && (
                <>
                  <span className="text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    {problem.frequency.toFixed(1)}% freq
                  </span>
                </>
              )}
              {problem.acceptanceRate !== null && (
                <>
                  <span className="text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    {problem.acceptanceRate.toFixed(1)}% AC
                  </span>
                </>
              )}
            </div>

            <h2
              id="notes-drawer-title"
              className="mt-1 truncate text-lg font-semibold text-neutral-900 dark:text-[#EFF1F6]"
            >
              {problem.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes drawer"
            className="rounded-lg p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#343434] dark:hover:text-[#EFF1F6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-6 py-3 dark:border-[#343434] dark:bg-[#1E1E1E]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSolved(problem.key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isSolved
                  ? 'border-[#00B8A3]/40 bg-[#00B8A3]/15 text-[#00897B] dark:text-[#00B8A3]'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-[#3A3A3A] dark:bg-[#282828] dark:text-neutral-300 dark:hover:bg-[#323232]'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {isSolved ? 'Solved' : 'Mark Solved'}
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(problem.key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isBookmarked
                  ? 'border-[#FFA116]/40 bg-[#FFA116]/15 text-[#B7791F] dark:text-[#FFA116]'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-[#3A3A3A] dark:bg-[#282828] dark:text-neutral-300 dark:hover:bg-[#323232]'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>
          </div>

          <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#FFA116] hover:underline"
          >
            Open on LeetCode
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Note Editor */}
        <div className="flex flex-1 flex-col p-6">
          <div className="mb-2 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <label htmlFor="study-note-textarea" className="font-medium">
              Personal Study Notes (synced globally across companies)
            </label>
            {note?.updatedAt && (
              <span className="font-mono">
                Saved {new Date(note.updatedAt).toLocaleDateString()}
              </span>
            )}
          </div>

          <textarea
            id="study-note-textarea"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write key intuition, time & space complexity, edge cases, or mistakes to remember..."
            className="flex-1 resize-none rounded-xl border border-neutral-200 bg-neutral-50 p-4 font-mono text-sm leading-relaxed text-neutral-900 placeholder:font-sans placeholder:text-neutral-400 focus:border-[#FFA116] focus:bg-white focus:outline-none dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#EFF1F6] dark:placeholder:text-neutral-500 dark:focus:border-[#FFA116]"
          />

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClear}
              disabled={!draft && !note?.text}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-neutral-500 transition-colors hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-40 dark:text-neutral-400 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Note
            </button>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="text-xs font-medium text-[#00897B] dark:text-[#00B8A3]">
                  Saved
                </span>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty && !savedNotice}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#FFA116] px-4 py-2 text-sm font-semibold text-[#1A1A1A] transition-colors hover:bg-[#FFB03A] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Save Note
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
