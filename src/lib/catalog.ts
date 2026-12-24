/**
 * Joins editorial content with fetched GitHub numbers and applies the
 * draft rule. Every page, the search index and the alternatives pages
 * get their tools from here, so a draft cannot leak by a side door.
 */
import { getCollection } from 'astro:content';
import statsJson from '../../data/github/stats.json';
import historyJson from '../../data/github/star-history.json';
import { compareByStars, sortTools } from './ranking';
import { crossCheck, type RepoEntry, type UseCaseEntry } from './schemas';
import { slugify } from './format';
import { starGrowth, statsKey, type RepoStats, type StarHistory, type StatsFile } from './stats';
import { draftsAllowed, isVisible } from './visibility';

const stats = statsJson as StatsFile;
const history = historyJson as StarHistory;

export const SHOWING_DRAFTS = draftsAllowed({ dev: import.meta.env.DEV, previewDrafts: process.env.PREVIEW_DRAFTS });

export interface Tool extends RepoEntry {
  github: RepoStats | null;
  stars: number | null;
  pushedAt: string | null;
  growth: ReturnType<typeof starGrowth>;
  url: string;
  githubUrl: string;
}

export interface UseCase extends UseCaseEntry {
  url: string;
  tools: Tool[];
  startHereTool: Tool | null;
}

export interface PaidTool {
  name: string;
  slug: string;
  url: string;
  alternatives: { tool: Tool; difference: string | undefined }[];
}

let cache: Promise<{ tools: Tool[]; useCases: UseCase[]; paidTools: PaidTool[] }> | undefined;

async function load() {
  const [repoEntries, useCaseEntries] = await Promise.all([getCollection('repos'), getCollection('useCases')]);

  const problems = crossCheck(
    repoEntries.map((e) => ({ file: e.id, data: e.data })),
    useCaseEntries.map((e) => ({ file: e.id, data: e.data })),
  );
  if (problems.length > 0) {
    throw new Error(`Content problems found:\n- ${problems.join('\n- ')}`);
  }

  const tools: Tool[] = repoEntries
    .filter((e) => isVisible(e.data.status, SHOWING_DRAFTS))
    .map((e) => {
      const github = stats.repos[statsKey(e.data.repo)] ?? null;
      if (!github && e.data.status === 'published') {
        throw new Error(
          `"${e.data.repo}" is published but has no GitHub data yet. Run "npm run refresh" and try again.`,
        );
      }
      return {
        ...e.data,
        github,
        stars: github?.stars ?? null,
        pushedAt: github?.pushedAt ?? null,
        growth: starGrowth(history[statsKey(e.data.repo)]),
        url: `/tools/${e.data.slug}/`,
        githubUrl: `https://github.com/${github?.renamedTo ?? e.data.repo}`,
      };
    })
    .sort(compareByStars);

  const useCases: UseCase[] = useCaseEntries
    .map((e) => {
      const mine = sortTools(tools.filter((t) => t.useCases.includes(e.data.slug)));
      return {
        ...e.data,
        url: `/use/${e.data.slug}/`,
        tools: mine,
        startHereTool: mine.find((t) => t.slug === e.data.startHere) ?? null,
      };
    })
    // A use case with nothing visible in it is left out entirely.
    .filter((u) => u.tools.length > 0)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  const paid = new Map<string, PaidTool>();
  for (const tool of tools) {
    for (const r of tool.replaces) {
      const slug = slugify(r.name);
      const entry = paid.get(slug) ?? { name: r.name, slug, url: `/alternatives/${slug}/`, alternatives: [] };
      entry.alternatives.push({ tool, difference: r.difference });
      paid.set(slug, entry);
    }
  }
  const paidTools = [...paid.values()].sort((a, b) => a.name.localeCompare(b.name));

  return { tools, useCases, paidTools };
}

export function getCatalog() {
  cache ??= load();
  return cache;
}

export const statsUpdatedAt: string | null = stats.updatedAt;
