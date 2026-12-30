// Shared drawing helpers: thumbnails, the finished image, and the printable sheet.
import { rgb, toLab, inkOn } from './color.js';
export function unpack(p) {
  if (p.cells) return p;
  const b = atob(p.rle), cells = new Uint8Array(p.w * p.h); let i = 0;
  for (let k = 0; k < b.length; k += 2) { const v = b.charCodeAt(k), n = b.charCodeAt(k + 1); cells.fill(v, i, i + n); i += n; }
  p.cells = cells; return p;
}
export const total = p => p.total ??= unpack(p).cells.reduce((n, v) => n + (v > 0), 0);
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export function tones(p) { // per colour: real colour, grey preview, pale working grey
  return p.tones ||= p.pal.map(h => { const c = rgb(h), L = toLab(...c)[0], g = Math.round(28 + 218 * L ** 1.5), s = Math.round(186 + 56 * L); return { c, grey: [g, g, g + 3], pale: [s, s, s + 5] }; });
}
export function thumb(p, order, full) {
  unpack(p); const cv = canvas(p.w, p.h), x = cv.getContext('2d'), im = x.createImageData(p.w, p.h), T = tones(p);
  const on = new Uint8Array(p.cells.length); order?.forEach(i => { on[i] = 1; });
  p.cells.forEach((v, i) => { if (v) { const c = full || on[i] ? T[v - 1].c : T[v - 1].grey; im.data.set([c[0], c[1], c[2], 255], i * 4); } });
  x.putImageData(im, 0, 0); return cv;
}
export function finished(p, max = 2000) {
  const k = Math.max(1, Math.floor(max / (Math.max(p.w, p.h) + 4))), cv = canvas((p.w + 4) * k, (p.h + 4) * k), x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingEnabled = false;
  x.drawImage(thumb(p, null, true), 2 * k, 2 * k, p.w * k, p.h * k); return cv;
}
export function sheet(p) { // numbered template with a colour key underneath
  unpack(p); const k = Math.floor(3300 / Math.max(p.w, p.h)), W = Math.max(p.w * k, 2400), per = Math.min(13, p.pal.length), q = W / 13, rows = Math.ceil(p.pal.length / per);
  const cv = canvas(W, p.h * k + 90 + rows * q), x = cv.getContext('2d'), ox = (W - p.w * k) / 2;
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.strokeStyle = '#b9b7c6'; x.lineWidth = Math.max(1, k * .03); x.font = `500 ${k * .5}px Lexend, sans-serif`;
  p.cells.forEach((v, i) => { if (!v) return; const X = ox + (i % p.w) * k, Y = (i / p.w | 0) * k; x.strokeRect(X, Y, k, k); x.fillStyle = '#77738c'; x.fillText(v, X + k / 2, Y + k * .54); });
  x.font = `600 ${q * .34}px Lexend, sans-serif`; x.lineWidth = 4;
  p.pal.forEach((c, i) => { const X = (W - per * q) / 2 + (i % per + .5) * q, Y = p.h * k + 90 + ((i / per | 0) + .45) * q; x.beginPath(); x.arc(X, Y, q * .38, 0, 7); x.fillStyle = c; x.fill(); x.stroke(); x.fillStyle = inkOn(c); x.fillText(i + 1, X, Y + q * .02); });
  return cv;
}
// A picture for the tab bar: largest connected part only, no background. The fox is half painted, like the app icon.
export function mascot(p, half, k = 4) {
  unpack(p); const { w, h, cells } = p, seen = new Set(); let best = [];
  cells.forEach((v, i) => { if (!v || seen.has(i)) return; const part = [i]; seen.add(i); for (const c of part) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = c % w + a, Y = (c / w | 0) + b, q = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && cells[q] && !seen.has(q)) { seen.add(q); part.push(q); } } if (part.length > best.length) best = part; });
  const xs = best.map(i => i % w), ys = best.map(i => i / w | 0), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0 + 1, H = Math.max(...ys) - y0 + 1, n = Math.max(W, H), cv = canvas(n * k, n * k), x = cv.getContext('2d');
  best.forEach(i => { const X = i % w, Y = i / w | 0; let c = p.pal[cells[i] - 1]; if (half && X > w * .62 + Y % 3) { const g = 120 + [1, 3, 5].reduce((s, q) => s + parseInt(c.slice(q, q + 2), 16), 0) / 3 * .52 | 0; c = `rgb(${g},${g},${g + 6})`; } x.fillStyle = c; x.fillRect((X - x0 + (n - W >> 1)) * k, (Y - y0 + n - H) * k, k, k); });
  return cv;
}
