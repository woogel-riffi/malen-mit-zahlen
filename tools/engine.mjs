// Pixel-art engine: rasterises simple vector shapes straight onto a small grid and
// adds outline, highlight and shadow per shape, so every picture has a crisp palette.
import { createRequire } from 'node:module';
const require = createRequire(process.env.CANVAS_FROM || import.meta.url);
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const SS = 6;

export const e = (x, y, rx, ry = rx, rot = 0) => {
  const a = rot * Math.PI / 180, c = Math.cos(a) * rx, s = Math.sin(a) * rx;
  return `M${x - c} ${y - s}A${rx} ${ry} ${rot} 1 0 ${x + c} ${y + s}A${rx} ${ry} ${rot} 1 0 ${x - c} ${y - s}Z`;
};
export const r = (x, y, w, h, q = 0) => q
  ? `M${x + q} ${y}H${x + w - q}Q${x + w} ${y} ${x + w} ${y + q}V${y + h - q}Q${x + w} ${y + h} ${x + w - q} ${y + h}H${x + q}Q${x} ${y + h} ${x} ${y + h - q}V${y + q}Q${x} ${y} ${x + q} ${y}Z`
  : `M${x} ${y}h${w}v${h}h${-w}Z`;
export const star = (x, y, R, q = .45, n = 5, rot = -90) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, k = i % 2 ? R * q : R;
    d += (i ? 'L' : 'M') + (x + Math.cos(a) * k).toFixed(2) + ' ' + (y + Math.sin(a) * k).toFixed(2);
  }
  return d + 'Z';
};

// --- OKLab colour ramps -------------------------------------------------------
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const gam = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
export const toLab = h => {
  const [R, G, B] = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16)));
  const l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
export const toHex = ([L, a, b]) => {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => gam(v).toString(16).padStart(2, '0')).join('');
};
export const ramp = (hex, lv) => {
  if (!lv) return hex;
  const [L, a, b] = toLab(hex);
  if (lv > 0) return toHex([Math.min(.985, L + .075), a * .82, b * .82 + .012]);
  const k = -lv;
  return toHex([L - .085 * k, a * 1.02 + .006 * k, b * .97 - .02 * k]);
};
export const dist = (p, q) => { const A = toLab(p), B = toLab(q); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };

export class Grid {
  constructor(w, h, ink) {
    this.w = w; this.h = h; this.k = w / 100; this.ink = ink;
    this.col = Array(w * h).fill(null); this.lvl = new Int8Array(w * h); this.last = null;
    this.cv = createCanvas(w * SS, h * SS); this.cx = this.cv.getContext('2d', { willReadFrequently: true });
  }
  raster(d, { m, line } = {}) {
    const { cx, w, h, k } = this; const p = new Path2D(d);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, w * SS, h * SS);
    cx.fillStyle = cx.strokeStyle = '#000'; cx.lineCap = cx.lineJoin = 'round';
    const go = () => { if (line) { cx.lineWidth = line; cx.stroke(p); } else cx.fill(p); };
    cx.setTransform(k * SS, 0, 0, k * SS, 0, 0); go();
    if (m) { cx.setTransform(-k * SS, 0, 0, k * SS, w * SS, 0); go(); }
    const D = cx.getImageData(0, 0, w * SS, h * SS).data, M = new Uint8Array(w * h), th = SS * SS * (line ? .42 : .5);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) if (D[(((y * SS + j) * w * SS) + x * SS + i) * 4 + 3] > 127) n++;
      M[y * w + x] = n >= th ? 1 : 0;
    }
    return M;
  }
  // s(colour, path, {m: mirror, clip: stay inside last shape, o: outline colour|0, h: highlight, d: shadow, line})
  s(color, d, o = {}) {
    const { w, h } = this, M = this.raster(d, o), clip = o.clip;
    if (clip) for (let i = 0; i < M.length; i++) M[i] &= this.last[i];
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && M[y * w + x];
    const flat = clip || o.line, out = o.o === undefined ? (flat ? 0 : this.ink) : o.o;
    const hi = o.h ?? (flat ? 0 : 2), sh = o.d ?? (flat ? 0 : 4), u = w / 64, R = Math.round;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!M[i]) continue;
      this.col[i] = color;
      if (clip && !hi && !sh) continue; // patterns keep the shading underneath
      let L = 0; const b = out ? 1 : 0;
      if (hi && !at(x - R(hi * u * .6) - b, y - R(hi * u) - b)) L = 1;
      if (sh && !at(x + R(sh * u * .6) + b, y + R(sh * u) + b)) L = -1;
      if (sh > 3 && !at(x + R(sh * u * .25) + b, y + R(sh * u * .45) + b)) L = -2;
      this.lvl[i] = L;
    }
    if (out) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (M[i] && !(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1))
        && !((x === 0 || x === w - 1 || y === 0 || y === h - 1) && o.bleed)) { this.col[i] = out; this.lvl[i] = 0; }
    }
    if (!clip) { // later patterns must not paint over this shape's outline
      if (out) for (let i = 0; i < M.length; i++) if (M[i] && this.col[i] === out) M[i] = 0;
      this.last = M;
    }
    return this;
  }
  l(color, d, line = 1.8, o = {}) { const keep = this.last; this.s(color, d, { line, ...o }); if (!o.keep) this.last = keep; return this; }
  // full background made of soft wavy bands
  bands(cols, y0 = 0, y1 = 100, amp = 1.5) {
    const { w, h, k } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const Y = y / k + Math.sin(x / k * .09) * amp + Math.sin(x / k * .21 + 2) * amp * .5;
      if (y / k < y0 || y / k >= y1) continue;
      const i = Math.max(0, Math.min(cols.length - 1, Math.floor((Y - y0) / (y1 - y0) * cols.length)));
      this.col[y * w + x] = cols[i]; this.lvl[y * w + x] = 0;
    }
    return this;
  }
  eyes(x, y, rx, ry, c = this.ink, o = {}) {
    this.s(c, e(x, y, rx, ry), { m: 1, o: 0, h: 0, d: 0 });
    for (const X of [x, 100 - x]) { this.s('#ffffff', e(X - rx * .3, y - ry * .38, rx * .42, ry * .36), { o: 0, h: 0, d: 0 }); }
    return this;
  }
  finish(maxColors = 26) {
    let px = this.col.map((c, i) => c && ramp(c, this.lvl[i]));
    const { w, h } = this;
    const merge = (a, b) => { px = px.map(c => c === a ? b : c); };
    for (;;) {
      const n = {}; px.forEach(c => c && (n[c] = (n[c] || 0) + 1));
      const cs = Object.keys(n); let best = null;
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
        const D = dist(cs[i], cs[j]), rare = Math.min(n[cs[i]], n[cs[j]]) < 4;
        const dark = Math.max(toLab(cs[i])[0], toLab(cs[j])[0]) < .45; // dark tones are harder to tell apart
        const score = D * (rare ? .45 : 1) * (dark ? .55 : 1);
        if (!best || score < best[0]) best = [score, cs[i], cs[j]];
      }
      if (!best || (best[0] > .048 && cs.length <= maxColors)) break;
      const [, a, b] = best; n[a] < n[b] ? merge(a, b) : merge(b, a);
    }
    // crop to content, keep one empty cell around
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    px.forEach((c, i) => { if (c) { const x = i % w, y = i / w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    const W = x1 - x0 + 1, H = y1 - y0 + 1;
    const pal = [...new Set(px.filter(Boolean))].sort((a, b) => toLab(a)[0] - toLab(b)[0]);
    const cells = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = px[(y + y0) * w + x + x0]; cells[y * W + x] = c ? pal.indexOf(c) + 1 : 0; }
    return { w: W, h: H, pal, cells };
  }
}
