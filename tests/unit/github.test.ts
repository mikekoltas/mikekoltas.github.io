import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fetchRepo, refreshAll, toStableJson, type Deps } from '../../scripts/lib/github';
import type { StatsFile } from '../../src/lib/stats';

// Saved sample replies. These tests never contact GitHub.
const fixture = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, '../fixtures/github', name), 'utf8'));
const okBody = fixture('repo-ok.json');
const NOW = new Date('2026-12-23T06:00:00Z');

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

type Step = Response | Error | ((url: string) => Response);

/** A stand-in for the network: hands back the queued replies for each repo in turn. */
function fakeDeps(script: Record<string, Step[]>, token?: string) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const sleeps: number[] = [];
  const logs: string[] = [];
  const deps: Deps = {
    token,
    now: () => NOW,
    log: (m) => logs.push(m),
    sleep: async (ms) => void sleeps.push(ms),
    fetch: (async (input: string, init: { headers: Record<string, string> }) => {
      calls.push({ url: input, headers: init.headers });
      const repo = input.replace('https://api.github.com/repos/', '');
      const step = script[repo]?.shift();
      if (!step) throw new Error(`Test made an unexpected request for ${repo}`);
      if (step instanceof Error) throw step;
      return typeof step === 'function' ? step(input) : step;
    }) as unknown as typeof fetch,
  };
  return { deps, calls, sleeps, logs };
}

const empty: StatsFile = { updatedAt: null, repos: {} };
const oldStats: StatsFile = {
  updatedAt: '2026-12-22T06:00:00.000Z',
  repos: {
    'knadh/listmonk': {
      fullName: 'knadh/listmonk',
      stars: 111,
      forks: 1,
      pushedAt: '2026-12-01T00:00:00Z',
      license: 'AGPL-3.0',
      archived: false,
      topics: [],
      homepage: null,
      fetchedAt: '2026-12-22T06:00:00.000Z',
    },
  },
};

describe('a normal reply', () => {
  it('keeps only the numbers the site uses', async () => {
    const { deps } = fakeDeps({ 'knadh/listmonk': [reply(200, okBody)] });
    const out = await fetchRepo('knadh/listmonk', deps);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.stats).toMatchObject({
      fullName: 'knadh/listmonk',
      stars: okBody.stargazers_count,
      forks: okBody.forks_count,
      pushedAt: okBody.pushed_at,
      license: okBody.license.spdx_id,
      archived: false,
      fetchedAt: NOW.toISOString(),
    });
    expect(out.stats.renamedTo).toBeUndefined();
  });

  it('saves a dated star count', async () => {
    const { deps } = fakeDeps({ 'knadh/listmonk': [reply(200, okBody)] });
    const { history, stats } = await refreshAll(['knadh/listmonk'], empty, { 'knadh/listmonk': { '2026-12-22': 111 } }, deps);
    expect(history['knadh/listmonk']).toEqual({ '2026-12-22': 111, '2026-12-23': okBody.stargazers_count });
    expect(stats.updatedAt).toBe(NOW.toISOString());
  });

  it('reports an archived repo', async () => {
    const { deps } = fakeDeps({ 'knadh/listmonk': [reply(200, { ...okBody, archived: true })] });
    const { report, stats } = await refreshAll(['knadh/listmonk'], empty, {}, deps);
    expect(report.archived).toEqual(['knadh/listmonk']);
    expect(stats.repos['knadh/listmonk']?.archived).toBe(true);
  });
});

describe('a missing repo', () => {
  it('reports it, does not retry, and keeps the last good numbers', async () => {
    const { deps, calls } = fakeDeps({ 'knadh/listmonk': [reply(404, fixture('not-found.json'))] });
    const { stats, report, history } = await refreshAll(['knadh/listmonk'], oldStats, {}, deps);
    expect(calls).toHaveLength(1);
    expect(report.failed).toEqual([expect.objectContaining({ repo: 'knadh/listmonk', kind: 'missing', keptOldData: true })]);
    expect(stats.repos['knadh/listmonk']).toMatchObject({ stars: 111, lastError: { kind: 'missing' } });
    expect(history).toEqual({});
    expect(stats.updatedAt).toBe(oldStats.updatedAt);
  });

  it('adds nothing when there were no earlier numbers', async () => {
    const { deps } = fakeDeps({ 'ghost/gone': [reply(404, fixture('not-found.json'))] });
    const { stats, report } = await refreshAll(['ghost/gone'], empty, {}, deps);
    expect(stats.repos).toEqual({});
    expect(report.failed[0]).toMatchObject({ keptOldData: false });
  });
});

describe('a renamed repo', () => {
  it('notices that GitHub answered under a new name', async () => {
    const moved = { ...okBody, full_name: 'new-home/listmonk' };
    const { deps } = fakeDeps({ 'knadh/listmonk': [reply(200, moved)] });
    const { stats, report } = await refreshAll(['knadh/listmonk'], empty, {}, deps);
    expect(report.renamed).toEqual([{ repo: 'knadh/listmonk', to: 'new-home/listmonk' }]);
    // Stored under the name our content uses, so the site keeps working until the entry is updated.
    expect(stats.repos['knadh/listmonk']).toMatchObject({ renamedTo: 'new-home/listmonk', stars: okBody.stargazers_count });
  });

  it('does not treat a change of upper or lower case as a rename', async () => {
    const { deps } = fakeDeps({ 'Knadh/Listmonk': [reply(200, okBody)] });
    const out = await fetchRepo('Knadh/Listmonk', deps);
    expect(out.ok && out.stats.renamedTo).toBeUndefined();
  });
});

describe('rate limits', () => {
  const limited = (resetInSeconds: number) =>
    reply(403, fixture('rate-limit.json'), {
      'x-ratelimit-remaining': '0',
      'x-ratelimit-reset': String(Math.floor(NOW.getTime() / 1000) + resetInSeconds),
    });

  it('waits and tries again when the limit clears soon', async () => {
    const { deps, sleeps } = fakeDeps({ 'knadh/listmonk': [limited(10), reply(200, okBody)] });
    const out = await fetchRepo('knadh/listmonk', deps);
    expect(out.ok).toBe(true);
    expect(sleeps).toEqual([11_000]);
  });

  it('honours a retry-after header', async () => {
    const { deps, sleeps } = fakeDeps({
      'knadh/listmonk': [reply(429, {}, { 'retry-after': '5' }), reply(200, okBody)],
    });
    expect((await fetchRepo('knadh/listmonk', deps)).ok).toBe(true);
    expect(sleeps).toEqual([5000]);
  });

  it('stops asking for the rest of the run when the wait is long, and keeps old numbers', async () => {
    const { deps, calls, sleeps } = fakeDeps({ 'aaa/first': [limited(3000)] });
    const { stats, report } = await refreshAll(['knadh/listmonk', 'aaa/first'], oldStats, {}, deps);
    expect(calls.map((c) => c.url)).toEqual(['https://api.github.com/repos/aaa/first']);
    expect(sleeps).toEqual([]);
    expect(report.failed.map((f) => [f.repo, f.kind])).toEqual([
      ['aaa/first', 'rate-limit'],
      ['knadh/listmonk', 'rate-limit'],
    ]);
    expect(stats.repos['knadh/listmonk']).toMatchObject({ stars: 111, lastError: { kind: 'rate-limit' } });
  });
});

describe('temporary failures', () => {
  it('retries a network failure and succeeds', async () => {
    const { deps, sleeps } = fakeDeps({ 'knadh/listmonk': [new Error('socket hang up'), reply(200, okBody)] });
    expect((await fetchRepo('knadh/listmonk', deps)).ok).toBe(true);
    expect(sleeps).toEqual([1000]);
  });

  it('gives up after three network failures and keeps the last good numbers', async () => {
    const down = () => new Error('getaddrinfo ENOTFOUND api.github.com');
    const { deps, calls } = fakeDeps({ 'knadh/listmonk': [down(), down(), down()] });
    const { stats, report } = await refreshAll(['knadh/listmonk'], oldStats, {}, deps);
    expect(calls).toHaveLength(3);
    expect(report.failed[0]).toMatchObject({ kind: 'network', keptOldData: true });
    expect(stats.repos['knadh/listmonk']).toMatchObject({ stars: 111, lastError: { kind: 'network' } });
  });

  it('retries a server error', async () => {
    const { deps } = fakeDeps({ 'knadh/listmonk': [reply(502, {}), reply(200, okBody)] });
    expect((await fetchRepo('knadh/listmonk', deps)).ok).toBe(true);
  });

  it('one repo failing does not stop the others', async () => {
    const { deps } = fakeDeps({
      'aaa/gone': [reply(404, fixture('not-found.json'))],
      'knadh/listmonk': [reply(200, okBody)],
    });
    const { report } = await refreshAll(['knadh/listmonk', 'aaa/gone'], empty, {}, deps);
    expect(report.succeeded).toEqual(['knadh/listmonk']);
    expect(report.failed.map((f) => f.repo)).toEqual(['aaa/gone']);
  });

  it('clears an old error once a fetch works again', async () => {
    const withError: StatsFile = structuredClone(oldStats);
    withError.repos['knadh/listmonk']!.lastError = { kind: 'network', message: 'x', at: 'y' };
    const { deps } = fakeDeps({ 'knadh/listmonk': [reply(200, okBody)] });
    const { stats } = await refreshAll(['knadh/listmonk'], withError, {}, deps);
    expect(stats.repos['knadh/listmonk']?.lastError).toBeUndefined();
  });
});

describe('the token', () => {
  it('is sent to GitHub but never written to the log or the saved data', async () => {
    const secret = 'github_pat_TESTONLY_not_a_real_token';
    const { deps, calls, logs } = fakeDeps(
      { 'knadh/listmonk': [reply(200, okBody)], 'aaa/gone': [reply(404, {})] },
      secret,
    );
    const result = await refreshAll(['knadh/listmonk', 'aaa/gone'], empty, {}, deps);
    expect(calls[0]?.headers.Authorization).toBe(`Bearer ${secret}`);
    expect(logs.join('\n')).not.toContain(secret);
    expect(toStableJson(result)).not.toContain(secret);
  });

  it('sends no Authorization header when there is no token', async () => {
    const { deps, calls } = fakeDeps({ 'knadh/listmonk': [reply(200, okBody)] });
    await fetchRepo('knadh/listmonk', deps);
    expect(calls[0]?.headers.Authorization).toBeUndefined();
  });
});
