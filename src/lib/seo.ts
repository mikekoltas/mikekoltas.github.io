/**
 * Structured data: a machine-readable description of each page for search engines.
 * It only repeats facts already shown on the page. There is no rating or review
 * markup, because we do not rate or review tools.
 */
import { site } from '../../site.config';
import { PLATFORM_LABEL } from './format';
import type { Platform } from './schemas';

const abs = (path: string) => new URL(path, site.url).href;

export function websiteData() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.name,
    description: site.description,
    url: abs('/'),
  };
}

export function breadcrumbData(trail: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: step.name,
      item: abs(step.url),
    })),
  };
}

/** The ranked list on a use case or alternatives page. */
export function listData(name: string, tools: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: tools.length,
    itemListElement: tools.map((tool, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: tool.name,
      url: abs(tool.url),
    })),
  };
}

export function toolData(tool: {
  name: string;
  summary: string;
  url: string;
  githubUrl: string;
  platforms: Platform[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    description: tool.summary,
    url: abs(tool.url),
    sameAs: [tool.githubUrl],
    operatingSystem: tool.platforms.map((p) => PLATFORM_LABEL[p]).join(', '),
  };
}

/** Safe to place inside a <script> tag. */
export function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
