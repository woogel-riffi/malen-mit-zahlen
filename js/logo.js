// The title is a tiny colouring picture itself: wipe over it to repaint it. The white sticker edge keeps every letter readable on yellow.
const F = { M: '1000111011101011000110001', A: '0111010001111111000110001', L: '1000010000100001000011111', E: '1111110000111101000011111', N: '1000111001101011001110001', I: '1000010000100001000010000', T: '1111100100001000010000100', Z: '1111100010001000100011111', H: '1000110001111111000110001' };
const HUES = ['#e63b55', '#f5780f', '#dc9a00', '#1f9d63', '#1c86cc', '#6a58e0', '#d645a0'];
export function logo(host) {
  let cells = [], W = 0, H = 0, k = 1, two; const cv = document.createElement('canvas'), x = cv.getContext('2d'); host.replaceChildren(cv);
  const layout = () => {
    const room = Math.min(innerWidth - 120, 700), t = room < 520; if (t !== two) {
      two = t; cells = []; W = 0; let row = 1, letter = 0;
      for (const words of t ? ['MALEN MIT', 'ZAHLEN'] : ['MALEN MIT ZAHLEN']) { let c = 1; for (const ch of words) { if (ch === ' ') { c += 3; continue; } const w = ch === 'I' ? 1 : 5; [...F[ch]].forEach((b, i) => { if (b === '1') cells.push({ x: c + i % 5, y: row + (i / 5 | 0), n: letter % HUES.length, on: 0 }); }); c += w + 1; letter++; } W = Math.max(W, c); row += 7; }
      H = row; wave();
    }
    k = Math.max(3, Math.floor(room / W)); const d = devicePixelRatio || 1; cv.width = W * k * d; cv.height = H * k * d; cv.style.width = W * k + 'px'; x.setTransform(d, 0, 0, d, 0, 0); draw();
  };
  const draw = () => { x.clearRect(0, 0, W * k, H * k); for (const [dy, color] of [[k, '#ebc458'], [0, '#fff']]) { x.fillStyle = color; for (const c of cells) x.fillRect((c.x - 1) * k, (c.y - 1) * k + dy, k * 3, k * 3); } for (const c of cells) { x.fillStyle = c.on ? HUES[(c.n + c.on - 1) % HUES.length] : '#c9c8d6'; x.fillRect(c.x * k, c.y * k, k - (k > 5 ? 1 : .5), k - (k > 5 ? 1 : .5)); } };
  const wave = () => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cells.forEach(c => { c.on = 1; }); return; } const t0 = performance.now() + 250, list = cells; const step = t => { if (list !== cells || !cv.isConnected) return; let left = false; for (const c of cells) if (!c.on) { if (t - t0 > (c.x + c.y * 1.5) * 15) c.on = 1; else left = true; } draw(); if (left) requestAnimationFrame(step); }; requestAnimationFrame(step); };
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(), X = (e.clientX - r.left) / k, Y = (e.clientY - r.top) / k; let hit = false; for (const c of cells) if (Math.abs(c.x + .5 - X) < 1.3 && Math.abs(c.y + .5 - Y) < 1.3) { if (!c.hot) { c.hot = true; c.on = c.on ? c.on % HUES.length + 1 : 1; hit = true; } } else c.hot = false; if (hit) draw(); });
  addEventListener('resize', layout); layout();
}
