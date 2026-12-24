/** Checks a built site folder for broken internal links and leaked drafts. Kept separate so it can be tested. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/** Every internal link or asset address in a page (those starting with a single "/"). */
export function internalLinks(html: string): string[] {
  const found = new Set<string>();
  for (const match of html.matchAll(/\s(?:href|src|action)="(\/[^"/][^"]*|\/)"/g)) found.add(match[1]!);
  return [...found];
}

/** Does this address lead to a real file in the built site? */
export function resolves(dist: string, link: string): boolean {
  const path = decodeURIComponent(link.split('#')[0]!.split('?')[0]!);
  const target = join(dist, path);
  if (path.endsWith('/')) return existsSync(join(target, 'index.html'));
  return existsSync(target) && statSync(target).isFile();
}

export function findBrokenLinks(dist: string): string[] {
  const problems: string[] = [];
  for (const file of listFiles(dist).filter((f) => f.endsWith('.html'))) {
    for (const link of internalLinks(readFileSync(file, 'utf8'))) {
      if (!resolves(dist, link)) problems.push(`${relative(dist, file)} links to ${link}, which does not exist`);
    }
  }
  return problems;
}

/** A draft must leave no trace in a public build: no page, no link, no mention in search or the sitemap. */
export function findLeakedDrafts(dist: string, drafts: { slug: string; name: string }[]): string[] {
  const problems: string[] = [];
  const files = listFiles(dist).filter((f) => /\.(html|xml|txt|json)$/.test(f));
  for (const draft of drafts) {
    if (existsSync(join(dist, 'tools', draft.slug))) problems.push(`Draft "${draft.slug}" has a public page`);
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      if (text.includes(`/tools/${draft.slug}/`))
        problems.push(`Draft "${draft.slug}" is linked from ${relative(dist, file)}`);
      else if (text.includes(`>${draft.name}<`))
        problems.push(`Draft "${draft.name}" is named in ${relative(dist, file)}`);
    }
  }
  return problems;
}
