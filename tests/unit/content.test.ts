import { describe, expect, it } from 'vitest';
import { REPOS_DIR, USE_CASES_DIR, readYamlDir } from '../../scripts/lib/content-files';
import { crossCheck, repoSchema, useCaseSchema, type RepoEntry, type UseCaseEntry } from '../../src/lib/schemas';
import { draftsAllowed, isVisible } from '../../src/lib/visibility';
import { isPossiblyInactive, formatStars, slugify } from '../../src/lib/format';
import { starGrowth } from '../../src/lib/stats';

const repoFiles = readYamlDir(REPOS_DIR);
const useCaseFiles = readYamlDir(USE_CASES_DIR);

const goodRepo = {
  repo: 'owner/tool',
  slug: 'tool',
  name: 'Tool',
  summary: 'Does a thing.',
  description: 'Longer text.',
  useCases: ['send-newsletters'],
  goodFor: ['a'],
  skipIf: ['b'],
  catch: 'c',
  setupLevel: 'easy',
  setupNotes: 'd',
  costNotes: 'e',
  platforms: ['web'],
  replaces: [{ name: 'Paid Thing' }],
  licenseSummary: 'f',
  isOpenSource: true,
  commercialUse: 'yes',
  firstStep: { label: 'Go', url: 'https://example.org/start' },
  sources: ['https://example.org/docs'],
  lastChecked: '2026-12-23',
  status: 'draft',
};

describe('every content file follows the rules', () => {
  it.each(repoFiles)('repos/$file.yaml', ({ data }) => {
    const result = repoSchema.safeParse(data);
    expect(result.error?.issues ?? []).toEqual([]);
  });
  it.each(useCaseFiles)('use-cases/$file.yaml', ({ data }) => {
    const result = useCaseSchema.safeParse(data);
    expect(result.error?.issues ?? []).toEqual([]);
  });
  it('files agree with each other (use cases exist, start-here picks exist, no duplicates)', () => {
    const repos = repoFiles.map((f) => ({ file: f.file, data: repoSchema.parse(f.data) }));
    const useCases = useCaseFiles.map((f) => ({ file: f.file, data: useCaseSchema.parse(f.data) }));
    expect(crossCheck(repos, useCases)).toEqual([]);
  });
});

describe('the schema catches mistakes', () => {
  const bad = (change: Record<string, unknown>) => repoSchema.safeParse({ ...goodRepo, ...change }).success;
  it('accepts a correct entry', () => expect(repoSchema.safeParse(goodRepo).success).toBe(true));
  it('rejects a summary over 140 characters', () => expect(bad({ summary: 'x'.repeat(141) })).toBe(false));
  it('rejects an unknown setup level', () => expect(bad({ setupLevel: 'hard' })).toBe(false));
  it('rejects a repo not written as owner/name', () => expect(bad({ repo: 'https://github.com/a/b' })).toBe(false));
  it('rejects a first step that is not https', () => expect(bad({ firstStep: { label: 'Go', url: 'http://a.org' } })).toBe(false));
  it('rejects an entry with no sources', () => expect(bad({ sources: [] })).toBe(false));
  it('rejects an entry with no use case', () => expect(bad({ useCases: [] })).toBe(false));
  it('rejects a misspelt field name', () => expect(bad({ sumary: 'oops' })).toBe(false));
  it('rejects a missing status', () => expect(bad({ status: undefined })).toBe(false));

  it('spots problems across files', () => {
    const repo = repoSchema.parse(goodRepo) as RepoEntry;
    const useCase: UseCaseEntry = {
      slug: 'send-newsletters', title: 't', intro: 'i', howToChoose: 'h', startHere: 'nope', startHereReason: 'r', order: 1,
    };
    const problems = crossCheck(
      [{ file: 'tool', data: repo }, { file: 'other', data: { ...repo, useCases: ['missing-case'] } }],
      [{ file: 'send-newsletters', data: useCase }],
    );
    expect(problems.join('\n')).toMatch(/file name must match/);
    expect(problems.join('\n')).toMatch(/already listed/);
    expect(problems.join('\n')).toMatch(/"missing-case" does not exist/);
    expect(problems.join('\n')).toMatch(/startHere "nope" is not a repo/);
  });
});

describe('drafts', () => {
  it('are hidden in a production build', () => {
    const allow = draftsAllowed({ dev: false, previewDrafts: undefined });
    expect(isVisible('draft', allow)).toBe(false);
    expect(isVisible('published', allow)).toBe(true);
  });
  it('show while developing locally', () => {
    expect(isVisible('draft', draftsAllowed({ dev: true }))).toBe(true);
  });
  it('show in a build only when PREVIEW_DRAFTS is exactly "1"', () => {
    expect(draftsAllowed({ dev: false, previewDrafts: '1' })).toBe(true);
    expect(draftsAllowed({ dev: false, previewDrafts: 'true' })).toBe(false);
    expect(draftsAllowed({ dev: false, previewDrafts: '' })).toBe(false);
  });
});

describe('small helpers', () => {
  it('flags no push for 12 months as possibly inactive', () => {
    const now = new Date('2026-12-23T00:00:00Z');
    expect(isPossiblyInactive('2025-12-23T00:00:00Z', now)).toBe(true);
    expect(isPossiblyInactive('2025-12-24T00:00:00Z', now)).toBe(false);
    expect(isPossiblyInactive(null, now)).toBe(false);
  });
  it('shows star growth only with 30 days of real history', () => {
    expect(starGrowth(undefined)).toBeNull();
    expect(starGrowth({ '2026-12-01': 10 })).toBeNull();
    expect(starGrowth({ '2026-12-01': 10, '2026-12-30': 50 })).toBeNull();
    expect(starGrowth({ '2026-12-01': 10, '2026-12-15': 20, '2026-12-31': 50 })).toEqual({ gained: 40, days: 30, since: '2026-12-01' });
  });
  it('shortens star counts without overstating', () => {
    expect(formatStars(950)).toBe('950');
    expect(formatStars(24822)).toBe('24.8k');
    expect(formatStars(56000)).toBe('56k');
    expect(formatStars(123999)).toBe('123k');
  });
  it('makes web-safe names', () => {
    expect(slugify('Kit (ConvertKit)')).toBe('kit-convertkit');
  });
});
