import { z } from 'astro/zod';

export const SETUP_LEVELS = ['easy', 'medium', 'technical'] as const;
export const COMMERCIAL_USE = ['yes', 'limited', 'no', 'check'] as const;
export const PLATFORMS = ['mac', 'windows', 'linux', 'web', 'self-hosted', 'wordpress', 'ios', 'android'] as const;

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens, like "my-tool"');

const url = z.url({ protocol: /^https$/, error: 'Must be a full https:// address' });

const text = z.string().trim().min(1, 'This cannot be empty');

export const repoSchema = z.strictObject({
  repo: z.string().regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, 'Write this as owner/name, like "knadh/listmonk"'),
  slug,
  name: text,
  summary: text.max(140, 'Keep the summary to 140 characters or fewer'),
  description: text,
  useCases: z.array(slug).min(1, 'List at least one use case'),
  goodFor: z.array(text).min(1),
  skipIf: z.array(text).min(1),
  catch: text,
  setupLevel: z.enum(SETUP_LEVELS),
  setupNotes: text,
  costNotes: text,
  platforms: z.array(z.enum(PLATFORMS)).min(1),
  replaces: z
    .array(z.strictObject({ name: text, difference: text.optional() }))
    .default([]),
  licenseSummary: text,
  isOpenSource: z.boolean(),
  commercialUse: z.enum(COMMERCIAL_USE),
  // Optional: say so when the star count is misleading, for example when the
  // project is developed elsewhere and GitHub is only a mirror.
  starsNote: text.optional(),
  firstStep: z.strictObject({ label: text, url }),
  sources: z.array(url).min(1, 'Record at least one source you used to check this entry'),
  lastChecked: z.coerce.date(),
  status: z.enum(['draft', 'published']),
});

export const useCaseSchema = z.strictObject({
  slug,
  title: text,
  intro: text,
  howToChoose: text,
  startHere: slug,
  startHereReason: text,
  order: z.number().int(),
});

export type RepoEntry = z.infer<typeof repoSchema>;
export type UseCaseEntry = z.infer<typeof useCaseSchema>;
export type SetupLevel = (typeof SETUP_LEVELS)[number];
export type CommercialUse = (typeof COMMERCIAL_USE)[number];
export type Platform = (typeof PLATFORMS)[number];

/**
 * Checks that go across files, which a per-file schema cannot do.
 * Returns a list of plain-English problems; an empty list means all is well.
 */
export function crossCheck(
  repos: { file: string; data: RepoEntry }[],
  useCases: { file: string; data: UseCaseEntry }[],
): string[] {
  const problems: string[] = [];
  const useCaseSlugs = new Set(useCases.map((u) => u.data.slug));
  const repoBySlug = new Map(repos.map((r) => [r.data.slug, r.data]));

  const seen = new Map<string, string>();
  for (const { file, data } of repos) {
    if (file !== data.slug) problems.push(`repos/${file}: the file name must match its slug "${data.slug}"`);
    const key = data.repo.toLowerCase();
    if (seen.has(key)) problems.push(`repos/${file}: "${data.repo}" is already listed in repos/${seen.get(key)}`);
    seen.set(key, file);
    if (data.status === 'published' && JSON.stringify(data).includes('TODO'))
      problems.push(`repos/${file}: it is published but still has lines marked TODO`);
    for (const uc of data.useCases) {
      if (!useCaseSlugs.has(uc)) problems.push(`repos/${file}: use case "${uc}" does not exist in use-cases/`);
    }
  }
  for (const { file, data } of useCases) {
    if (file !== data.slug) problems.push(`use-cases/${file}: the file name must match its slug "${data.slug}"`);
    const pick = repoBySlug.get(data.startHere);
    if (!pick) problems.push(`use-cases/${file}: startHere "${data.startHere}" is not a repo in repos/`);
    else if (!pick.useCases.includes(data.slug))
      problems.push(`use-cases/${file}: startHere "${data.startHere}" does not list "${data.slug}" in its useCases`);
  }
  return problems;
}
