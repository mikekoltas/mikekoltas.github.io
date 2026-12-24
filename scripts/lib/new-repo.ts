/** Builds the starter file for a new repo entry. Kept separate so it can be tested. */

export const REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/;

/** "Owner/My.Repo_Name" -> "my-repo-name" */
export function slugFromRepo(repo: string): string {
  const name = repo.split('/')[1] ?? '';
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function repoTemplate(repo: string, slug: string, useCase: string, today: string): string {
  const name = repo.split('/')[1] ?? slug;
  return `# Every line marked TODO must be replaced before this entry can be published.
# Check each fact against the project's own website, docs or license file.
# Never copy text from the README, and never guess a price or a license.
repo: ${repo}
slug: ${slug}
name: ${name}
summary: TODO one sentence, 140 characters at most, saying what job it does.
description: |-
  TODO two or three short paragraphs in your own words. Explain technical terms the first time.
useCases:
  - ${useCase}
goodFor:
  - TODO who or what it suits
skipIf:
  - TODO who should pick something else
catch: >-
  TODO the single most important downside, stated plainly.
# easy = install like a normal app, or use in a browser
# medium = some configuration or one-click hosting, no command line
# technical = needs a server, Docker or the command line
# Judge by the easiest route the project officially supports. If unsure, choose the harder level.
setupLevel: technical
setupNotes: |-
  TODO what setting it up involves.
costNotes: |-
  TODO the real costs: hosting, paid plans, hardware. Only prices you saw on the official page.
# Allowed: mac, windows, linux, web, self-hosted, wordpress, ios, android
platforms:
  - self-hosted
# Paid tools this can stand in for. Delete the example or fill it in.
replaces: []
#  - name: Paid Tool
#    difference: What is different about using this instead.
licenseSummary: >-
  TODO the license in plain English, checked against the license file.
# Set to false if the license is "source-available" and not a real open source license.
isOpenSource: true
# yes, limited, no, or check (use "check" whenever you are not sure)
commercialUse: check
firstStep:
  label: TODO for example "Download ${name}"
  url: https://github.com/${repo}
sources:
  - https://github.com/${repo}
lastChecked: ${today}
status: draft
`;
}
