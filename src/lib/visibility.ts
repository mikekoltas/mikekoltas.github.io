/**
 * The single rule for what the public can see.
 * Published entries always show. Drafts show only while developing locally,
 * or in a build made on purpose with PREVIEW_DRAFTS=1 (which is marked "noindex").
 */
export function draftsAllowed(env: { dev: boolean; previewDrafts?: string | undefined }): boolean {
  return env.dev || env.previewDrafts === '1';
}

export function isVisible(status: 'draft' | 'published', allowDrafts: boolean): boolean {
  return status === 'published' || allowDrafts;
}
