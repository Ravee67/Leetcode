import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Code2,
  Database,
  Menu,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { CompanySidebar } from './components/CompanySidebar';
import { ExportImportModal } from './components/ExportImportModal';
import { NotesDrawer } from './components/NotesDrawer';
import { ProblemTable } from './components/ProblemTable';
import {
  fetchCompanyProblems,
  fetchRepoCompanies,
  GitHubRateLimitError,
} from './services/githubService';
import {
  loadThemePreference,
  loadUserProgress,
  saveThemePreference,
  saveUserProgress,
} from './services/storageService';
import type {
  CompanyEntry,
  DifficultyFilter,
  Problem,
  SortDirection,
  SortField,
  StatusFilter,
  TimeframeFile,
  UserProgress,
} from './types';

const DIFFICULTY_RANK = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
};

function pickBestTimeframe(
  company: CompanyEntry,
  preferredLabel?: string
): TimeframeFile | undefined {
  if (company.timeframes.length === 0) return undefined;

  if (preferredLabel) {
    const match = company.timeframes.find((tf) => tf.label === preferredLabel);
    if (match && (match.size === 0 || match.size > 60)) {
      return match;
    }
  }

  // Prefer the first timeframe that actually contains problem rows (size > 60 bytes)
  const nonEmpty = company.timeframes.find((tf) => tf.size > 60);
  return nonEmpty ?? company.timeframes[0];
}

export default function App() {
  // Theme state (defaulting to dark mode)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadThemePreference());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Persistent user progress
  const [progress, setProgress] = useState<UserProgress>(() => loadUserProgress());

  const updateProgress = useCallback((updater: UserProgress | ((prev: UserProgress) => UserProgress)) => {
    setProgress((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveUserProgress(next);
      return next;
    });
  }, []);

  // GitHub repository tree state
  const [companies, setCompanies] = useState<CompanyEntry[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [treeRefreshing, setTreeRefreshing] = useState(false);
  const [treeError, setTreeError] = useState<{ message: string; resetAt: number | null } | null>(null);
  const [rateLimitWarning, setRateLimitWarning] = useState<number | null>(null);

  // Selection state
  const [selectedCompanyName, setSelectedCompanyName] = useState<string | null>(null);
  const [selectedTimeframeId, setSelectedTimeframeId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Problems state for active CSV
  const [problems, setProblems] = useState<Problem[]>([]);
  const [problemsLoading, setProblemsLoading] = useState(false);
  const [problemsError, setProblemsError] = useState<string | null>(null);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [sortField, setSortField] = useState<SortField>('frequency');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Modals / Drawers
  const [notesProblem, setNotesProblem] = useState<Problem | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  // Load company tree from GitHub
  const loadDirectoryTree = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        setTreeRefreshing(true);
      } else {
        setTreeLoading(true);
      }
      setTreeError(null);

      try {
        const res = await fetchRepoCompanies(forceRefresh);
        setCompanies(res.companies);
        setRateLimitWarning(res.rateLimited ? (res.rateLimitReset ?? null) : null);

        if (res.companies.length > 0) {
          setSelectedCompanyName((current) => {
            if (current && res.companies.some((c) => c.name === current)) {
              return current;
            }
            const last = progress.lastCompany;
            if (last && res.companies.some((c) => c.name === last)) {
              return last;
            }
            const google = res.companies.find((c) => c.name === 'Google');
            return google ? google.name : res.companies[0].name;
          });
        }
      } catch (err) {
        const resetAt = err instanceof GitHubRateLimitError ? err.resetAt : null;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to fetch company list from GitHub.';
        setTreeError({ message, resetAt });
      } finally {
        setTreeLoading(false);
        setTreeRefreshing(false);
      }
    },
    [progress.lastCompany]
  );

  useEffect(() => {
    void loadDirectoryTree(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.name === selectedCompanyName) ?? null,
    [companies, selectedCompanyName]
  );

  // Sync timeframe selection whenever company changes
  useEffect(() => {
    if (!selectedCompany) {
      setSelectedTimeframeId(null);
      return;
    }

    setSelectedTimeframeId((currentId) => {
      if (currentId && selectedCompany.timeframes.some((tf) => tf.id === currentId)) {
        return currentId;
      }
      const best = pickBestTimeframe(selectedCompany, progress.lastTimeframe);
      return best?.id ?? null;
    });
  }, [selectedCompany, progress.lastTimeframe]);

  const selectedTimeframe = useMemo(
    () => selectedCompany?.timeframes.find((tf) => tf.id === selectedTimeframeId) ?? null,
    [selectedCompany, selectedTimeframeId]
  );

  // Persist last selected company & timeframe
  useEffect(() => {
    if (!selectedCompanyName) return;
    updateProgress((prev) => {
      if (
        prev.lastCompany === selectedCompanyName &&
        prev.lastTimeframe === selectedTimeframe?.label
      ) {
        return prev;
      }
      return {
        ...prev,
        lastCompany: selectedCompanyName,
        lastTimeframe: selectedTimeframe?.label ?? prev.lastTimeframe,
      };
    });
  }, [selectedCompanyName, selectedTimeframe?.label, updateProgress]);

  // Fetch CSV problems when selected timeframe changes
  const loadProblems = useCallback(
    async (filePath: string, forceRefresh = false) => {
      setProblemsLoading(true);
      setProblemsError(null);
      try {
        const { problems: parsed } = await fetchCompanyProblems(filePath, forceRefresh);
        setProblems(parsed);
      } catch (err) {
        setProblems([]);
        setProblemsError(
          err instanceof Error ? err.message : 'Failed to load problem list from GitHub.'
        );
      } finally {
        setProblemsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!selectedTimeframe) {
      setProblems([]);
      return;
    }
    setTopicFilter('All');
    void loadProblems(selectedTimeframe.path, false);
  }, [selectedTimeframe, loadProblems]);

  // Progress & stats for current company timeframe list
  const listStats = useMemo(() => {
    const stats = {
      total: problems.length,
      solved: 0,
      easyTotal: 0,
      easySolved: 0,
      mediumTotal: 0,
      mediumSolved: 0,
      hardTotal: 0,
      hardSolved: 0,
    };

    for (const p of problems) {
      const isSolved = Boolean(progress.solved[p.key]);
      if (isSolved) stats.solved++;

      if (p.difficulty === 'Easy') {
        stats.easyTotal++;
        if (isSolved) stats.easySolved++;
      } else if (p.difficulty === 'Medium') {
        stats.mediumTotal++;
        if (isSolved) stats.mediumSolved++;
      } else {
        stats.hardTotal++;
        if (isSolved) stats.hardSolved++;
      }
    }

    return stats;
  }, [problems, progress.solved]);

  // Unique topics populated dynamically from current CSV
  const availableTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of problems) {
      for (const t of p.topics) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [problems]);

  // Filtered and sorted problems
  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = problems.filter((p) => {
      if (q) {
        const matchTitle = p.title.toLowerCase().includes(q);
        const matchKey = p.key.toLowerCase().includes(q);
        const matchId = p.id ? p.id.toLowerCase().includes(q) : false;
        if (!matchTitle && !matchKey && !matchId) return false;
      }

      if (difficultyFilter !== 'All' && p.difficulty !== difficultyFilter) {
        return false;
      }

      const isSolved = Boolean(progress.solved[p.key]);
      const isBookmarked = Boolean(progress.bookmarked[p.key]);

      if (statusFilter === 'Solved' && !isSolved) return false;
      if (statusFilter === 'Unsolved' && isSolved) return false;
      if (statusFilter === 'Bookmarked' && !isBookmarked) return false;

      if (topicFilter !== 'All' && !p.topics.includes(topicFilter)) {
        return false;
      }

      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'status': {
          const sa = progress.solved[a.key] ? 1 : 0;
          const sb = progress.solved[b.key] ? 1 : 0;
          return (sa - sb) * dir || a.title.localeCompare(b.title);
        }
        case 'title':
          return a.title.localeCompare(b.title) * dir;
        case 'difficulty':
          return (DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]) * dir;
        case 'frequency': {
          const fa = a.frequency ?? -1;
          const fb = b.frequency ?? -1;
          return (fa - fb) * dir || a.title.localeCompare(b.title);
        }
        case 'acceptance': {
          const aa = a.acceptanceRate ?? -1;
          const ab = b.acceptanceRate ?? -1;
          return (aa - ab) * dir || a.title.localeCompare(b.title);
        }
        default:
          return 0;
      }
    });
  }, [
    problems,
    searchQuery,
    difficultyFilter,
    statusFilter,
    topicFilter,
    sortField,
    sortDirection,
    progress.solved,
    progress.bookmarked,
  ]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'title' || field === 'difficulty' ? 'asc' : 'desc');
    }
  };

  const handleToggleSolved = useCallback(
    (key: string) => {
      updateProgress((prev) => {
        const nextSolved = { ...prev.solved };
        if (nextSolved[key]) {
          delete nextSolved[key];
        } else {
          nextSolved[key] = new Date().toISOString();
        }
        return { ...prev, solved: nextSolved };
      });
    },
    [updateProgress]
  );

  const handleToggleBookmark = useCallback(
    (key: string) => {
      updateProgress((prev) => {
        const nextBookmarked = { ...prev.bookmarked };
        if (nextBookmarked[key]) {
          delete nextBookmarked[key];
        } else {
          nextBookmarked[key] = new Date().toISOString();
        }
        return { ...prev, bookmarked: nextBookmarked };
      });
    },
    [updateProgress]
  );

  const handleSaveNote = useCallback(
    (key: string, text: string) => {
      updateProgress((prev) => {
        const nextNotes = { ...prev.notes };
        if (!text.trim()) {
          delete nextNotes[key];
        } else {
          nextNotes[key] = {
            text,
            updatedAt: new Date().toISOString(),
          };
        }
        return { ...prev, notes: nextNotes };
      });
    },
    [updateProgress]
  );

  const handleSelectCompany = (name: string) => {
    const nextComp = companies.find((c) => c.name === name);
    setSelectedCompanyName(name);
    if (nextComp) {
      const bestTf = pickBestTimeframe(nextComp, selectedTimeframe?.label);
      setSelectedTimeframeId(bestTf?.id ?? null);
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    difficultyFilter !== 'All' ||
    statusFilter !== 'All' ||
    topicFilter !== 'All';

  const resetFilters = () => {
    setSearchQuery('');
    setDifficultyFilter('All');
    setStatusFilter('All');
    setTopicFilter('All');
  };

  const globalSolvedTotal = Object.keys(progress.solved).length;
  const solvedPercent =
    listStats.total > 0 ? Math.round((listStats.solved / listStats.total) * 100) : 0;

  const allTimeOption = selectedCompany?.timeframes.find(
    (tf) => tf.label === 'All Time' || tf.fileName.toLowerCase().includes('all')
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F7F8FA] text-[#1A1A1A] dark:bg-[#1A1A1A] dark:text-[#EFF1F6]">
      {/* Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-neutral-200 bg-white px-4 lg:px-6 dark:border-[#343434] dark:bg-[#222222]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open company explorer"
            className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-[#323232]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFA116] text-[#1A1A1A]">
              <Code2 className="h-4 w-4 stroke-[2.5]" />
            </div>
            <span className="text-base font-bold tracking-tight text-neutral-900 dark:text-[#EFF1F6]">
              LeetPrep
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden font-mono text-xs tabular-nums text-neutral-500 sm:inline dark:text-neutral-400">
            {globalSolvedTotal} Solved Total
          </span>

          <button
            type="button"
            onClick={() => setBackupModalOpen(true)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-[#3A3A3A] dark:bg-[#2A2A2A] dark:text-neutral-200 dark:hover:bg-[#343434]"
          >
            <Database className="h-3.5 w-3.5 text-[#FFA116]" />
            <span>Export / Import</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-[#3A3A3A] dark:bg-[#2A2A2A] dark:text-neutral-200 dark:hover:bg-[#343434]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <CompanySidebar
          companies={companies}
          selectedCompany={selectedCompanyName}
          onSelectCompany={handleSelectCompany}
          loading={treeLoading}
          onRefreshRepo={() => void loadDirectoryTree(true)}
          refreshing={treeRefreshing}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        {/* Primary Viewport */}
        <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8">
          <div className="mx-auto max-w-[1200px] space-y-5">
            {/* Rate Limit Warning Banner (when falling back to cache) */}
            {rateLimitWarning !== null && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    GitHub API rate limit reached; showing cached company directory
                    {rateLimitWarning
                      ? ` (resets around ${new Date(rateLimitWarning).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })})`
                      : ''}.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRateLimitWarning(null)}
                  className="text-xs font-medium underline hover:no-underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Fatal Tree Load Error State */}
            {treeError ? (
              <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center dark:border-[#343434] dark:bg-[#282828]">
                <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
                <h2 className="mt-3 text-lg font-semibold text-neutral-900 dark:text-[#EFF1F6]">
                  Unable to Load Repository Directory
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                  {treeError.message}
                  {treeError.resetAt
                    ? ` GitHub rate limit resets at ${new Date(treeError.resetAt).toLocaleTimeString()}.`
                    : ''}
                </p>
                <button
                  type="button"
                  onClick={() => void loadDirectoryTree(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#FFA116] px-4 py-2 text-sm font-semibold text-[#1A1A1A] transition-colors hover:bg-[#FFB03A]"
                >
                  <RefreshCw className="h-4 w-4" />
                  Retry Fetch
                </button>
              </div>
            ) : (
              <>
                {/* Company Header & Progress Card */}
                <section className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-[#343434] dark:bg-[#282828]">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                      <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-[#EFF1F6]">
                          {selectedCompany?.name ?? (treeLoading ? 'Loading...' : 'Select a Company')}
                        </h1>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{selectedTimeframe?.label ?? 'Interview Questions'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#00897B] dark:text-[#00B8A3]">
                          Easy {listStats.easySolved}/{listStats.easyTotal}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#B7791F] dark:text-[#FFC01E]">
                          Medium {listStats.mediumSolved}/{listStats.mediumTotal}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#E11D48] dark:text-[#FF375F]">
                          Hard {listStats.hardSolved}/{listStats.hardTotal}
                        </span>
                      </div>
                    </div>

                    {/* Progress Counter + Bar */}
                    <div className="w-full md:w-64">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-neutral-500 dark:text-neutral-400">
                          List Progress
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-[#EFF1F6]">
                          {listStats.solved} / {listStats.total} Solved ({solvedPercent}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-[#3A3A3A]">
                        <div
                          className="h-full rounded-full bg-[#00B8A3] transition-all duration-300"
                          style={{ width: `${solvedPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Timeframe Tabs */}
                  {selectedCompany && selectedCompany.timeframes.length > 0 && (
                    <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-neutral-200 pt-4 dark:border-[#343434]">
                      {selectedCompany.timeframes.map((tf) => {
                        const isActive = tf.id === selectedTimeframeId;
                        const isLikelyEmpty = tf.size > 0 && tf.size <= 60;
                        return (
                          <button
                            key={tf.id}
                            type="button"
                            onClick={() => setSelectedTimeframeId(tf.id)}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                              isActive
                                ? 'bg-[#FFA116] text-[#1A1A1A] font-semibold'
                                : isLikelyEmpty
                                  ? 'bg-neutral-100 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700 dark:bg-[#1E1E1E] dark:text-neutral-500 dark:hover:bg-[#323232] dark:hover:text-neutral-300'
                                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-[#1E1E1E] dark:text-neutral-300 dark:hover:bg-[#323232]'
                            }`}
                          >
                            <span>{tf.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Filter & Search Toolbar */}
                <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-1 flex-wrap items-center gap-2.5">
                    {/* Problem Search */}
                    <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search problems..."
                        aria-label="Search problems by title or ID"
                        className="w-full rounded-lg border border-neutral-200 bg-white py-2 pr-8 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#FFA116] focus:outline-none dark:border-[#343434] dark:bg-[#282828] dark:text-[#EFF1F6] dark:placeholder:text-neutral-500 dark:focus:border-[#FFA116]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear problem search"
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Difficulty Filter */}
                    <select
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value as DifficultyFilter)}
                      aria-label="Filter by difficulty"
                      className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 focus:border-[#FFA116] focus:outline-none dark:border-[#343434] dark:bg-[#282828] dark:text-neutral-200"
                    >
                      <option value="All">Difficulty: All</option>
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>

                    {/* Status Filter */}
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                      aria-label="Filter by status"
                      className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 focus:border-[#FFA116] focus:outline-none dark:border-[#343434] dark:bg-[#282828] dark:text-neutral-200"
                    >
                      <option value="All">Status: All</option>
                      <option value="Solved">Solved</option>
                      <option value="Unsolved">Unsolved</option>
                      <option value="Bookmarked">Bookmarked</option>
                    </select>

                    {/* Topic Filter */}
                    <select
                      value={topicFilter}
                      onChange={(e) => setTopicFilter(e.target.value)}
                      aria-label="Filter by topic"
                      className="max-w-[200px] rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 focus:border-[#FFA116] focus:outline-none dark:border-[#343434] dark:bg-[#282828] dark:text-neutral-200"
                    >
                      <option value="All">Topics: All ({availableTopics.length})</option>
                      {availableTopics.map(([topic, count]) => (
                        <option key={topic} value={topic}>
                          {topic} ({count})
                        </option>
                      ))}
                    </select>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#323232] dark:hover:text-[#EFF1F6]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="shrink-0 font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                    Showing {filteredProblems.length} of {problems.length}
                  </div>
                </section>

                {/* CSV Load Error State */}
                {problemsError ? (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
                    <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                      {problemsError}
                    </p>
                    {selectedTimeframe && (
                      <button
                        type="button"
                        onClick={() => void loadProblems(selectedTimeframe.path, true)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry CSV Fetch
                      </button>
                    )}
                  </div>
                ) : !problemsLoading && problems.length === 0 ? (
                  /* Empty CSV State */
                  <div className="rounded-xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-[#343434] dark:bg-[#282828]">
                    <p className="text-base font-semibold text-neutral-900 dark:text-[#EFF1F6]">
                      No problems recorded for {selectedCompany?.name} ({selectedTimeframe?.label})
                    </p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                      This repository CSV does not list enough recent sightings in this window.
                    </p>
                    {allTimeOption && allTimeOption.id !== selectedTimeframeId && (
                      <button
                        type="button"
                        onClick={() => setSelectedTimeframeId(allTimeOption.id)}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#FFA116] px-4 py-2 text-sm font-semibold text-[#1A1A1A] hover:bg-[#FFB03A]"
                      >
                        View {allTimeOption.label}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ) : !problemsLoading && filteredProblems.length === 0 ? (
                  /* Empty Filtered State */
                  <div className="rounded-xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-[#343434] dark:bg-[#282828]">
                    <p className="text-base font-semibold text-neutral-900 dark:text-[#EFF1F6]">
                      No matching problems
                    </p>
                    <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                      Try adjusting your search query, difficulty, status, or topic filters.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-100 dark:border-[#3A3A3A] dark:bg-[#1E1E1E] dark:text-neutral-200 dark:hover:bg-[#323232]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Clear All Filters
                    </button>
                  </div>
                ) : (
                  <ProblemTable
                    problems={filteredProblems}
                    loading={problemsLoading || treeLoading}
                    progress={progress}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSort={handleSort}
                    onToggleSolved={handleToggleSolved}
                    onToggleBookmark={handleToggleBookmark}
                    onOpenNotes={(problem) => setNotesProblem(problem)}
                    onSelectTopic={setTopicFilter}
                    activeTopic={topicFilter}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Study Notes Slide-Over Drawer */}
      <NotesDrawer
        problem={notesProblem}
        note={notesProblem ? progress.notes[notesProblem.key] : undefined}
        isSolved={notesProblem ? Boolean(progress.solved[notesProblem.key]) : false}
        isBookmarked={notesProblem ? Boolean(progress.bookmarked[notesProblem.key]) : false}
        onToggleSolved={handleToggleSolved}
        onToggleBookmark={handleToggleBookmark}
        onSaveNote={handleSaveNote}
        onClose={() => setNotesProblem(null)}
      />

      {/* Export / Import Progress Modal */}
      <ExportImportModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        progress={progress}
        onUpdateProgress={updateProgress}
      />
    </div>
  );
}
