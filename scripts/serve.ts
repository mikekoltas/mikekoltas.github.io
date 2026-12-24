/**
 * A very small web server for the browser tests. It serves a built folder the way
 * a static host does, including the error page for unknown addresses.
 * Usage: tsx scripts/serve.ts <folder> <port>
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { ROOT } from './lib/content-files';

const dir = join(ROOT, process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? 4329);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname));
  let file = join(dir, path);
  if (!file.startsWith(dir)) file = dir;
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  const found = existsSync(file);
  if (!found) file = join(dir, '404.html');
  response.writeHead(found ? 200 : 404, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(existsSync(file) ? readFileSync(file) : 'Not found');
}).listen(port, () => console.log(`Serving ${process.argv[2] ?? 'dist'} at http://localhost:${port}`));
