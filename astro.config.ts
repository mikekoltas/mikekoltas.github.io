import { defineConfig, fontProviders } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { site } from './site.config';

export default defineConfig({
  site: site.url,
  trailingSlash: 'always',
  // The search page and error page are not useful search results, so they stay out of the sitemap.
  integrations: [sitemap({ filter: (page) => !/\/(search|404)\/?$/.test(page) })],
  vite: { plugins: [tailwindcss()] },
  // Fonts are downloaded when the site is built and served from the site itself,
  // so visitors' browsers never contact a font company.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Newsreader',
      cssVariable: '--font-newsreader',
      weights: [500, 600],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Georgia', 'serif'],
    },
  ],
});
