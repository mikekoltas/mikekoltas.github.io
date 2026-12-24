import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIEW,
  applyView,
  isDefaultView,
  parseView,
  serializeView,
  sortTools,
  type ListView,
  type Rankable,
} from '../../src/lib/ranking';

const tool = (name: string, over: Partial<Rankable> = {}): Rankable => ({
  name,
  stars: 100,
  pushedAt: '2026-01-01T00:00:00Z',
  setupLevel: 'medium',
  commercialUse: 'yes',
  platforms: ['web'],
  ...over,
});
const names = (list: Rankable[]) => list.map((t) => t.name);
const view = (over: Partial<ListView>): ListView => ({ ...DEFAULT_VIEW, ...over });

describe('sorting by stars', () => {
  it('puts the most stars first', () => {
    const list = [tool('Low', { stars: 5 }), tool('High', { stars: 900 }), tool('Mid', { stars: 50 })];
    expect(names(sortTools(list))).toEqual(['High', 'Mid', 'Low']);
  });

  it('breaks ties by name, A to Z, ignoring upper and lower case', () => {
    const list = [tool('zebra'), tool('Apple'), tool('mango'), tool('Banana')];
    expect(names(sortTools(list))).toEqual(['Apple', 'Banana', 'mango', 'zebra']);
  });

  it('gives the same order whatever order the input was in', () => {
    const a = [tool('B'), tool('A'), tool('C', { stars: 7 })];
    expect(names(sortTools(a))).toEqual(names(sortTools([...a].reverse())));
  });

  it('puts tools with no star count last', () => {
    const list = [tool('Unknown', { stars: null }), tool('Zero', { stars: 0 }), tool('Some', { stars: 3 })];
    expect(names(sortTools(list))).toEqual(['Some', 'Zero', 'Unknown']);
  });

  it('does not change the list it was given', () => {
    const list = [tool('B', { stars: 1 }), tool('A', { stars: 2 })];
    sortTools(list);
    expect(names(list)).toEqual(['B', 'A']);
  });
});

describe('other sort orders', () => {
  it('sorts by most recently updated, then stars', () => {
    const list = [
      tool('Old', { pushedAt: '2024-05-01T00:00:00Z', stars: 999 }),
      tool('New', { pushedAt: '2026-12-01T00:00:00Z', stars: 1 }),
      tool('NewToo', { pushedAt: '2026-12-01T00:00:00Z', stars: 2 }),
    ];
    expect(names(sortTools(list, 'updated'))).toEqual(['NewToo', 'New', 'Old']);
  });

  it('sorts by easiest setup, then stars', () => {
    const list = [
      tool('Tech', { setupLevel: 'technical', stars: 999 }),
      tool('EasySmall', { setupLevel: 'easy', stars: 1 }),
      tool('Medium', { setupLevel: 'medium', stars: 50 }),
      tool('EasyBig', { setupLevel: 'easy', stars: 80 }),
    ];
    expect(names(sortTools(list, 'setup'))).toEqual(['EasyBig', 'EasySmall', 'Medium', 'Tech']);
  });
});

describe('filters', () => {
  const list = [
    tool('A', { stars: 4, setupLevel: 'easy', commercialUse: 'yes', platforms: ['mac', 'windows'] }),
    tool('B', { stars: 3, setupLevel: 'medium', commercialUse: 'limited', platforms: ['web'] }),
    tool('C', { stars: 2, setupLevel: 'technical', commercialUse: 'yes', platforms: ['self-hosted', 'web'] }),
    tool('D', { stars: 1, setupLevel: 'easy', commercialUse: 'check', platforms: ['mac'] }),
  ];

  it('shows everything with no filters', () => {
    expect(names(applyView(list, DEFAULT_VIEW))).toEqual(['A', 'B', 'C', 'D']);
  });
  it('filters by one setup level', () => {
    expect(names(applyView(list, view({ setup: ['easy'] })))).toEqual(['A', 'D']);
  });
  it('filters by several setup levels at once', () => {
    expect(names(applyView(list, view({ setup: ['easy', 'medium'] })))).toEqual(['A', 'B', 'D']);
  });
  it('filters by commercial use', () => {
    expect(names(applyView(list, view({ commercial: 'yes' })))).toEqual(['A', 'C']);
  });
  it('filters by platform', () => {
    expect(names(applyView(list, view({ platform: 'web' })))).toEqual(['B', 'C']);
  });
  it('combines filters: every one must match', () => {
    expect(names(applyView(list, view({ setup: ['easy'], commercial: 'yes', platform: 'mac' })))).toEqual(['A']);
  });
  it('combines filters with a sort', () => {
    expect(names(applyView(list, view({ platform: 'mac', sort: 'setup' })))).toEqual(['A', 'D']);
  });
  it('returns an empty list when nothing matches', () => {
    expect(applyView(list, view({ setup: ['technical'], platform: 'mac' }))).toEqual([]);
  });
});

describe('saving a view in the web address', () => {
  it('writes nothing for the default view', () => {
    expect(serializeView(DEFAULT_VIEW)).toBe('');
    expect(isDefaultView(parseView(''))).toBe(true);
  });
  it('round-trips a full view', () => {
    const v = view({ sort: 'setup', setup: ['easy', 'medium'], commercial: 'yes', platform: 'mac' });
    expect(serializeView(v)).toBe('sort=setup&setup=easy,medium&commercial=yes&platform=mac');
    expect(parseView(serializeView(v))).toEqual(v);
  });
  it('ignores values it does not recognise', () => {
    expect(parseView('sort=price&setup=easy,wizard,easy')).toEqual(view({ setup: ['easy'] }));
  });
});
