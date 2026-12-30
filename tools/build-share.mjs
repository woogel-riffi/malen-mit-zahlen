// node tools/build-share.mjs -> share/Malen mit Zahlen.html, everything in one file (needs esbuild)
import { readFileSync as read, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { buildSync } = createRequire(process.env.ESBUILD_FROM || import.meta.url)('esbuild');
const at = f => fileURLToPath(new URL('../' + f, import.meta.url)), b64 = f => read(at(f)).toString('base64');
const js = buildSync({ entryPoints: [at('js/app.js')], bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', write: false }).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = read(at('css/style.css'), 'utf8').replace('../fonts/lexend.woff2', 'data:font/woff2;base64,' + b64('fonts/lexend.woff2'));
const html = read(at('index.html'), 'utf8')
  .replace(/<link rel="(manifest|preload|apple-touch-icon)".*\n/g, '')
  .replace('icons/icon-192.png', () => 'data:image/png;base64,' + b64('icons/icon-192.png'))
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script type="module">${js}</script>`);
mkdirSync(at('share'), { recursive: true }); writeFileSync(at('share/Malen mit Zahlen.html'), html);
// The same page for a private claude.ai artifact
writeFileSync(at('share/artifact.html'), html.replace('<html lang="de">', '<html lang="de" data-host="claude">').replace('</title>', `</title>
<meta name="claude:search" content="Malen mit Zahlen, a German colouring by numbers game for children and adults. Pick a numbered colour and wipe across the matching pixels to reveal pixel art of animals, food, space and landscapes, or turn a photo into a numbered picture. Light, playful pixel look. Also known as pixel art colouring or paint by number.">`));
