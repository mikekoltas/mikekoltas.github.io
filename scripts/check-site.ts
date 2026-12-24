/**
 * Checks a built site. Usage: tsx scripts/check-site.ts <folder> [--public]
 * Always checks internal links. With --public it also checks that no draft leaked in,
 * and that the search and error pages are kept out of the sitemap.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPOS_DIR, ROOT, readYamlDir } from './lib/content-files';
import { findBrokenLinks, findLeakedDrafts, listFiles } from './lib/check-site';

const folder = process.argv[2] ?? 'dist';
const isPublic = process.argv.includes('--public');
const dist = join(ROOT, folder);
if (!existsSync(dist)) {
  console.error(`There is no "${folder}" folder. Build the site first.`);
  process.exit(1);
}

const problems = findBrokenLinks(dist);
if (isPublic) {
  const drafts = readYamlDir(REPOS_DIR)
    .filter((r) => r.data.status !== 'published')
    .map((r) => ({ slug: String(r.data.slug), name: String(r.data.name) }));
  problems.push(...findLeakedDrafts(dist, drafts));
  const sitemap = listFiles(dist)
    .filter((f) => /sitemap.*\.xml$/.test(f))
    .map((f) => readFileSync(f, 'utf8'))
    .join('');
  if (!sitemap) problems.push('No sitemap was built');
  for (const path of ['/search/', '/404']) if (sitemap.includes(`${path}<`)) problems.push(`The sitemap lists ${path}`);
  for (const file of listFiles(dist).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8');
    if (!/<title>[^<]+<\/title>/.test(html)) problems.push(`${file} has no title`);
  }
}

const pages = listFiles(dist).filter((f) => f.endsWith('.html')).length;
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s) in ${folder}:\n- ${problems.join('\n- ')}\n`);
  process.exit(1);
}
console.log(`${folder}: ${pages} pages checked, no broken links${isPublic ? ', no drafts leaked' : ''}.`);
