/**
 * Creates a starter file for a new repo entry.
 * Usage: npm run new -- owner/name [use-case-slug]
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPOS_DIR, USE_CASES_DIR, readYamlDir } from './lib/content-files';
import { REPO_PATTERN, repoTemplate, slugFromRepo } from './lib/new-repo';

const [repoArg, useCaseArg] = process.argv.slice(2);
const useCases = readYamlDir(USE_CASES_DIR).map((u) => String(u.data.slug));

function stop(message: string): never {
  console.error(`\n${message}\n`);
  console.error('Usage:   npm run new -- owner/name use-case');
  console.error(`Example: npm run new -- knadh/listmonk send-newsletters`);
  console.error(`\nUse cases you can pick from:\n  ${useCases.join('\n  ')}\n`);
  process.exit(1);
}

if (!repoArg) stop('Tell me which GitHub repo to add.');
const repo = repoArg.replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
if (!REPO_PATTERN.test(repo)) stop(`"${repoArg}" does not look like a GitHub repo. It should be written as owner/name.`);
if (!useCaseArg) stop('Tell me which use case it belongs to.');
if (!useCases.includes(useCaseArg)) stop(`There is no use case called "${useCaseArg}".`);

const existing = readYamlDir(REPOS_DIR).find((r) => String(r.data.repo).toLowerCase() === repo.toLowerCase());
if (existing) stop(`"${repo}" is already in the directory, in src/content/repos/${existing.file}.yaml.`);

const slug = slugFromRepo(repo);
const path = join(REPOS_DIR, `${slug}.yaml`);
if (existsSync(path)) stop(`A file called ${slug}.yaml already exists. Rename one of them by hand.`);

writeFileSync(path, repoTemplate(repo, slug, useCaseArg, new Date().toISOString().slice(0, 10)));
console.log(`
Created src/content/repos/${slug}.yaml as a draft.

Next steps:
  1. Open the file and replace every line marked TODO.
  2. Run "npm run refresh" to fetch its star count from GitHub.
  3. Run "npm run dev" and look at http://localhost:4321/tools/${slug}/
  4. When you are happy, change "status: draft" to "status: published".
`);
