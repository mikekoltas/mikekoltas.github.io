# Site Name

A small directory of open source tools for creators and one-person businesses, organised by the job you want done. Tools in each job are ranked by GitHub stars.

There are no ads, accounts, trackers or paid listings. The site is plain files: no database and no admin panel.

## Contents

1. [Setting up](#setting-up)
2. [Everyday commands](#everyday-commands)
3. [Where things are](#where-things-are)
4. [Drafts, reviewing and publishing](#drafts-reviewing-and-publishing)
5. [Adding a tool](#adding-a-tool)
6. [Adding a use case](#adding-a-use-case)
7. [Star counts and the daily refresh](#star-counts-and-the-daily-refresh)
8. [Creating a GitHub token](#creating-a-github-token)
9. [Deploying](#deploying)
10. [Fixing common problems](#fixing-common-problems)

## Setting up

You need [Node.js](https://nodejs.org) version 22 or newer. To check, run:

```bash
node -v
```

Then, inside this folder, install what the project needs. You only do this once, and again if `package.json` changes.

```bash
npm install
```

The browser tests need their own copy of a browser. Install it once:

```bash
npx playwright install chromium
```

## Everyday commands

Run these from this folder.

| What you want | Command |
|---|---|
| Look at the site on your computer, drafts included | `npm run dev` then open http://localhost:4321 |
| See what needs your review | `npm run review` |
| Start a new tool entry | `npm run new -- owner/name use-case` |
| Refresh star counts from GitHub | `npm run refresh` |
| Run every check | `npm run check` |
| Build the public site (drafts left out) | `npm run build` |
| View a built copy with drafts visible | `npm run preview:drafts` |

To stop `npm run dev`, press Ctrl+C in the terminal where it is running.

`npm run check` takes under a minute. It checks the code for mistakes, runs the tests, builds the public site, makes sure no draft leaked into it, looks for broken links, and runs the browser and accessibility tests.

## Where things are

| Path | What it is |
|---|---|
| `site.config.ts` | The site's name, tagline, description and web address. Change them here and nowhere else. |
| `src/content/repos/` | One file per tool. Written by people. |
| `src/content/use-cases/` | One file per job, such as "Send newsletters". |
| `data/github/` | Numbers fetched from GitHub. **Never edit these by hand.** |
| `src/pages/` | The page templates. |
| `src/lib/` | The rules: ranking, filters, drafts, formats. |
| `scripts/` | The commands above. |
| `tests/` | The tests. |
| `.github/workflows/` | The jobs GitHub runs for you: checks, the daily refresh and deploying. |

## Drafts, reviewing and publishing

Every entry ends with a `status` line.

- `status: draft` shows the entry on your computer with a "Draft" label. The public site leaves it out completely: no page, no place in a list, in search, in the sitemap or on an alternatives page.
- `status: published` puts it on the public site.

Only you change that line. To review:

1. Run `npm run review` to list what is waiting.
2. Run `npm run dev` and read the entry's page at `http://localhost:4321/tools/<file name>/`.
3. Open the sources listed at the bottom of the page and check the facts that matter most: the license, the prices, the setup level and the catch.
4. When you are satisfied, open the file in `src/content/repos/` and change `status: draft` to `status: published`.
5. Run `npm run check`.

A use case page appears on the public site as soon as one of its tools is published. If the "Start here" tool for a use case is still a draft, the page simply shows no "Start here" box.

`npm run review` also lists published entries that need another look: a project that has been archived, renamed, or has had no code changes for 12 months, and facts that were last checked more than six months ago. After re-checking an entry, update its `lastChecked` date.

## Adding a tool

1. Create the starter file. Give the GitHub repo as `owner/name`, then the use case it belongs to:

   ```bash
   npm run new -- knadh/listmonk send-newsletters
   ```

   Running `npm run new` with nothing after it lists the use cases you can pick from.

2. Open the new file in `src/content/repos/` and replace every line marked `TODO`. The file explains each choice. An entry cannot be published while it still contains `TODO`.

3. Fetch its star count:

   ```bash
   npm run refresh
   ```

4. Look at it with `npm run dev`, then publish it as described above.

### What goes in each field

| Field | What to write |
|---|---|
| `summary` | One sentence saying what job it does. 140 characters at most. |
| `description` | Two or three short paragraphs in your own words. |
| `useCases` | The jobs it belongs to. A tool can be in several. |
| `goodFor`, `skipIf` | Who it suits and who should pick something else. |
| `catch` | The single most important downside. |
| `setupLevel` | `easy`, `medium` or `technical`. See below. |
| `setupNotes` | What setting it up involves. |
| `costNotes` | The real costs: hosting, paid plans, hardware. |
| `platforms` | Any of `mac`, `windows`, `linux`, `web`, `self-hosted`, `wordpress`, `ios`, `android`. |
| `replaces` | Paid tools it can stand in for, each with the main difference. These create the alternatives pages. |
| `licenseSummary` | The license in plain English. |
| `isOpenSource` | `false` if the license is "source-available" and not a real open source license. |
| `commercialUse` | `yes`, `limited`, `no`, or `check` when unsure. |
| `starsNote` | Optional. Use it when the star count is misleading, for example when the GitHub page is only a copy of a project developed elsewhere. |
| `firstStep` | One link to the best place to begin, with a short label. |
| `sources` | The pages you checked the facts against. |
| `lastChecked` | The date you last checked the facts, as `YYYY-MM-DD`. |

### Setup levels

- **easy**: install it like a normal app, or use it in a browser.
- **medium**: some configuration or one-click hosting, but no command line.
- **technical**: needs a server, Docker or the command line.

Judge by the easiest route the project officially supports. If you are unsure between two levels, choose the harder one.

### Accuracy rules

- Never type a star count. Stars are always fetched.
- Never guess a feature, price, license or link. Leave it out if you cannot confirm it.
- Do not write as if we tested the tool. Say "According to the project's docs" where it matters.
- Write your own descriptions. Do not copy text from a README.
- Leave out tutorials, lists of links, building blocks for programmers with no app, and anything made for piracy, spam or getting around security.

## Adding a use case

No code changes are needed. Create one file in `src/content/use-cases/`, named after its `slug`, for example `manage-customers.yaml`:

```yaml
slug: manage-customers
title: Manage customers
order: 6
intro: >-
  One or two sentences on what these tools do.
howToChoose: |-
  A few short paragraphs on what to consider when choosing.

  Leave an empty line between paragraphs.
startHere: some-tool
startHereReason: >-
  One sentence on why this tool suits a beginner.
```

- `title` is worded as a job the visitor wants done.
- `order` sets its position on the home page.
- `startHere` is the file name (without `.yaml`) of a tool that lists this use case.

Then add tools to it with `npm run new`. The page appears once it has at least one tool.

## Star counts and the daily refresh

`npm run refresh` asks GitHub for the current numbers for every tool and saves them in `data/github/`:

- `stats.json` holds the latest stars, last code change, license and archived status.
- `star-history.json` holds one star count per tool per day.

If GitHub cannot be reached, or a repo has gone, the last good numbers are kept and the command tells you what failed. It also reports repos that were renamed or archived.

The site shows "Stars updated on" with the date at the bottom of every page. Star growth is only shown for a tool once there are at least 30 days of real history for it. It is never estimated.

Once the project is on GitHub, the workflow in `.github/workflows/refresh.yml` does this every day by itself. It fetches the numbers, saves them, and then publishes the site. You can also start it by hand: on GitHub, open the **Actions** tab, choose **Daily refresh**, and press **Run workflow**. Each run shows a short report of what was updated.

## Creating a GitHub token

You probably do not need one. Without a token GitHub allows 60 requests an hour, and a refresh uses one request per tool. The daily refresh on GitHub uses a token GitHub provides automatically.

Create one only if `npm run refresh` on your computer says it hit a rate limit. Make it with the least access possible:

1. On GitHub, open **Settings**, then **Developer settings**, then **Personal access tokens**, then **Fine-grained tokens**.
2. Press **Generate new token**.
3. Give it a name and an expiry date.
4. Under **Repository access**, choose **Public repositories**. This is read-only.
5. Do not add any permissions.
6. Press **Generate token** and copy it.
7. In this folder, copy `.env.example` to a new file called `.env` and paste the token after `GITHUB_TOKEN=`.

The `.env` file is ignored by git, so it is never committed. The refresh command never prints the token. Do not put a token anywhere else in the project.

## Deploying

The site builds into a folder of plain files (`dist/`), so any static host can serve it.

The project includes `.github/workflows/deploy.yml`, which builds the public site and publishes it to GitHub Pages whenever `main` changes and after each daily refresh. It only works after the project is on GitHub and Pages is switched on. The site must be served from the top of its address, such as `https://example.com/`, and not from a sub-folder.

Before the first deploy:

1. Put the real name and address in `site.config.ts`.
2. Publish at least one entry.
3. Run `npm run check`.

## Fixing common problems

**"Content problems found" when starting or building.** The message lists each problem with its file. Usual causes: a file name that does not match its `slug`, a `useCases` value that does not exist, or a `startHere` pointing at a tool that is not in that use case.

**A message naming a field, such as "summary: Too big".** One field in one file breaks a rule. The message names the file and the field. A summary is limited to 140 characters, and links must start with `https://`.

**"is published but has no GitHub data yet".** Run `npm run refresh`, then try again.

**A tool does not appear on the public site.** It is probably still a draft. Run `npm run review`.

**"hit a rate limit" during a refresh.** Wait an hour, or add a token as described above. The old numbers are kept in the meantime.

**A refresh says a repo is missing.** The project may have been deleted, made private or moved. Open its GitHub address in a browser. If it has moved, update `repo` in its file. If it has gone, change it back to `status: draft` or delete the file.

**A refresh says a repo was renamed.** The site keeps working and links to the new address. Update `repo` in the file when you can.

**The browser tests say a browser is missing.** Run `npx playwright install chromium`.

**"Port 4321 is in use".** The site is already running in another terminal. Use that one, or stop it with Ctrl+C.

**The daily refresh stopped running.** GitHub pauses scheduled jobs in a repository that has had no activity for 60 days. Open the **Actions** tab and re-enable it.

**Something else.** Run `npm run check` and read the first error. It usually names the file.
