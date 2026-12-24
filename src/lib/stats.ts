/** The shape of the fetched GitHub data. Only scripts/fetch-github.ts writes these files. */
export interface RepoStats {
  fullName: string;
  stars: number;
  forks: number;
  pushedAt: string;
  license: string | null;
  archived: boolean;
  topics: string[];
  homepage: string | null;
  fetchedAt: string;
  /** Set when GitHub answered under a different owner/name than the one we asked for. */
  renamedTo?: string;
  /** Set when the latest fetch failed and the numbers above are from an earlier run. */
  lastError?: { kind: 'missing' | 'rate-limit' | 'network' | 'server'; message: string; at: string };
}

export interface StatsFile {
  /** When the fetch script last finished. */
  updatedAt: string | null;
  repos: Record<string, RepoStats>;
}

/** owner/name -> { "2026-12-23": 24822, ... } */
export type StarHistory = Record<string, Record<string, number>>;

export const MIN_GROWTH_DAYS = 30;

/**
 * Star growth, from real saved counts only. Returns null until there are
 * at least 30 days between the first and last saved count. Never estimated.
 */
export function starGrowth(
  history: Record<string, number> | undefined,
): { gained: number; days: number; since: string } | null {
  if (!history) return null;
  const dates = Object.keys(history).sort();
  if (dates.length < 2) return null;
  const first = dates[0]!;
  const last = dates[dates.length - 1]!;
  const days = Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000);
  if (days < MIN_GROWTH_DAYS) return null;
  return { gained: history[last]! - history[first]!, days, since: first };
}

export const statsKey = (repo: string) => repo.toLowerCase();
