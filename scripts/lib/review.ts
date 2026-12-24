/** Works out which entries need a person to look at them. Kept separate so it can be tested. */
import { isPossiblyInactive } from '../../src/lib/format';
import { statsKey, type StatsFile } from '../../src/lib/stats';

export interface ReviewItem {
  slug: string;
  repo: string;
  status: string;
  reasons: string[];
}

const MONTH = 1000 * 60 * 60 * 24 * 30.44;
/** Facts such as prices go stale, so ask for a fresh look after this long. */
export const RECHECK_MONTHS = 6;

export function reviewList(repos: { file: string; data: any }[], stats: StatsFile, now = new Date()): ReviewItem[] {
  const items: ReviewItem[] = [];
  for (const { file, data } of repos) {
    const reasons: string[] = [];
    const text = JSON.stringify(data);
    const github = stats.repos[statsKey(String(data.repo))];
    if (data.status === 'draft') reasons.push('Draft: waiting for you to approve and publish it');
    if (text.includes('TODO')) reasons.push('Unfinished: still has lines marked TODO');
    if (!github) reasons.push('No GitHub data yet: run "npm run refresh"');
    else {
      if (github.archived) reasons.push('Archived on GitHub: the project has been shut down');
      else if (isPossiblyInactive(github.pushedAt, now))
        reasons.push(`Possibly inactive: no code changes since ${github.pushedAt.slice(0, 10)}`);
      if (github.renamedTo) reasons.push(`Renamed on GitHub: update "repo" to ${github.renamedTo}`);
      if (github.lastError)
        reasons.push(`Last refresh failed (${github.lastError.kind}): ${github.lastError.message}`);
    }
    const checked = new Date(data.lastChecked);
    if (data.status === 'published' && now.getTime() - checked.getTime() > RECHECK_MONTHS * MONTH)
      reasons.push(`Facts last checked ${checked.toISOString().slice(0, 10)}: prices and licenses may have changed`);
    if (reasons.length > 0) items.push({ slug: file, repo: String(data.repo), status: String(data.status), reasons });
  }
  return items;
}
