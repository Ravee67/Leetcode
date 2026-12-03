import type { CompanyEntry, Problem, RepoTreeResponse, TimeframeFile } from '../types';
import { parseProblemsCsv } from '../utils/csvParser';

const REPO_OWNER = 'liquidslr';
const REPO_NAME = 'leetcode-company-wise-problems';
const BRANCH = 'main';

const TREE_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/git/trees/${BRANCH}?recursive=1`;
const TREE_CACHE_KEY = 'leetprep_github_tree_v1';
const CSV_CACHE_KEY = 'leetprep_csv_cache_v1';
const TREE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_CACHED_CSVS = 25;

const POPULAR_COMPANIES = new Set([
  'Google',
  'Amazon',
  'Meta',
  'Microsoft',
  'Apple',
  'Netflix',
  'Uber',
  'Bloomberg',
  'Adobe',
  'Oracle',
  'LinkedIn',
  'Salesforce',
  'TikTok',
  'ByteDance',
  'Nvidia',
  'Goldman Sachs',
  'JPMorgan',
  'Stripe',
  'Airbnb',
  'DoorDash',
  'Snowflake',
  'Databricks',
]);

// In-memory cache for zero-latency tab switching in current session
const memoryCsvCache = new Map<string, Problem[]>();

interface GitTreeItem {
  path: string;
  type: 'blob' | 'tree';
  size?: number;
}

interface CachedTree {
  fetchedAt: number;
  companies: CompanyEntry[];
}

interface CachedCsvEntry {
  cachedAt: number;
  csvText: string;
}

function parseTimeframeMeta(fileName: string): { label: string; order: number } {
  const lower = fileName.toLowerCase();

  if (lower.includes('thirty') || lower.includes('30day') || lower.includes('30 day')) {
    return { label: '30 Days', order: 1 };
  }
  if (lower.includes('three month') || lower.includes('3month') || lower.includes('3 month')) {
    return { label: '3 Months', order: 2 };
  }
  if (
    lower.includes('more than six') ||
    lower.includes('morethan6') ||
    lower.includes('6+ month')
  ) {
    return { label: 'More Than 6 Months', order: 4 };
  }
  if (lower.includes('six month') || lower.includes('6month') || lower.includes('6 month')) {
    return { label: '6 Months', order: 3 };
  }
  if (/\ball\b/i.test(lower.replace(/\.csv$/, '')) || lower.includes('all.csv')) {
    return { label: 'All Time', order: 5 };
  }

  // Fallback: strip leading numbering like "1. " and ".csv"
  const cleaned = fileName
    .replace(/\.csv$/i, '')
    .replace(/^\d+\.\s*/, '')
    .trim();

  return { label: cleaned || fileName, order: 99 };
}

function buildCompaniesFromTree(tree: GitTreeItem[]): CompanyEntry[] {
  const companyMap = new Map<string, TimeframeFile[]>();

  for (const item of tree) {
    if (item.type !== 'blob') continue;
    if (!item.path.toLowerCase().endsWith('.csv')) continue;

    const parts = item.path.split('/');
    if (parts.length < 2) continue;

    const companyName = parts[0];
    const fileName = parts[parts.length - 1];
    const { label, order } = parseTimeframeMeta(fileName);

    const list = companyMap.get(companyName) ?? [];
    list.push({
      id: item.path,
      fileName,
      label,
      order,
      path: item.path,
      size: item.size ?? 0,
    });
    companyMap.set(companyName, list);
  }

  const companies: CompanyEntry[] = [];
  for (const [name, timeframes] of companyMap.entries()) {
    timeframes.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
    companies.push({
      name,
      isPopular: POPULAR_COMPANIES.has(name),
      timeframes,
    });
  }

  companies.sort((a, b) => a.name.localeCompare(b.name));
  return companies;
}

function readCachedTree(): CachedTree | null {
  try {
    const raw = localStorage.getItem(TREE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTree;
    if (!Array.isArray(parsed.companies) || parsed.companies.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedTree(data: CachedTree): void {
  try {
    localStorage.setItem(TREE_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export class GitHubRateLimitError extends Error {
  resetAt: number | null;
  constructor(message: string, resetAt: number | null) {
    super(message);
    this.name = 'GitHubRateLimitError';
    this.resetAt = resetAt;
  }
}

export async function fetchRepoCompanies(forceRefresh = false): Promise<RepoTreeResponse> {
  const cached = readCachedTree();
  const now = Date.now();

  if (!forceRefresh && cached && now - cached.fetchedAt < TREE_TTL_MS) {
    return {
      companies: cached.companies,
      fetchedAt: cached.fetchedAt,
      fromCache: true,
    };
  }

  try {
    const response = await fetch(TREE_API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });

    if (!response.ok) {
      const remaining = response.headers.get('X-RateLimit-Remaining');
      const resetHeader = response.headers.get('X-RateLimit-Reset');
      const resetAt = resetHeader ? Number(resetHeader) * 1000 : null;
      const isRateLimit = response.status === 403 || response.status === 429 || remaining === '0';

      if (cached) {
        return {
          companies: cached.companies,
          fetchedAt: cached.fetchedAt,
          fromCache: true,
          rateLimited: isRateLimit,
          rateLimitReset: resetAt,
        };
      }

      if (isRateLimit) {
        throw new GitHubRateLimitError(
          'GitHub API rate limit exceeded while loading company directories.',
          resetAt
        );
      }

      throw new Error(`GitHub API returned status ${response.status}`);
    }

    const payload = (await response.json()) as { tree?: GitTreeItem[] };
    if (!payload.tree || !Array.isArray(payload.tree)) {
      throw new Error('Unexpected GitHub API tree response format.');
    }

    const companies = buildCompaniesFromTree(payload.tree);
    const fetchedAt = Date.now();
    writeCachedTree({ fetchedAt, companies });

    return {
      companies,
      fetchedAt,
      fromCache: false,
    };
  } catch (err) {
    if (cached) {
      return {
        companies: cached.companies,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        rateLimited: err instanceof GitHubRateLimitError,
        rateLimitReset: err instanceof GitHubRateLimitError ? err.resetAt : null,
      };
    }
    throw err;
  }
}

function readCsvCacheMap(): Record<string, CachedCsvEntry> {
  try {
    const raw = localStorage.getItem(CSV_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedCsvEntry>;
  } catch {
    return {};
  }
}

function writeCsvToCache(path: string, csvText: string): void {
  try {
    const cacheMap = readCsvCacheMap();
    cacheMap[path] = {
      cachedAt: Date.now(),
      csvText,
    };

    // Evict oldest entries if cache grows beyond MAX_CACHED_CSVS
    const entries = Object.entries(cacheMap).sort((a, b) => b[1].cachedAt - a[1].cachedAt);
    const trimmed = Object.fromEntries(entries.slice(0, MAX_CACHED_CSVS));

    try {
      localStorage.setItem(CSV_CACHE_KEY, JSON.stringify(trimmed));
    } catch {
      // If quota exceeded, keep only the 5 most recent CSVs
      const minimal = Object.fromEntries(entries.slice(0, 5));
      try {
        localStorage.setItem(CSV_CACHE_KEY, JSON.stringify(minimal));
      } catch {
        localStorage.removeItem(CSV_CACHE_KEY);
      }
    }
  } catch {
    // Ignore cache write errors
  }
}

export async function fetchCompanyProblems(
  filePath: string,
  forceRefresh = false
): Promise<{ problems: Problem[]; fromCache: boolean }> {
  if (!forceRefresh && memoryCsvCache.has(filePath)) {
    return {
      problems: memoryCsvCache.get(filePath)!,
      fromCache: true,
    };
  }

  if (!forceRefresh) {
    const diskCache = readCsvCacheMap();
    const cached = diskCache[filePath];
    if (cached && Date.now() - cached.cachedAt < TREE_TTL_MS) {
      const problems = parseProblemsCsv(cached.csvText);
      memoryCsvCache.set(filePath, problems);
      return { problems, fromCache: true };
    }
  }

  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const rawUrl = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${BRANCH}/${encodedPath}`;

  const response = await fetch(rawUrl);
  if (!response.ok) {
    // Fallback to stale disk cache if available
    const diskCache = readCsvCacheMap();
    const stale = diskCache[filePath];
    if (stale) {
      const problems = parseProblemsCsv(stale.csvText);
      memoryCsvCache.set(filePath, problems);
      return { problems, fromCache: true };
    }

    if (response.status === 429 || response.status === 403) {
      throw new GitHubRateLimitError('Rate limit exceeded while downloading problem CSV.', null);
    }
    throw new Error(`Failed to fetch CSV (${response.status})`);
  }

  const csvText = await response.text();
  writeCsvToCache(filePath, csvText);

  const problems = parseProblemsCsv(csvText);
  memoryCsvCache.set(filePath, problems);
  return { problems, fromCache: false };
}
