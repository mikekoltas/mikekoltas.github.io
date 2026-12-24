import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Automated accessibility checks against WCAG 2.2 level AA, in light and dark mode. */
const PAGES = [
  '/',
  '/use/send-newsletters/',
  '/use/automate-repetitive-work/?setup=technical&platform=wordpress',
  '/tools/listmonk/',
  '/tools/n8n/',
  '/alternatives/',
  '/alternatives/mailchimp/',
  '/search/',
  '/how-we-choose/',
  '/this-page-does-not-exist/',
];

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });
    for (const path of PAGES) {
      test(`${path} has no accessibility violations`, async ({ page }) => {
        await page.goto(path);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target).join(' | ')})`);
        expect(summary).toEqual([]);
      });
    }
  });
}

test('keyboard users can skip to the main content and see where focus is', async ({ page }) => {
  await page.goto('/use/send-newsletters/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('nothing scrolls sideways on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/', '/use/edit-video-and-audio/', '/tools/open-webui/', '/alternatives/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
