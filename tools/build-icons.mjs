// node tools/build-icons.mjs -> home screen icons: the fox, half painted
import { writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
import pics from '../js/pictures.js';
const { createCanvas } = createRequire(process.env.CANVAS_FROM || import.meta.url)('@napi-rs/canvas');
const p = pics.find(q => q.id === 'fuchs'), b = Buffer.from(p.rle, 'base64'), cells = []; for (let i = 0; i < b.length; i += 2) for (let n = 0; n < b[i + 1]; n++) cells.push(b[i]);
for (const S of [180, 192, 512]) {
  const cv = createCanvas(S, S), x = cv.getContext('2d'); x.fillStyle = '#8f82f0'; x.fillRect(0, 0, S, S);
  const K = S * .76 / p.w;
  cells.forEach((v, i) => { const X = i % p.w, Y = i / p.w | 0; if (!v) return; let c = p.pal[v - 1]; if (X > p.w * .62 + (Y % 3)) { const g = 120 + [1, 3, 5].reduce((s, q) => s + parseInt(c.slice(q, q + 2), 16), 0) / 3 * .52 | 0; c = `rgb(${g},${g},${g + 6})`; } x.fillStyle = c; const a = Math.round(S * .12 + X * K), t = Math.round(S * .11 + Y * K); x.fillRect(a, t, Math.round(S * .12 + (X + 1) * K) - a, Math.round(S * .11 + (Y + 1) * K) - t); });
  writeFileSync(new URL(`../icons/icon-${S}.png`, import.meta.url), cv.toBuffer('image/png'));
}
