// Copies the vendored cursor-crew intro into the built site and loads it on the homepage only.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILES = ['init.mjs', 'mobile.mjs', 'mobile.css', 'vendor/index.js', 'vendor/chunk-Y3UOZC6C.js', 'vendor/LICENSE'];
export const TAG = '<link rel="stylesheet" href="./brand/crew/mobile.css"><script type="module" src="./brand/crew/init.mjs"></script>';

export function injectTag(html) {
  if (html.includes(TAG)) return html;
  const at = html.lastIndexOf('</body>');
  if (at < 0) throw Error('homepage has no </body>');
  return html.slice(0, at) + TAG + html.slice(at);
}

export function install(publicDir) {
  const index = join(publicDir, 'index.html');
  if (!existsSync(index)) throw Error('public/index.html missing');
  for (const file of FILES) {
    const to = join(publicDir, 'brand/crew', file);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(HERE, file), to);
  }
  writeFileSync(index, injectTag(readFileSync(index, 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  install(process.argv[2] || 'public');
  console.log('cursor-crew: homepage intro installed');
}
