import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { site } from '../../site.config';

/**
 * The picture shown when someone shares a link to the site.
 * It is drawn when the site is built, from the name and tagline in site.config.ts.
 */
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

export const GET: APIRoute = async () => {
  const lines = wrap(site.tagline, 24);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#f7f2e8"/>
  <rect x="80" y="80" width="1040" height="3" fill="#1d5c3f"/>
  <text x="80" y="150" font-family="Georgia, 'DejaVu Serif', serif" font-size="40" font-weight="bold" fill="#1d5c3f">${escape(site.name)}</text>
  ${lines.map((l, i) => `<text x="80" y="${290 + i * 88}" font-family="Georgia, 'DejaVu Serif', serif" font-size="76" font-weight="bold" fill="#1f1b16">${escape(l)}</text>`).join('\n  ')}
</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
