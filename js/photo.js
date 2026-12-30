// Turns a photo into a numbered picture, entirely on the device.
import { toLab, toHex } from './color.js';
import { canvas } from './picture.js';
export async function read(file) {
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = canvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k))); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); }
}
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// src canvas, crop {x, y, size} in source pixels, n cells per side, k colours
export function pixelate(src, crop, n, k) {
  const q = 6, c = canvas(n * q, n * q), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
  x.drawImage(src, crop.x, crop.y, crop.size, crop.size, 0, 0, n * q, n * q); const D = x.getImageData(0, 0, n * q, n * q).data, px = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let r = 0, g = 0, b = 0, a = 0; for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) { const o = ((j * q + v) * n * q + i * q + u) * 4, A = D[o + 3]; r += D[o] * A; g += D[o + 1] * A; b += D[o + 2] * A; a += A; } if (a < 127 * q * q) { px.push(null); continue; } const L = toLab(r / a, g / a, b / a); L[1] *= 1.15; L[2] *= 1.15; px.push(L); }
  const pts = px.filter(Boolean); if (!pts.length) return null;
  // spread out the starting colours, then settle them (k-means)
  let mid = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / pts.length), C = [mid]; const near = pts.map(p => d2(p, mid));
  while (C.length < k) { let b = 0; near.forEach((d, i) => { if (d > near[b]) b = i; }); if (near[b] < .0008) break; const m = pts[b]; C.push([...m]); pts.forEach((p, i) => { near[i] = Math.min(near[i], d2(p, m)); }); }
  const pick = p => { let b = 0, m = 1e9; for (let i = 0; i < C.length; i++) { const d = d2(p, C[i]); if (d < m) { m = d; b = i; } } return b; };
  for (let it = 0; it < 14; it++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of pts) { const s = S[pick(p)]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; } C = S.filter(s => s[3]).map(s => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]); }
  // colours a child could not tell apart become one
  for (let i = 0; i < C.length; i++) for (let j = C.length - 1; j > i; j--) if (d2(C[i], C[j]) < (Math.max(C[i][0], C[j][0]) < .45 ? .075 : .045) ** 2) C.splice(j, 1);
  let idx = px.map(p => p ? pick(p) : -1);
  // remove lonely pixels when a neighbouring colour is close enough
  for (let pass = 0; pass < 2; pass++) idx = idx.map((v, i) => { if (v < 0) return v; const X = i % n; const real = []; if (X) real.push(idx[i - 1]); if (X < n - 1) real.push(idx[i + 1]); if (i >= n) real.push(idx[i - n]); if (i < n * n - n) real.push(idx[i + n]); if (real.includes(v)) return v; const best = real.filter(q => q >= 0).sort((a, b) => d2(C[a], C[v]) - d2(C[b], C[v]))[0]; return best !== undefined && d2(C[best], C[v]) < .13 ** 2 ? best : v; });
  const used = [...new Set(idx.filter(v => v >= 0))].sort((a, b) => C[a][0] - C[b][0]);
  return { w: n, h: n, pal: used.map(i => toHex(...C[i])), cells: Uint8Array.from(idx, v => v < 0 ? 0 : used.indexOf(v) + 1) };
}
