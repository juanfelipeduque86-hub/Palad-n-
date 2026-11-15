// Turns the standalone build into the page published on claude.ai:
// that host adds its own document skeleton and security policy, and has no
// manifest or icon files, so those parts are removed.
import { readFileSync, writeFileSync } from 'node:fs';

const src = new URL('../../dist-madriguera/index.html', import.meta.url);
const out = new URL('../../dist-madriguera/artifact.html', import.meta.url);

let html = readFileSync(src, 'utf8');
html = html
  .replace(/<!doctype html>\s*/i, '')
  .replace(/<html[^>]*>\s*/i, '')
  .replace(/<\/html>\s*$/i, '')
  .replace(/<head>\s*/i, '')
  .replace(/<\/head>\s*/i, '')
  .replace(/<body>\s*/i, '')
  .replace(/<\/body>\s*/i, '')
  .replace(/<meta charset[^>]*>\s*/i, '')
  .replace(/<meta name="viewport"[^>]*>\s*/i, '')
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i, '')
  .replace(/<link rel="manifest"[^>]*>\s*/i, '')
  .replace(/<link rel="icon"[^>]*>\s*/i, '');

const title = '<title>Madriguera Goblin</title>';
html = html.replace(/<title>[^<]*<\/title>\s*/i, '');
writeFileSync(out, `${title}\n<meta name="claude:viewport-fit-sides" content="cover">\n${html.trimStart()}`);
console.log(`artifact.html: ${(html.length / 1024).toFixed(0)} kB`);
