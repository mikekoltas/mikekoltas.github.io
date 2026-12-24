/**
 * Sorting and filtering for lists of tools.
 * No browser or Astro code in here, so the same rules run at build time,
 * in the visitor's browser, and in the tests.
 */
export type SetupLevel = 'easy' | 'medium' | 'technical';
export type SortMode = 'stars' | 'updated' | 'setup';

export interface Rankable {
  name: string;
  stars: number | null;
  pushedAt: string | null;
  setupLevel: SetupLevel;
  commercialUse: string;
  platforms: readonly string[];
}

export interface ListView {
  sort: SortMode;
  setup: SetupLevel[];
  commercial: string | null;
  platform: string | null;
}

export const DEFAULT_VIEW: ListView = { sort: 'stars', setup: [], commercial: null, platform: null };

const SETUP_ORDER: Record<SetupLevel, number> = { easy: 0, medium: 1, technical: 2 };
const SORT_MODES: SortMode[] = ['stars', 'updated', 'setup'];

const byName = (a: Rankable, b: Rankable) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/** Most stars first. Equal stars fall back to name, A to Z, so the order never shuffles. */
export function compareByStars(a: Rankable, b: Rankable): number {
  return (b.stars ?? -1) - (a.stars ?? -1) || byName(a, b);
}

function compareByUpdated(a: Rankable, b: Rankable): number {
  const ta = a.pushedAt ? Date.parse(a.pushedAt) : 0;
  const tb = b.pushedAt ? Date.parse(b.pushedAt) : 0;
  return tb - ta || compareByStars(a, b);
}

function compareBySetup(a: Rankable, b: Rankable): number {
  return SETUP_ORDER[a.setupLevel] - SETUP_ORDER[b.setupLevel] || compareByStars(a, b);
}

export function sortTools<T extends Rankable>(tools: readonly T[], mode: SortMode = 'stars'): T[] {
  const compare = mode === 'updated' ? compareByUpdated : mode === 'setup' ? compareBySetup : compareByStars;
  return [...tools].sort(compare);
}

export function matchesView(tool: Rankable, view: ListView): boolean {
  if (view.setup.length > 0 && !view.setup.includes(tool.setupLevel)) return false;
  if (view.commercial && tool.commercialUse !== view.commercial) return false;
  if (view.platform && !tool.platforms.includes(view.platform)) return false;
  return true;
}

export function applyView<T extends Rankable>(tools: readonly T[], view: ListView): T[] {
  return sortTools(tools.filter((t) => matchesView(t, view)), view.sort);
}

/** Reads a view from the part of a web address after the "?". Unknown values are ignored. */
export function parseView(query: string | URLSearchParams): ListView {
  const params = typeof query === 'string' ? new URLSearchParams(query) : query;
  const sort = params.get('sort') as SortMode | null;
  const setup = (params.get('setup') ?? '')
    .split(',')
    .filter((s): s is SetupLevel => s in SETUP_ORDER);
  return {
    sort: sort && SORT_MODES.includes(sort) ? sort : 'stars',
    setup: [...new Set(setup)].sort((a, b) => SETUP_ORDER[a] - SETUP_ORDER[b]),
    commercial: params.get('commercial') || null,
    platform: params.get('platform') || null,
  };
}

/** Writes a view as a short query string. The default view gives an empty string. */
export function serializeView(view: ListView): string {
  const params = new URLSearchParams();
  if (view.sort !== 'stars') params.set('sort', view.sort);
  if (view.setup.length > 0) params.set('setup', view.setup.join(','));
  if (view.commercial) params.set('commercial', view.commercial);
  if (view.platform) params.set('platform', view.platform);
  return params.toString().replaceAll('%2C', ',');
}

export function isDefaultView(view: ListView): boolean {
  return serializeView(view) === '';
}
