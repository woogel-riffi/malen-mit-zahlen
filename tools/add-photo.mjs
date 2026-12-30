// node tools/add-photo.mjs photo.jpg id "Title" x y size [cells] [colours]  (crop as fractions of the photo width)
// cells: 96, or 117x78 for a wide picture (needs PALETTE; size is then the crop width).
// PALETTE="#aabbcc,..." uses hand-picked colours instead of automatic ones.
// TINT="cx,cy,rx,ry:#light,#dark" recolours the mid tones in an oval (in cells), e.g. a pink nose.
// AREA="x,y x,y ...|cx,cy,r|#from>#to,..." swaps colours inside a polygon (in cells), except in a circle. * is any colour, ; separates areas.
// CALM="passes,distance" sets how strongly single cells join their neighbours.
// Adds a photo picture to tools/photo-pictures.json; run build-pictures.mjs afterwards.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const { createCanvas, loadImage } = createRequire(process.env.CANVAS_FROM || import.meta.url)('@napi-rs/canvas');
globalThis.document = { createElement: () => { const c = createCanvas(1, 1); return c; } };
const { pixelate } = await import('../js/photo.js');
const [file, id, title, x, y, size, grid = '96', k = 28] = process.argv.slice(2), [n, rows = n] = grid.split('x').map(Number), img = await loadImage(file);
// shrink in halves first, so that fine fur turns into clean areas
let w = img.width, h = img.height, c = createCanvas(w, h); c.getContext('2d').drawImage(img, 0, 0);
while (w > 1500) { w >>= 1; h >>= 1; const d = createCanvas(w, h); d.getContext('2d').drawImage(c, 0, 0, w, h); c = d; }
const crop = { x: x * w, y: y * w, size: size * w }, store = new URL('photo-pictures.json', import.meta.url);
const { toLab, rgb } = await import('../js/color.js');
function byPalette(pal) { // average each cell, stretch light and dark, then take the closest given colour
  const N = n, q = 8, d = createCanvas(N * q, rows * q), t = d.getContext('2d'); t.drawImage(c, crop.x, crop.y, crop.size, crop.size * rows / n, 0, 0, N * q, rows * q);
  const D = t.getImageData(0, 0, N * q, rows * q).data, labs = pal.map(v => toLab(...rgb(v))), px = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const m = [0, 0, 0]; for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) for (let z = 0; z < 3; z++) m[z] += D[((j * q + v) * N * q + i * q + u) * 4 + z] / q / q; px.push(toLab(...m)); }
  const Ls = px.map(v => v[0]).sort((a, b) => a - b), lo = Ls[Ls.length * .01 | 0], hi = Ls[Ls.length * .985 | 0];
  return { w: N, h: rows, pal, cells: Uint8Array.from(px, ([l, a, b]) => { const v = .16 + Math.max(0, Math.min(1, (l - lo) / (hi - lo))) * .81, C = 1.2; let best = 0, e = 9; labs.forEach((o, i) => { const r = (v - o[0]) ** 2 + ((a * C - o[1]) ** 2 + (b * C - o[2]) ** 2) * 4; if (r < e) { e = r; best = i; } }); return best + 1; }) };
}
const p = process.env.PALETTE ? byPalette(process.env.PALETTE.split(',')) : pixelate(c, crop, n, +k);
const [calm, reach] = (process.env.CALM || '2,.16').split(',').map(Number);
// calm the fur: a cell that hardly any neighbour shares joins the majority around it
const L = p.pal.map(q => toLab(...rgb(q))), far = (a, b) => Math.hypot(...L[a - 1].map((v, i) => v - L[b - 1][i]));
for (let pass = 0; pass < calm; pass++) p.cells = p.cells.map((v, i, A) => { const m = {}; for (let j = -1; j <= 1; j++) for (let u = -1; u <= 1; u++) { const X = i % n + u, Y = (i / n | 0) + j; if ((u || j) && X >= 0 && Y >= 0 && X < n && Y < rows) { const q = A[Y * n + X]; m[q] = (m[q] || 0) + 1; } } if ((m[v] || 0) > 1) return v; const [q] = Object.entries(m).sort((a, b) => b[1] - a[1])[0]; return far(v, +q) < reach ? +q : v; });
if (process.env.TINT) {
  const [o, t] = process.env.TINT.split(':'), [cx, cy, rx, ry] = o.split(',').map(Number), T = t.split(',').map(q => p.pal.indexOf(q) + 1);
  p.cells = p.cells.map((v, i) => { const l = L[v - 1][0]; return ((i % n - cx) / rx) ** 2 + (((i / n | 0) - cy) / ry) ** 2 <= 1 && l > .36 && l < .93 ? (l > .66 ? T[0] : T[1]) : v; });
}
for (const area of (process.env.AREA || '').split(';').filter(Boolean)) {
  const [o, keep, swaps] = area.split('|'), P = o.trim().split(' ').map(q => q.split(',').map(Number)), [cx, cy, cr] = keep.split(',').map(Number), M = new Map(swaps.split(',').map(q => q.split('>').map(c => c === '*' ? '*' : p.pal.indexOf(c) + 1))), to = v => M.get(v) ?? M.get('*');
  const inside = (X, Y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > Y) !== (P[j][1] > Y) && X < (P[j][0] - P[i][0]) * (Y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  p.cells = p.cells.map((v, i) => { const X = i % n + .5, Y = (i / n | 0) + .5; return to(v) && inside(X, Y) && Math.hypot(X - cx, Y - cy) > cr ? to(v) : v; });
}
const used = p.pal.map((_, i) => i + 1).filter(v => p.cells.includes(v));
const list = existsSync(store) ? JSON.parse(readFileSync(store)) : [];
writeFileSync(store, JSON.stringify([...list.filter(q => q.id !== id), { id, t: title, c: 'foto', w: p.w, h: p.h, pal: used.map(v => p.pal[v - 1]), cells: Buffer.from(p.cells.map(v => used.indexOf(v) + 1)).toString('base64') }], null, 1));
console.log(id, p.w + 'x' + p.h, used.length, 'colours');
