const STORAGE_KEY = "kosmc_continue_watching_v1";
const MAX_ITEMS = 10;

export interface ContinueWatchingEntry {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  creatorName: string;
  categoryName: string | null;
  durationSeconds: number;
  currentTime: number;
  updatedAt: number;
}

export function getContinueWatching(): ContinueWatchingEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ContinueWatchingEntry =>
          item &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.currentTime === "number" &&
          typeof item.durationSeconds === "number" &&
          item.durationSeconds > 0
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function saveWatchProgress(entry: Omit<ContinueWatchingEntry, "updatedAt">): void {
  if (typeof window === "undefined") return;
  if (!entry.durationSeconds || entry.durationSeconds <= 0) return;

  const progressRatio = entry.currentTime / entry.durationSeconds;

  try {
    const existing = getContinueWatching().filter((item) => item.id !== entry.id);

    // If finished (>= 95%), remove from Continue Watching cleanly
    if (progressRatio >= 0.95) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
      return;
    }

    // Ignore accidental instant clicks (< 3 seconds watched)
    if (entry.currentTime < 3) return;

    const next: ContinueWatchingEntry[] = [
      {
        ...entry,
        updatedAt: Date.now(),
      },
      ...existing,
    ].slice(0, MAX_ITEMS);

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function removeContinueWatching(videoId: string): ContinueWatchingEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const next = getContinueWatching().filter((item) => item.id !== videoId);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
