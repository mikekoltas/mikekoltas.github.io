import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const ROOT = join(import.meta.dirname, '..', '..');
export const REPOS_DIR = join(ROOT, 'src', 'content', 'repos');
export const USE_CASES_DIR = join(ROOT, 'src', 'content', 'use-cases');
export const STATS_PATH = join(ROOT, 'data', 'github', 'stats.json');
export const HISTORY_PATH = join(ROOT, 'data', 'github', 'star-history.json');

/** Reads every .yaml file in a folder as { file (name without .yaml), data }. */
export function readYamlDir(dir: string): { file: string; data: any }[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => ({ file: f.replace(/\.yaml$/, ''), data: parse(readFileSync(join(dir, f), 'utf8')) }));
}
