export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface Problem {
  key: string; // Canonical global identifier (LeetCode slug or normalized title)
  id?: string; // Optional numeric problem ID if present in CSV
  title: string;
  url: string;
  difficulty: Difficulty;
  frequency: number | null; // 0 - 100
  acceptanceRate: number | null; // 0 - 100
  topics: string[];
}

export interface TimeframeFile {
  id: string; // Unique path in repo
  fileName: string;
  label: string; // e.g., "30 Days", "3 Months", "All Time"
  order: number;
  path: string;
  size: number;
}

export interface CompanyEntry {
  name: string;
  isPopular: boolean;
  timeframes: TimeframeFile[];
}

export interface RepoTreeResponse {
  companies: CompanyEntry[];
  fetchedAt: number;
  fromCache: boolean;
  rateLimited?: boolean;
  rateLimitReset?: number | null;
}

export interface ProblemNote {
  text: string;
  updatedAt: string;
}

export interface UserProgress {
  version: 1;
  solved: Record<string, string>;
  bookmarked: Record<string, string>;
  notes: Record<string, ProblemNote>;
  lastCompany?: string;
  lastTimeframe?: string;
}

export type SortField = 'status' | 'title' | 'difficulty' | 'frequency' | 'acceptance';
export type SortDirection = 'asc' | 'desc';
export type StatusFilter = 'All' | 'Solved' | 'Unsolved' | 'Bookmarked';
export type DifficultyFilter = 'All' | Difficulty;
