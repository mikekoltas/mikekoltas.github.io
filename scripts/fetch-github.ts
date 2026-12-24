/**
 * Refreshes data/github/ from the GitHub API.   Run with:  npm run refresh
 *
 * A token is optional. Without one GitHub allows 60 requests an hour, which
 * covers this site. To use one, put GITHUB_TOKEN=... in a file named .env
 * (that file is never committed).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { HISTORY_PATH, REPOS_DIR, STATS_PATH, readYamlDir } from './lib/content-files';
import { refreshAll, toStableJson } from './lib/github';

const repos = readYamlDir(REPOS_DIR)
  .map((entry) => entry.data?.repo)
  .filter((repo): repo is string => typeof repo === 'string');

if (repos.length === 0) {
  console.log('No repos are listed yet, so there is nothing to fetch.');
  process.exit(0);
}

const token = process.env.GITHUB_TOKEN?.trim() || undefined;
console.log(`Fetching ${repos.length} repos from GitHub ${token ? 'with a token' : 'without a token'}.\n`);

const { stats, history, report } = await refreshAll(
  repos,
  JSON.parse(readFileSync(STATS_PATH, 'utf8')),
  JSON.parse(readFileSync(HISTORY_PATH, 'utf8')),
  { fetch, sleep: (ms) => sleep(ms).then(() => undefined), now: () => new Date(), log: console.log, token },
);

writeFileSync(STATS_PATH, toStableJson(stats));
writeFileSync(HISTORY_PATH, toStableJson(history));

console.log(`\nDone. ${report.succeeded.length} updated, ${report.failed.length} failed.`);
for (const r of report.renamed) console.log(`RENAMED   ${r.repo} is now ${r.to}. Update "repo:" in its content file.`);
for (const r of report.archived) console.log(`ARCHIVED  ${r} is archived (read-only). Review its entry.`);
for (const f of report.failed.filter((f) => f.kind === 'missing')) {
  console.log(`MISSING   ${f.repo} was not found. It may have been removed or made private.`);
}

const noData = repos.filter((repo) => !stats.repos[repo.toLowerCase()]);
if (report.succeeded.length === 0 || noData.length > 0) {
  if (noData.length > 0) console.error(`\nNo data at all for: ${noData.join(', ')}`);
  console.error('The refresh did not fully succeed. Existing numbers were left in place.');
  process.exit(1);
}
