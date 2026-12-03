import type { Difficulty, Problem } from '../types';

/**
 * RFC-4180 compliant CSV parser that handles quoted fields, escaped quotes (""),
 * embedded commas/newlines, and CRLF/LF line endings without external dependencies.
 */
function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM if present
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (clean[i + 1] === '\n') {
          i++;
        }
        row.push(field);
        if (row.some((cell) => cell.trim() !== '')) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        if (row.some((cell) => cell.trim() !== '')) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== '')) {
      rows.push(row);
    }
  }

  return rows;
}

function normalizeDifficulty(raw: string): Difficulty {
  const val = raw.trim().toLowerCase();
  if (val.startsWith('e')) return 'Easy';
  if (val.startsWith('h')) return 'Hard';
  return 'Medium';
}

export function extractProblemKey(url: string, title: string): string {
  const match = url.match(/leetcode\.com\/problems\/([^/?#]+)/i);
  if (match && match[1]) {
    return match[1].toLowerCase().trim();
  }
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildLeetCodeUrl(rawUrl: string, title: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const slug = extractProblemKey('', title);
  return `https://leetcode.com/problems/${slug}/`;
}

function parseNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/%/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function normalizeAcceptanceRate(raw: string | undefined): number | null {
  if (!raw) return null;
  const hasPercent = raw.includes('%');
  const num = parseNumber(raw);
  if (num === null) return null;

  let normalized = num;
  if (!hasPercent) {
    // liquidslr/leetcode-company-wise-problems stores values like 0.0058036 for 58.0%
    if (num > 0 && num <= 0.015) {
      normalized = num * 10000;
    } else if (num > 0.015 && num <= 1) {
      normalized = num * 100;
    }
  }

  return Math.min(100, Math.max(0, Math.round(normalized * 10) / 10));
}

export function parseProblemsCsv(csvText: string): Problem[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());

  const findCol = (candidates: string[]): number => {
    for (const candidate of candidates) {
      const idx = headers.findIndex((h) => h === candidate || h.includes(candidate));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const titleIdx = findCol(['title', 'problem', 'name', 'question']);
  const urlIdx = findCol(['link', 'url', 'leetcode']);
  const diffIdx = findCol(['difficulty', 'level']);
  const freqIdx = findCol(['frequency', 'freq']);
  const acceptIdx = findCol(['acceptance rate', 'acceptance', 'ac rate', 'accept']);
  const topicsIdx = findCol(['topics', 'topic', 'tags', 'tag', 'category']);
  const idIdx = findCol(['id', '#', 'number']);

  if (titleIdx === -1) {
    return [];
  }

  const rawFreqs: (number | null)[] = [];
  const parsedRows: {
    id?: string;
    title: string;
    url: string;
    difficulty: Difficulty;
    freq: number | null;
    freqHasPercent: boolean;
    acceptanceRate: number | null;
    topics: string[];
  }[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const title = (cols[titleIdx] ?? '').trim();
    if (!title) continue;

    const rawUrl = urlIdx !== -1 ? (cols[urlIdx] ?? '') : '';
    const url = buildLeetCodeUrl(rawUrl, title);
    const difficulty = diffIdx !== -1 ? normalizeDifficulty(cols[diffIdx] ?? '') : 'Medium';
    const rawFreqStr = freqIdx !== -1 ? (cols[freqIdx] ?? '') : '';
    const freq = parseNumber(rawFreqStr);
    const acceptanceRate = acceptIdx !== -1 ? normalizeAcceptanceRate(cols[acceptIdx]) : null;
    const rawTopics = topicsIdx !== -1 ? (cols[topicsIdx] ?? '') : '';
    const topics = rawTopics
      .split(/[,;|]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const id = idIdx !== -1 ? (cols[idIdx] ?? '').trim() || undefined : undefined;

    rawFreqs.push(freq);
    parsedRows.push({
      id,
      title,
      url,
      difficulty,
      freq,
      freqHasPercent: rawFreqStr.includes('%'),
      acceptanceRate,
      topics,
    });
  }

  // If all non-null frequencies are <= 1.0 and none had '%', scale 0..1 -> 0..100
  const nonZeroFreqs = rawFreqs.filter((f): f is number => f !== null && f > 0);
  const needsScale =
    nonZeroFreqs.length > 0 &&
    nonZeroFreqs.every((f) => f <= 1) &&
    parsedRows.every((r) => !r.freqHasPercent);

  const seenKeys = new Set<string>();
  const problems: Problem[] = [];

  for (const item of parsedRows) {
    const key = extractProblemKey(item.url, item.title);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    let frequency = item.freq;
    if (frequency !== null) {
      if (needsScale) {
        frequency = frequency * 100;
      }
      frequency = Math.min(100, Math.max(0, Math.round(frequency * 10) / 10));
    }

    problems.push({
      key,
      id: item.id,
      title: item.title,
      url: item.url,
      difficulty: item.difficulty,
      frequency,
      acceptanceRate: item.acceptanceRate,
      topics: item.topics,
    });
  }

  return problems;
}
