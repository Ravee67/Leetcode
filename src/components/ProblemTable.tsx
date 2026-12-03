import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ExternalLink,
  FileText,
  Star,
} from 'lucide-react';
import type { Difficulty, Problem, SortDirection, SortField, UserProgress } from '../types';

interface ProblemTableProps {
  problems: Problem[];
  loading: boolean;
  progress: UserProgress;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onToggleSolved: (problemKey: string) => void;
  onToggleBookmark: (problemKey: string) => void;
  onOpenNotes: (problem: Problem) => void;
  onSelectTopic: (topic: string) => void;
  activeTopic: string;
}

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Easy: 'bg-[#00B8A3]/12 text-[#00897B] dark:bg-[#00B8A3]/15 dark:text-[#00B8A3]',
  Medium: 'bg-[#FFC01E]/15 text-[#B7791F] dark:bg-[#FFC01E]/15 dark:text-[#FFC01E]',
  Hard: 'bg-[#FF375F]/12 text-[#E11D48] dark:bg-[#FF375F]/15 dark:text-[#FF375F]',
};

export const ProblemTable: React.FC<ProblemTableProps> = ({
  problems,
  loading,
  progress,
  sortField,
  sortDirection,
  onSort,
  onToggleSolved,
  onToggleBookmark,
  onOpenNotes,
  onSelectTopic,
  activeTopic,
}) => {
  const [expandedTopicsKey, setExpandedTopicsKey] = useState<string | null>(null);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#FFA116]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#FFA116]" />
    );
  };

  if (loading) {
    return (
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-[#343434] dark:bg-[#282828]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500 dark:border-[#343434] dark:bg-[#222222] dark:text-neutral-400">
                <th className="w-14 px-4 py-3">Status</th>
                <th className="px-4 py-3">Title</th>
                <th className="w-28 px-4 py-3">Difficulty</th>
                <th className="w-36 px-4 py-3">Frequency</th>
                <th className="w-28 px-4 py-3 text-right">Acceptance</th>
                <th className="px-4 py-3">Topics</th>
                <th className="w-24 px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-[#323232]">
              {Array.from({ length: 10 }).map((_, idx) => (
                <tr key={idx} className="h-[48px]">
                  <td className="px-4 py-2.5">
                    <div className="h-5 w-5 animate-pulse rounded-full bg-neutral-200 dark:bg-[#3A3A3A]" />
                  </td>
                  <td className="px-4 py-2.5">
                    <div
                      className="h-4 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]"
                      style={{ width: `${45 + ((idx * 17) % 35)}%` }}
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="h-5 w-16 animate-pulse rounded-md bg-neutral-200 dark:bg-[#3A3A3A]" />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="h-2.5 w-24 animate-pulse rounded-full bg-neutral-200 dark:bg-[#3A3A3A]" />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="ml-auto h-4 w-12 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]" />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex gap-1.5">
                      <div className="h-5 w-16 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]" />
                      <div className="h-5 w-14 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]" />
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="ml-auto flex justify-end gap-2">
                      <div className="h-5 w-5 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]" />
                      <div className="h-5 w-5 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-[#343434] dark:bg-[#282828]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500 dark:border-[#343434] dark:bg-[#222222] dark:text-neutral-400">
              <th className="w-16 px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('status')}
                  className="inline-flex items-center gap-1 whitespace-nowrap hover:text-neutral-900 dark:hover:text-[#EFF1F6]"
                >
                  Status
                  {renderSortIcon('status')}
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('title')}
                  className="inline-flex items-center gap-1 whitespace-nowrap hover:text-neutral-900 dark:hover:text-[#EFF1F6]"
                >
                  Title
                  {renderSortIcon('title')}
                </button>
              </th>
              <th className="w-28 px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('difficulty')}
                  className="inline-flex items-center gap-1 whitespace-nowrap hover:text-neutral-900 dark:hover:text-[#EFF1F6]"
                >
                  Difficulty
                  {renderSortIcon('difficulty')}
                </button>
              </th>
              <th className="w-40 px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('frequency')}
                  className="inline-flex items-center gap-1 whitespace-nowrap hover:text-neutral-900 dark:hover:text-[#EFF1F6]"
                >
                  Frequency
                  {renderSortIcon('frequency')}
                </button>
              </th>
              <th className="w-28 px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onSort('acceptance')}
                  className="ml-auto inline-flex items-center gap-1 whitespace-nowrap hover:text-neutral-900 dark:hover:text-[#EFF1F6]"
                >
                  Acceptance
                  {renderSortIcon('acceptance')}
                </button>
              </th>
              <th className="px-4 py-3">Topics</th>
              <th className="w-24 px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-neutral-200 dark:divide-[#323232]">
            {problems.map((problem, index) => {
              const isSolved = Boolean(progress.solved[problem.key]);
              const isBookmarked = Boolean(progress.bookmarked[problem.key]);
              const hasNote = Boolean(progress.notes[problem.key]?.text?.trim());
              const isExpanded = expandedTopicsKey === problem.key;
              const visibleTopics = isExpanded ? problem.topics : problem.topics.slice(0, 2);
              const hiddenCount = problem.topics.length - visibleTopics.length;

              return (
                <tr
                  key={problem.key}
                  className={`transition-colors hover:bg-neutral-50 dark:hover:bg-[#303030] ${
                    index % 2 === 1 ? 'bg-neutral-50/40 dark:bg-[#252525]/60' : ''
                  }`}
                >
                  {/* Status Checkbox */}
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleSolved(problem.key)}
                      aria-label={
                        isSolved
                          ? `Mark ${problem.title} as unsolved`
                          : `Mark ${problem.title} as solved`
                      }
                      aria-pressed={isSolved}
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B8A3] ${
                        isSolved
                          ? 'border-[#00B8A3] bg-[#00B8A3] text-white dark:text-[#1A1A1A]'
                          : 'border-neutral-300 hover:border-[#00B8A3] dark:border-neutral-600 dark:hover:border-[#00B8A3]'
                      }`}
                    >
                      {isSolved && <Check className="h-3.5 w-3.5 stroke-[2.75]" />}
                    </button>
                  </td>

                  {/* Title & External Link */}
                  <td className="px-4 py-2.5">
                    <a
                      href={problem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#FFA116] ${
                        isSolved
                          ? 'text-neutral-600 dark:text-neutral-300'
                          : 'text-neutral-900 dark:text-[#EFF1F6]'
                      }`}
                    >
                      {problem.id && (
                        <span className="font-mono text-xs tabular-nums text-neutral-400 dark:text-neutral-500">
                          {problem.id}.
                        </span>
                      )}
                      <span>{problem.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-80" />
                    </a>
                  </td>

                  {/* Difficulty */}
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${
                        DIFFICULTY_STYLES[problem.difficulty]
                      }`}
                    >
                      {problem.difficulty}
                    </span>
                  </td>

                  {/* Frequency Bar */}
                  <td className="px-4 py-2.5">
                    {problem.frequency !== null ? (
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-neutral-200 dark:bg-[#3A3A3A]">
                          <div
                            className="h-full rounded-full bg-[#FFA116] transition-all"
                            style={{ width: `${Math.max(4, problem.frequency)}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums text-neutral-600 dark:text-neutral-300">
                          {problem.frequency.toFixed(1)}%
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-neutral-400 dark:text-neutral-500">
                        —
                      </span>
                    )}
                  </td>

                  {/* Acceptance */}
                  <td className="px-4 py-2.5 text-right">
                    {problem.acceptanceRate !== null ? (
                      <span className="font-mono text-xs tabular-nums text-neutral-600 dark:text-neutral-300">
                        {problem.acceptanceRate.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-neutral-400 dark:text-neutral-500">
                        —
                      </span>
                    )}
                  </td>

                  {/* Topics */}
                  <td className="px-4 py-2.5">
                    {problem.topics.length === 0 ? (
                      <span className="text-xs text-neutral-400 dark:text-neutral-500">—</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1">
                        {visibleTopics.map((topic) => {
                          const isSelectedTopic = activeTopic === topic;
                          return (
                            <button
                              key={topic}
                              type="button"
                              onClick={() => onSelectTopic(isSelectedTopic ? 'All' : topic)}
                              className={`whitespace-nowrap rounded px-2 py-0.5 text-xs transition-colors ${
                                isSelectedTopic
                                  ? 'bg-[#FFA116]/20 font-medium text-[#B7791F] dark:text-[#FFA116]'
                                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 dark:bg-[#343434] dark:text-neutral-300 dark:hover:bg-[#404040] dark:hover:text-[#EFF1F6]'
                              }`}
                            >
                              {topic}
                            </button>
                          );
                        })}
                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedTopicsKey(problem.key)}
                            className="whitespace-nowrap rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs tabular-nums text-neutral-500 hover:bg-neutral-200 hover:text-neutral-800 dark:bg-[#343434] dark:text-neutral-400 dark:hover:bg-[#404040] dark:hover:text-neutral-200"
                            title={problem.topics.slice(2).join(', ')}
                          >
                            +{hiddenCount}
                          </button>
                        )}
                        {isExpanded && problem.topics.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setExpandedTopicsKey(null)}
                            className="whitespace-nowrap rounded px-1.5 py-0.5 text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                          >
                            less
                          </button>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(problem.key)}
                        aria-label={
                          isBookmarked
                            ? `Remove bookmark from ${problem.title}`
                            : `Bookmark ${problem.title}`
                        }
                        aria-pressed={isBookmarked}
                        title={isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
                        className={`rounded-md p-1.5 transition-colors ${
                          isBookmarked
                            ? 'text-[#FFA116] hover:bg-[#FFA116]/15'
                            : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-[#383838] dark:hover:text-neutral-200'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenNotes(problem)}
                        aria-label={`Open study notes for ${problem.title}`}
                        title={hasNote ? 'Edit personal study notes' : 'Add personal study notes'}
                        className={`relative rounded-md p-1.5 transition-colors ${
                          hasNote
                            ? 'bg-sky-500/12 text-sky-600 hover:bg-sky-500/20 dark:text-sky-400'
                            : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-[#383838] dark:hover:text-neutral-200'
                        }`}
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
