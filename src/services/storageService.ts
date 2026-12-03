import type { UserProgress } from '../types';

const PROGRESS_STORAGE_KEY = 'leetprep_user_progress_v1';
const THEME_STORAGE_KEY = 'leetprep_theme_v1';

export const DEFAULT_PROGRESS: UserProgress = {
  version: 1,
  solved: {},
  bookmarked: {},
  notes: {},
};

export function loadUserProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      version: 1,
      solved: parsed.solved && typeof parsed.solved === 'object' ? parsed.solved : {},
      bookmarked:
        parsed.bookmarked && typeof parsed.bookmarked === 'object' ? parsed.bookmarked : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      lastCompany: typeof parsed.lastCompany === 'string' ? parsed.lastCompany : undefined,
      lastTimeframe: typeof parsed.lastTimeframe === 'string' ? parsed.lastTimeframe : undefined,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveUserProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadThemePreference(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore
  }
  return 'dark';
}

export function saveThemePreference(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}

export function exportProgressJson(progress: UserProgress): string {
  const payload = {
    app: 'LeetPrep',
    exportedAt: new Date().toISOString(),
    version: 1,
    solved: progress.solved,
    bookmarked: progress.bookmarked,
    notes: progress.notes,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedProgress(rawJson: string): UserProgress {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure.');
  }

  const solved: Record<string, string> = {};
  if (parsed.solved && typeof parsed.solved === 'object') {
    for (const [k, v] of Object.entries(parsed.solved as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim()) {
        solved[k] = typeof v === 'string' ? v : new Date().toISOString();
      }
    }
  }

  const bookmarked: Record<string, string> = {};
  if (parsed.bookmarked && typeof parsed.bookmarked === 'object') {
    for (const [k, v] of Object.entries(parsed.bookmarked as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim()) {
        bookmarked[k] = typeof v === 'string' ? v : new Date().toISOString();
      }
    }
  }

  const notes: UserProgress['notes'] = {};
  if (parsed.notes && typeof parsed.notes === 'object') {
    for (const [k, v] of Object.entries(parsed.notes as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim() && v && typeof v === 'object') {
        const noteObj = v as Record<string, unknown>;
        if (typeof noteObj.text === 'string' && noteObj.text.trim()) {
          notes[k] = {
            text: noteObj.text,
            updatedAt:
              typeof noteObj.updatedAt === 'string'
                ? noteObj.updatedAt
                : new Date().toISOString(),
          };
        }
      } else if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
        notes[k] = {
          text: v,
          updatedAt: new Date().toISOString(),
        };
      }
    }
  }

  return {
    version: 1,
    solved,
    bookmarked,
    notes,
  };
}

export function mergeUserProgress(current: UserProgress, incoming: UserProgress): UserProgress {
  const mergedNotes = { ...current.notes };
  for (const [key, note] of Object.entries(incoming.notes)) {
    const existing = mergedNotes[key];
    if (!existing || note.updatedAt > existing.updatedAt) {
      mergedNotes[key] = note;
    }
  }

  return {
    ...current,
    solved: { ...current.solved, ...incoming.solved },
    bookmarked: { ...current.bookmarked, ...incoming.bookmarked },
    notes: mergedNotes,
  };
}
