import type { CommercialUse, Platform, SetupLevel } from './schemas';

/** 24822 -> "24.8k", 950 -> "950". Rounds down so we never overstate. */
export function formatStars(stars: number): string {
  if (stars < 1000) return String(stars);
  if (stars < 100_000) return `${(Math.floor(stars / 100) / 10).toFixed(1).replace(/\.0$/, '')}k`;
  return `${Math.floor(stars / 1000)}k`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

/** "23 December 2026". Always UTC so a date never shifts by a day between machines. */
export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(value),
  );
}

export function formatMonth(value: string | Date): string {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(value));
}

/** True when there has been no push for 12 months or more. A prompt for review, not a verdict. */
export function isPossiblyInactive(pushedAt: string | null, now: Date = new Date()): boolean {
  if (!pushedAt) return false;
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  return new Date(pushedAt).getTime() <= cutoff.getTime();
}

export const SETUP_LABEL: Record<SetupLevel, string> = { easy: 'Easy', medium: 'Medium', technical: 'Technical' };

export const SETUP_MEANING: Record<SetupLevel, string> = {
  easy: 'Download and install it like a normal app, or use it in a browser.',
  medium: 'Some configuration or one-click hosting, with no command line needed.',
  technical: 'Needs a server, Docker or the command line.',
};

export const COMMERCIAL_LABEL: Record<CommercialUse, string> = {
  yes: 'Commercial use allowed',
  limited: 'Commercial use limited',
  no: 'No commercial use',
  check: 'Check the license',
};

export const PLATFORM_LABEL: Record<Platform, string> = {
  mac: 'Mac',
  windows: 'Windows',
  linux: 'Linux',
  web: 'Web browser',
  'self-hosted': 'Your own server',
  wordpress: 'A WordPress site',
  ios: 'iPhone and iPad',
  android: 'Android',
};

/** "Mailchimp" -> "mailchimp", "Kit (ConvertKit)" -> "kit-convertkit" */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
