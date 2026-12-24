import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { findBrokenLinks, findLeakedDrafts, internalLinks } from '../../scripts/lib/check-site';
import { REPO_PATTERN, repoTemplate, slugFromRepo } from '../../scripts/lib/new-repo';
import { reviewList } from '../../scripts/lib/review';
import { crossCheck, repoSchema } from '../../src/lib/schemas';
import { breadcrumbData, listData, toJsonLd, toolData } from '../../src/lib/seo';
import type { StatsFile } from '../../src/lib/stats';

function site(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'site-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

describe('new entry starter file', () => {
  it('turns a repo name into a file name', () => {
    expect(slugFromRepo('knadh/listmonk')).toBe('listmonk');
    expect(slugFromRepo('dgtlmoon/changedetection.io')).toBe('changedetection-io');
    expect(slugFromRepo('Owner/My_Repo.Name')).toBe('my-repo-name');
  });

  it('accepts owner/name and rejects anything else', () => {
    expect(REPO_PATTERN.test('knadh/listmonk')).toBe(true);
    expect(REPO_PATTERN.test('listmonk')).toBe(false);
    expect(REPO_PATTERN.test('a/b/c')).toBe(false);
  });

  it('is a valid draft, so the site keeps working before it is filled in', () => {
    const data = parse(repoTemplate('some-owner/some-tool', 'some-tool', 'send-newsletters', '2026-01-02'));
    const result = repoSchema.safeParse(data);
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
    expect(data.status).toBe('draft');
    expect(data.commercialUse).toBe('check');
    expect(data.setupLevel).toBe('technical');
  });

  it('cannot be published while it still has TODO lines', () => {
    const data = repoSchema.parse(parse(repoTemplate('o/some-tool', 'some-tool', 'send-newsletters', '2026-01-02')));
    const useCases = [
      {
        file: 'send-newsletters',
        data: { slug: 'send-newsletters', title: 't', intro: 'i', howToChoose: 'h', startHere: 'some-tool', startHereReason: 'r', order: 1 },
      },
    ];
    expect(crossCheck([{ file: 'some-tool', data }], useCases)).toEqual([]);
    const problems = crossCheck([{ file: 'some-tool', data: { ...data, status: 'published' } }], useCases);
    expect(problems.join(' ')).toContain('TODO');
  });
});

describe('review list', () => {
  const now = new Date('2026-12-23T00:00:00Z');
  const github = (over: object = {}) => ({
    fullName: 'o/n', stars: 1, forks: 0, pushedAt: '2026-12-01T00:00:00Z', license: 'MIT', archived: false,
    topics: [], homepage: null, fetchedAt: '2026-12-23T00:00:00Z', ...over,
  });
  const stats = (over: object = {}): StatsFile => ({ updatedAt: null, repos: { 'o/n': github(over) } }) as StatsFile;
  const entry = (over: object = {}) => ({
    file: 'n',
    data: { repo: 'O/N', slug: 'n', status: 'published', lastChecked: '2026-12-01', ...over },
  });

  it('says nothing about a healthy published entry', () => {
    expect(reviewList([entry()], stats(), now)).toEqual([]);
  });
  it('lists drafts', () => {
    expect(reviewList([entry({ status: 'draft' })], stats(), now)[0]!.reasons[0]).toContain('Draft');
  });
  it('flags a repo with no code changes for 12 months', () => {
    const reasons = reviewList([entry()], stats({ pushedAt: '2025-12-01T00:00:00Z' }), now)[0]!.reasons;
    expect(reasons.join(' ')).toContain('Possibly inactive');
  });
  it('flags archived, renamed and failed repos', () => {
    const reasons = reviewList(
      [entry()],
      stats({ archived: true, renamedTo: 'new/name', lastError: { kind: 'missing', message: 'gone', at: 'x' } }),
      now,
    )[0]!.reasons.join(' ');
    expect(reasons).toContain('Archived');
    expect(reasons).toContain('new/name');
    expect(reasons).toContain('gone');
  });
  it('flags entries with no GitHub data and facts not checked for six months', () => {
    expect(reviewList([entry()], { updatedAt: null, repos: {} }, now)[0]!.reasons[0]).toContain('No GitHub data');
    expect(reviewList([entry({ lastChecked: '2026-01-01' })], stats(), now)[0]!.reasons[0]).toContain('last checked');
  });
});

describe('built site checks', () => {
  it('finds internal links and ignores outside ones', () => {
    const html = '<a href="/use/x/">a</a> <a href="https://example.org/">b</a> <a href="//cdn.example/x.js">c</a> <img src="/og.png"> <a href="/">home</a>';
    expect(internalLinks(html).sort()).toEqual(['/', '/og.png', '/use/x/']);
  });

  it('reports a link to a page that does not exist', () => {
    const dist = site({
      'index.html': '<a href="/good/">ok</a> <a href="/missing/">bad</a> <a href="/good/?sort=setup#top">ok</a> <link href="/a.css">',
      'good/index.html': '<a href="/">home</a>',
      'a.css': '',
    });
    expect(findBrokenLinks(dist)).toEqual(['index.html links to /missing/, which does not exist']);
  });

  it('reports a draft that leaked into a public build', () => {
    const clean = site({ 'index.html': '<a href="/tools/public-tool/">Public</a>', 'sitemap-0.xml': '<loc>https://x/tools/public-tool/</loc>' });
    expect(findLeakedDrafts(clean, [{ slug: 'secret-tool', name: 'Secret' }])).toEqual([]);

    const leaky = site({
      'index.html': '<a href="/tools/secret-tool/">x</a>',
      'search/index.html': '<h3>Secret</h3>',
      'sitemap-0.xml': '<loc>https://x/tools/secret-tool/</loc>',
      'tools/secret-tool/index.html': 'page',
    });
    const problems = findLeakedDrafts(leaky, [{ slug: 'secret-tool', name: 'Secret' }]).join('\n');
    expect(problems).toContain('has a public page');
    expect(problems).toContain('index.html');
    expect(problems).toContain('sitemap-0.xml');
    expect(problems).toContain('named in search/index.html');
  });
});

describe('structured data', () => {
  it('numbers a ranked list from 1 with full addresses', () => {
    const data = listData('Send newsletters', [{ name: 'A', url: '/tools/a/' }, { name: 'B', url: '/tools/b/' }]);
    expect(data.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(data.itemListElement[0]!.url).toMatch(/^https:\/\/.+\/tools\/a\/$/);
  });
  it('builds a breadcrumb trail', () => {
    expect(breadcrumbData([{ name: 'Home', url: '/' }, { name: 'X', url: '/use/x/' }]).itemListElement).toHaveLength(2);
  });
  it('never includes rating or review markup', () => {
    const text = JSON.stringify(
      toolData({ name: 'A', summary: 's', url: '/tools/a/', githubUrl: 'https://github.com/o/a', platforms: ['mac', 'web'] }),
    );
    expect(text).not.toMatch(/aggregateRating|"ratingValue"|review/i);
    expect(text).toContain('Mac');
  });
  it('cannot break out of its script tag', () => {
    expect(toJsonLd({ name: '</script><script>alert(1)' })).not.toContain('</script>');
  });
});
