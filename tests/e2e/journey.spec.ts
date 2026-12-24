import { expect, test } from '@playwright/test';

const USE_CASE = '/use/send-newsletters/';

test('main journey: home, use case, filter, tool page, official link', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Click 1: a job on the home page.
  await page.getByRole('link', { name: 'Send newsletters' }).first().click();
  await expect(page).toHaveURL(/\/use\/send-newsletters\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Send newsletters' })).toBeVisible();

  // Filter to easy setup. The choice is saved in the address.
  await page.getByRole('checkbox', { name: /easy/i }).check();
  await expect(page).toHaveURL(/setup=easy/);
  const shown = page.locator('[data-tool]:visible');
  expect(await shown.count()).toBeGreaterThan(0);
  for (const card of await shown.all()) expect(await card.getAttribute('data-setup')).toBe('easy');
  await expect(page.locator('[data-result-count]')).toContainText(`Showing ${await shown.count()} of`);

  // Click 2: a tool in the filtered list.
  await shown.first().getByRole('link').first().click();
  await expect(page).toHaveURL(/\/tools\/[a-z0-9-]+\/$/);

  // Click 3 would be the official first step. Check it is a real outside link without visiting it.
  const firstStep = page.locator('[data-first-step]');
  await expect(firstStep).toBeVisible();
  expect(await firstStep.getAttribute('href')).toMatch(/^https:\/\//);
  await expect(page.getByRole('heading', { name: /the catch/i })).toBeVisible();
});

test('the list is ranked by stars, highest first, by default', async ({ page }) => {
  await page.goto(USE_CASE);
  const stars = await page.locator('[data-tool]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-stars'))));
  expect(stars.length).toBeGreaterThan(1);
  expect(stars).toEqual([...stars].sort((a, b) => b - a));
});

test('sort and filter choices are restored from the address', async ({ page }) => {
  await page.goto(`${USE_CASE}?sort=setup&setup=medium,technical`);
  const levels = await page
    .locator('[data-tool]:visible')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-setup')));
  expect(levels.length).toBeGreaterThan(0);
  expect(levels).not.toContain('easy');
  expect(levels).toEqual([...levels].sort((a, b) => (a === b ? 0 : a === 'medium' ? -1 : 1)));
  await expect(page.getByRole('checkbox', { name: /medium/i })).toBeChecked();
});

test('filters that match nothing show a helpful message and a reset', async ({ page }) => {
  await page.goto(`${USE_CASE}?setup=technical&platform=wordpress`);
  await expect(page.locator('[data-tool]:visible')).toHaveCount(0);
  await expect(page.locator('[data-empty]')).toBeVisible();
  await page.locator('[data-reset]').click();
  expect(await page.locator('[data-tool]:visible').count()).toBeGreaterThan(0);
  expect(new URL(page.url()).search).toBe('');
});

test('search finds tools by the paid tool they replace', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox').fill('mailchimp');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/search\/\?q=mailchimp/);
  await expect(page.locator('[data-search-status]')).toContainText('for "mailchimp"');
  await expect(page.locator('[data-tool]:visible').first()).toBeVisible();
  await page.getByRole('searchbox').fill('zzzzqqqq');
  await expect(page.locator('[data-search-none]')).toBeVisible();
});

test('an unknown address gives a useful error page with search', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Send newsletters' })).toBeVisible();
});

test('a tool that is not open source says so', async ({ page }) => {
  await page.goto('/tools/n8n/');
  await expect(page.getByText('Not open source').first()).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the ranked list can still be read', async ({ page }) => {
    await page.goto(USE_CASE);
    const cards = page.locator('[data-tool]');
    expect(await cards.count()).toBeGreaterThan(1);
    await expect(cards.first()).toBeVisible();
    await expect(cards.first()).toContainText(/setup/i);
    // The filter controls need JavaScript, so they stay hidden instead of doing nothing.
    await expect(page.locator('[data-view-form]')).toBeHidden();
  });

  test('search still lists everything', async ({ page }) => {
    await page.goto('/search/?q=anything');
    expect(await page.locator('[data-tool]').count()).toBeGreaterThan(5);
  });
});

test('no cookies are set and nothing is loaded from other websites', async ({ page, context }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost')) outside.push(request.url());
  });
  for (const path of ['/', USE_CASE, '/tools/listmonk/', '/search/']) await page.goto(path);
  expect(outside).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});
