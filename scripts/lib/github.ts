/**
 * Fetches public numbers for each listed repo from the official GitHub API.
 * Everything that touches the outside world (network, clock, waiting) is
 * passed in, so the tests can run it against saved sample responses.
 */
import { statsKey, type RepoStats, type StarHistory, type StatsFile } from '../../src/lib/stats';

export interface Deps {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
  log: (message: string) => void;
  /** Optional GitHub token. It is only ever sent to api.github.com and is never logged. */
  token?: string | undefined;
}

export type FailureKind = 'missing' | 'rate-limit' | 'network' | 'server';

export type Outcome =
  | { ok: true; stats: RepoStats }
  | { ok: false; kind: FailureKind; message: string; resetAt?: Date };

export interface Report {
  succeeded: string[];
  failed: { repo: string; kind: FailureKind; message: string; keptOldData: boolean }[];
  renamed: { repo: string; to: string }[];
  archived: string[];
}

const MAX_ATTEMPTS = 3;
/** Longest we will sit and wait for a rate limit to clear before giving up for this run. */
const MAX_WAIT_MS = 60_000;

export async function fetchRepo(repo: string, deps: Deps): Promise<Outcome> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'open-tools-directory',
  };
  if (deps.token) headers.Authorization = `Bearer ${deps.token}`;

  let last: Outcome = { ok: false, kind: 'network', message: 'No attempt was made' };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const backoff = () => deps.sleep(1000 * 2 ** (attempt - 1));
    let res: Response;
    try {
      res = await deps.fetch(`https://api.github.com/repos/${repo}`, { headers });
    } catch (error) {
      last = { ok: false, kind: 'network', message: `Could not reach GitHub (${(error as Error).message})` };
      if (attempt < MAX_ATTEMPTS) await backoff();
      continue;
    }

    if (res.status === 200) {
      const body = (await res.json()) as Record<string, any>;
      const stats: RepoStats = {
        fullName: body.full_name,
        stars: body.stargazers_count,
        forks: body.forks_count,
        pushedAt: body.pushed_at,
        license: body.license?.spdx_id ?? null,
        archived: Boolean(body.archived),
        topics: Array.isArray(body.topics) ? body.topics : [],
        homepage: body.homepage || null,
        fetchedAt: deps.now().toISOString(),
      };
      if (typeof stats.fullName !== 'string' || typeof stats.stars !== 'number' || typeof stats.pushedAt !== 'string') {
        return { ok: false, kind: 'server', message: 'GitHub sent a reply that is missing expected fields' };
      }
      if (stats.fullName.toLowerCase() !== repo.toLowerCase()) stats.renamedTo = stats.fullName;
      return { ok: true, stats };
    }

    if (res.status === 404 || res.status === 410 || res.status === 451) {
      return { ok: false, kind: 'missing', message: `GitHub says this repo does not exist (HTTP ${res.status})` };
    }

    const retryAfter = Number(res.headers.get('retry-after'));
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const rateLimited = res.status === 429 || (res.status === 403 && (remaining === '0' || retryAfter > 0));

    if (rateLimited) {
      const waitMs = retryAfter > 0 ? retryAfter * 1000 : Math.max(0, reset * 1000 - deps.now().getTime()) + 1000;
      const resetAt = new Date(deps.now().getTime() + waitMs);
      last = {
        ok: false,
        kind: 'rate-limit',
        message: `GitHub's request limit was reached. It resets at ${resetAt.toISOString()}`,
        resetAt,
      };
      if (waitMs > MAX_WAIT_MS || attempt === MAX_ATTEMPTS) return last;
      deps.log(`  Request limit reached. Waiting ${Math.ceil(waitMs / 1000)}s, then trying again.`);
      await deps.sleep(waitMs);
      continue;
    }

    last = { ok: false, kind: 'server', message: `GitHub replied with HTTP ${res.status}` };
    if (res.status >= 500 && attempt < MAX_ATTEMPTS) {
      await backoff();
      continue;
    }
    return last;
  }
  return last;
}

/**
 * Refreshes every listed repo. A repo whose fetch fails keeps its last good
 * numbers, marked with what went wrong. Nothing is ever made up.
 */
export async function refreshAll(
  repos: string[],
  previous: StatsFile,
  previousHistory: StarHistory,
  deps: Deps,
): Promise<{ stats: StatsFile; history: StarHistory; report: Report }> {
  const report: Report = { succeeded: [], failed: [], renamed: [], archived: [] };
  const next: StatsFile = { updatedAt: previous.updatedAt, repos: {} };
  const history: StarHistory = structuredClone(previousHistory);
  const today = deps.now().toISOString().slice(0, 10);
  let stopped: Extract<Outcome, { ok: false }> | null = null;

  for (const repo of [...repos].sort((a, b) => a.localeCompare(b))) {
    const key = statsKey(repo);
    const old = previous.repos[key];
    const outcome: Outcome = stopped
      ? { ok: false, kind: stopped.kind, message: `Skipped. ${stopped.message}` }
      : await fetchRepo(repo, deps);

    if (outcome.ok) {
      next.repos[key] = outcome.stats;
      (history[key] ??= {})[today] = outcome.stats.stars;
      report.succeeded.push(repo);
      if (outcome.stats.renamedTo) report.renamed.push({ repo, to: outcome.stats.renamedTo });
      if (outcome.stats.archived) report.archived.push(repo);
      deps.log(`ok    ${repo}  ${outcome.stats.stars} stars`);
      continue;
    }

    // Once the limit is hit there is no point asking again in this run.
    if (outcome.kind === 'rate-limit' && !stopped) stopped = outcome;
    if (old) {
      next.repos[key] = { ...old, lastError: { kind: outcome.kind, message: outcome.message, at: deps.now().toISOString() } };
    }
    report.failed.push({ repo, kind: outcome.kind, message: outcome.message, keptOldData: Boolean(old) });
    deps.log(`FAIL  ${repo}  ${outcome.message}${old ? ' (kept the last good numbers)' : ' (no earlier numbers to keep)'}`);
  }

  if (report.succeeded.length > 0) next.updatedAt = deps.now().toISOString();
  return { stats: next, history, report };
}

/** Sorted keys and a final newline, so each day's change is a small, readable diff. */
export function toStableJson(value: unknown): string {
  const sortKeys = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sortKeys)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
              .map(([k, val]) => [k, sortKeys(val)]),
          )
        : v;
  return `${JSON.stringify(sortKeys(value), null, 2)}\n`;
}
