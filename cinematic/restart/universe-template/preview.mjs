// Local preview server for the universe demos: binds to 127.0.0.1 only, serves files below one folder, read-only.
//   node cinematic/restart/universe-template/preview.mjs [public/demo] [--port 4180]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TYPES = Object.freeze({ '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8' });

// Maps a URL path to a file strictly inside root; returns null for traversal attempts or unknown types.
export function safePath(root, urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(new URL(urlPath, 'http://localhost').pathname); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const full = resolve(root, '.' + (decoded.endsWith('/') ? decoded + 'index.html' : decoded));
  if (full !== root && !full.startsWith(root + sep)) return null;
  return Object.hasOwn(TYPES, extname(full)) || full.endsWith(sep + 'LICENSE') ? full : null;
}

export function createPreviewServer(rootDir) {
  const root = resolve(rootDir);
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let file = safePath(root, req.url || '/');
    try {
      if (file && (await stat(file)).isDirectory()) file = join(file, 'index.html');
      if (!file) throw Error('blocked');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('nicht gefunden');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const portAt = args.indexOf('--port');
  const port = portAt >= 0 ? Number(args[portAt + 1]) : 4180;
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--port') ?? 'public/demo';
  createPreviewServer(dir).listen(port, '127.0.0.1', () => console.log(`Universe-Demos (nur lokal): http://127.0.0.1:${port}/`));
}
