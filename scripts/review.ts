/** Lists every entry that needs you to look at it. Usage: npm run review */
import { existsSync, readFileSync } from 'node:fs';
import { REPOS_DIR, STATS_PATH, readYamlDir } from './lib/content-files';
import { reviewList } from './lib/review';
import type { StatsFile } from '../src/lib/stats';

const stats: StatsFile = existsSync(STATS_PATH)
  ? JSON.parse(readFileSync(STATS_PATH, 'utf8'))
  : { updatedAt: null, repos: {} };
const repos = readYamlDir(REPOS_DIR);
const items = reviewList(repos, stats);
const published = repos.filter((r) => r.data.status === 'published').length;

console.log(`\n${repos.length} entries: ${published} published, ${repos.length - published} draft.\n`);
if (items.length === 0) {
  console.log('Nothing needs your attention.\n');
} else {
  console.log(`${items.length} need a look:\n`);
  for (const item of items) {
    const file = `src/content/repos/${item.slug}.yaml`;
    if (item.reasons.length === 1) console.log(`  ${file}\n      ${item.reasons[0]}`);
    else {
      console.log(`  ${file}`);
      for (const reason of item.reasons) console.log(`      - ${reason}`);
    }
  }
  console.log('\nTo publish a draft, open its file and change "status: draft" to "status: published".\n');
}
