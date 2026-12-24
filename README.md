# Site Name

A small directory of open source tools for creators and one-person businesses, organised by the job you want done.

This README is a short version. The full guide (adding tools, publishing, tokens, deploying, fixing problems) comes in Phase 4.

## Commands

Run these from this folder.

| What you want | Command |
|---|---|
| Look at the site on your computer (drafts visible) | `npm run dev` then open http://localhost:4321 |
| Build the public site (drafts left out) | `npm run build` |
| Build and view a copy with drafts visible | `npm run preview:drafts` |
| Run every check | `npm run check` |
| Refresh star counts from GitHub | `npm run refresh` |

## Where things are

- `site.config.ts`: the site's name, tagline and address.
- `src/content/repos/`: one file per tool, written by people.
- `src/content/use-cases/`: one file per job.
- `data/github/`: numbers fetched from GitHub. Never edit these by hand.

## Drafts

Every entry starts with `status: draft`. Drafts show on your computer with a "Draft" label and are left out of the public site, its search, its sitemap and its alternatives pages. To publish an entry, change its last line to `status: published`.
