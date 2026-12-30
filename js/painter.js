import { canvas, tones, unpack } from './picture.js';
const DARK = [88, 80, 122], still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = t => 1 - (1 - t) ** 3;

// The colouring canvas: view (zoom and pan), wiping, bucket, hint and replay.
export class Painter {
  constructor(el, on) {
    this.el = el; this.x = el.getContext('2d'); this.on = on; this.ptr = new Map(); this.view = { s: 1, x: 0, y: 0 };
    this.tool = 'pen'; this.color = 0; this.fx = []; this.rings = [];
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => this.up(e, t));
    el.addEventListener('wheel', e => { e.preventDefault(); if (this.locked) return; const [x, y] = this.pos(e); this.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? .012 : .005)), x, y); }, { passive: false });
    for (const t of ['gesturestart', 'touchmove', 'contextmenu']) el.addEventListener(t, e => e.preventDefault(), { passive: false });
    new ResizeObserver(() => this.resize()).observe(el);
  }
  open(p, order, done) {
    this.p = unpack(p); this.T = tones(p); this.order = [...order]; this.filled = new Uint8Array(p.cells.length); order.forEach(i => { this.filled[i] = 1; });
    this.left = new Array(p.pal.length + 1).fill(0); this.count = [...this.left];
    p.cells.forEach((v, i) => { if (v) { this.count[v]++; if (!this.filled[i]) this.left[v]++; } });
    this.base = canvas(p.w, p.h); this.bx = this.base.getContext('2d'); this.im = this.bx.createImageData(p.w, p.h);
    this.run = (this.run || 0) + 1; this.fx = []; this.rings = []; this.ptr.clear(); this.mode = null; this.anim = null; this.locked = !!done; this.sprites = null;
    this.t0 = performance.now() + 650; this.pale = done || still.matches ? 1 : 0; // first the grey picture, then the numbers
    this.stale = true; this.resize(true);
  }
  close() { this.run++; this.p = null; this.ptr.clear(); }
  resize(fit) {
    const r = this.el.getBoundingClientRect(); if (!r.width || !this.p) return;
    const was = !this.W || this.view.s <= this.fit * 1.02, dpr = Math.min(2.5, devicePixelRatio || 1);
    const cx = this.W ? (this.W / 2 - this.view.x) / this.view.s : 0, cy = this.H ? (this.H / 2 - this.view.y) / this.view.s : 0;
    this.W = r.width; this.H = r.height; this.dpr = dpr; this.el.width = Math.round(r.width * dpr); this.el.height = Math.round(r.height * dpr);
    const { w, h } = this.p, side = this.W > 700 ? 200 : 28;
    this.fit = Math.min((this.W - side) / w, (this.H - 24) / h); this.max = Math.max(54, this.fit);
    if (fit === true || was) this.view = this.home(); else { this.view.x = this.W / 2 - cx * this.view.s; this.view.y = this.H / 2 - cy * this.view.s; this.clamp(); }
    this.sprites = null; this.draw(); this.dirty();
  }
  home() { const s = this.fit; return { s, x: (this.W - this.p.w * s) / 2, y: (this.H - this.p.h * s) / 2 }; }
  clamp(v = this.view) {
    v.s = Math.min(this.max, Math.max(this.fit, v.s)); const m = 90;
    for (const [k, n, S] of [['x', this.p.w, this.W], ['y', this.p.h, this.H]]) { const z = n * v.s; v[k] = z <= S - 24 ? (S - z) / 2 : Math.min(m, Math.max(S - z - m, v[k])); }
    return v;
  }
  zoom(f, x, y) { const v = this.view, s = Math.min(this.max, Math.max(this.fit, v.s * f)), k = s / v.s; this.anim = null; v.x = x - (x - v.x) * k; v.y = y - (y - v.y) * k; v.s = s; this.clamp(); this.changed(); }
  pan(dx, dy) { this.anim = null; this.view.x += dx; this.view.y += dy; this.clamp(); this.dirty(); }
  fly(to, ms = 480) { if (still.matches) { this.view = to; this.changed(); return; } this.anim = { a: { ...this.view }, b: to, t: performance.now(), ms }; this.dirty(); }
  flyTo(cx, cy, s) { this.fly(this.clamp({ s, x: this.W / 2 - cx * s, y: this.H / 2 - cy * s })); }
  get zoomed() { return this.p && this.view.s > this.fit * 1.05; }
  changed() { this.on.view?.(); this.dirty(); }
  setColor(n) { this.color = n; this.stale = true; this.dirty(); }

  // --- pointers -------------------------------------------------------------
  pos(e) { const r = this.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  down(e) {
    if (!this.p || this.locked || e.button > 0) return;
    e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const [x, y] = this.pos(e); this.ptr.set(e.pointerId, [x, y]); this.touch = e.pointerType !== 'mouse';
    if (this.pale < 1) this.t0 = 0;
    if (this.ptr.size > 1) { clearTimeout(this.wait); this.mode = 'pinch'; this.finger = null; this.dirty(); return; }
    this.anim = null; this.start = [x, y]; this.moved = false; this.at = [x, y];
    const hit = this.near(x, y, this.radius() + (this.touch ? 10 : 2)).length > 0;
    if (this.tool === 'bucket') { this.mode = 'bucket'; return; }
    this.mode = hit || (!this.zoomed && this.view.s >= 9) ? 'hold' : 'pan';
    // wait a moment before painting, so that a second finger can still turn it into a zoom
    if (this.mode === 'hold') this.wait = setTimeout(() => this.begin(), 70);
  }
  begin() { clearTimeout(this.wait); if (this.mode !== 'hold') return; this.mode = 'paint'; this.finger = this.at; this.stroke(...this.start, ...this.at); }
  move(e) {
    const o = this.ptr.get(e.pointerId); if (!o || !this.p) return; const [x, y] = this.pos(e);
    if (this.mode === 'pinch' && this.ptr.size >= 2) {
      const [a, b] = [...this.ptr.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]), m0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      this.ptr.set(e.pointerId, [x, y]); const [c, d] = [...this.ptr.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]), m1 = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
      this.view.x += m1[0] - m0[0]; this.view.y += m1[1] - m0[1]; this.zoom(d1 / Math.max(20, d0), ...m1); return;
    }
    this.ptr.set(e.pointerId, [x, y]); this.at = [x, y];
    if (Math.hypot(x - this.start[0], y - this.start[1]) > 7) this.moved = true;
    if (this.mode === 'hold' && this.moved) this.begin();
    if (this.mode === 'paint') { this.finger = [x, y]; this.stroke(...o, x, y); this.dirty(); }
    else if (this.mode === 'pan' || (this.mode === 'bucket' && this.moved)) this.pan(x - o[0], y - o[1]);
  }
  up(e, type) {
    if (!this.ptr.delete(e.pointerId)) return;
    if (type === 'pointerup') {
      if (this.mode === 'hold') this.begin();
      if (!this.moved && this.mode === 'bucket') this.pour(...this.start);
      else if (!this.moved && this.mode === 'pan' && this.view.s < 15) { const s = 24, [x, y] = this.start, v = this.view; this.flyTo((x - v.x) / v.s, (y - v.y) / v.s, s); }
    } else clearTimeout(this.wait);
    if (!this.ptr.size) { this.mode = null; this.finger = null; } this.dirty();
  }

  // --- painting -------------------------------------------------------------
  radius() { const s = this.view.s; return this.tool === 'wide' ? Math.max(s * 1.7, 22) : Math.max(s * .5, this.touch ? 7 : 3); }
  near(x, y, r) { // open cells of the chosen colour that a circle touches
    const { s, x: vx, y: vy } = this.view, { w, h, cells } = this.p, out = [];
    const x0 = Math.max(0, Math.floor((x - r - vx) / s)), x1 = Math.min(w - 1, Math.floor((x + r - vx) / s)), y0 = Math.max(0, Math.floor((y - r - vy) / s)), y1 = Math.min(h - 1, Math.floor((y + r - vy) / s));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const k = j * w + i; if (cells[k] !== this.color || this.filled[k]) continue;
      const dx = Math.max(0, Math.abs(vx + (i + .5) * s - x) - s / 2), dy = Math.max(0, Math.abs(vy + (j + .5) * s - y) - s / 2);
      if (dx * dx + dy * dy <= r * r * .7) out.push(k);
    }
    return out;
  }
  stroke(x0, y0, x1, y1) {
    const r = this.radius(), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(3, r * .6)) || 1;
    for (let i = 0; i <= n; i++) for (const k of this.near(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r)) this.fill(k);
  }
  fill(k, delay = 0) {
    const v = this.p.cells[k]; if (this.filled[k] || !v) return;
    this.filled[k] = 1; this.order.push(k); this.left[v]--; this.stale = true; this.fx.push([k, performance.now() + delay]); this.dirty();
    this.on.fill(k, v);
  }
  pour(x, y) {
    const hits = this.near(x, y, this.view.s * .5 + (this.touch ? 12 : 3)); if (!hits.length) return;
    const { w, h, cells } = this.p, dist = (k) => { const X = this.view.x + (k % w + .5) * this.view.s - x, Y = this.view.y + ((k / w | 0) + .5) * this.view.s - y; return X * X + Y * Y; };
    const first = hits.sort((a, b) => dist(a) - dist(b))[0], seen = new Set([first]); let ring = [first], d = 0; const run = this.run, waves = [];
    while (ring.length) { waves.push(ring); const next = []; for (const k of ring) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = k % w + i, Y = (k / w | 0) + j, q = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !seen.has(q) && cells[q] === this.color && !this.filled[q]) { seen.add(q); next.push(q); } } ring = next; }
    const step = () => { if (this.run !== run) return; const n = still.matches ? waves.length : Math.max(1, Math.ceil(waves.length / 45)); for (let i = 0; i < n && d < waves.length; i++, d++) waves[d].forEach(k => this.fill(k)); if (d < waves.length) requestAnimationFrame(step); };
    step();
  }
  hint() {
    if (!this.p || this.locked) return; const { w, cells } = this.p, v = this.view, cx = (this.W / 2 - v.x) / v.s, cy = (this.H / 2 - v.y) / v.s; let best = -1, D = 1e9;
    cells.forEach((c, k) => { if (c === this.color && !this.filled[k]) { const d = (k % w - cx) ** 2 + ((k / w | 0) - cy) ** 2; if (d < D) { D = d; best = k; } } });
    if (best < 0) return; const x = best % w + .5, y = (best / w | 0) + .5; this.rings = [[x, y, performance.now()]]; this.flyTo(x, y, Math.max(26, v.s)); this.on.view?.();
  }
  replay(ms = 4200) {
    const run = ++this.run, n = this.order.length; this.locked = true; this.view = this.home(); this.fx = []; const t0 = performance.now() + 250; let i = 0;
    this.filled.fill(0); this.stale = true; this.dirty(); this.on.view?.();
    return new Promise(res => { const step = t => { if (this.run !== run) return res(false); const to = Math.min(n, Math.floor(n * Math.max(0, t - t0) / ms)); while (i < to) this.filled[this.order[i++]] = 1; this.stale = true; this.dirty(); if (i < n) requestAnimationFrame(step); else res(true); }; requestAnimationFrame(step); });
  }

  // --- drawing --------------------------------------------------------------
  dirty() { if (!this.raf && this.p) this.raf = requestAnimationFrame(t => { this.raf = 0; this.draw(t); }); }
  bake() {
    const { cells } = this.p, d = this.im.data, k = this.pale, done = this.locked;
    for (let i = 0; i < cells.length; i++) { const v = cells[i]; if (!v) continue; const T = this.T[v - 1]; let c;
      if (this.filled[i]) c = T.c; else { const q = v === this.color && !done ? DARK : T.pale, g = T.grey; c = k >= 1 ? q : [g[0] + (q[0] - g[0]) * k, g[1] + (q[1] - g[1]) * k, g[2] + (q[2] - g[2]) * k]; }
      const j = i * 4; d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; }
    this.bx.putImageData(this.im, 0, 0); this.stale = false;
  }
  sprite(v, sel, z) { // one number tile, cached for the current zoom
    if (!this.sprites || this.sprites.z !== z) this.sprites = { z };
    return this.sprites[v * 2 + sel] ||= (() => { const c = canvas(z, z), x = c.getContext('2d'); x.strokeStyle = sel ? '#ffffff30' : '#ffffff8c'; x.lineWidth = 1; x.strokeRect(-.5, -.5, z, z); x.fillStyle = sel ? '#fff' : '#716d88'; x.font = `${sel ? 700 : 500} ${z * (v > 9 ? .47 : .54)}px Lexend, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, z / 2, z * .54); return c; })();
  }
  draw(t = performance.now()) {
    if (!this.p || !this.W) return; const { x, dpr, p } = this; let more = false;
    if (this.pale < 1) { this.pale = Math.min(1, Math.max(0, (t - this.t0) / 550)); this.stale = true; more = true; }
    if (this.anim) { const { a, b, t: t1, ms } = this.anim, k = ease(Math.min(1, Math.max(0, (t - t1) / ms))), s = a.s * (b.s / a.s) ** k, q = b.s === a.s ? k : (s - a.s) / (b.s - a.s); this.view = { s, x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q }; if (k >= 1) { this.anim = null; this.view = { ...b }; this.on.view?.(); } else more = true; }
    if (this.stale) this.bake();
    const { s, x: vx, y: vy } = this.view, S = s * dpr, OX = vx * dpr, OY = vy * dpr;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.el.width, this.el.height); x.imageSmoothingEnabled = false;
    const M = 9 * dpr, paper = (dy, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(OX - M, OY - M + dy, p.w * S + 2 * M, p.h * S + 2 * M, 14 * dpr); x.fill(); }; paper(4 * dpr, '#ebc458'); paper(0, '#fff'); // white sheet under the picture
    x.drawImage(this.base, OX, OY, p.w * S, p.h * S);
    if (s >= 8 && !this.locked && this.pale > .3) {
      x.globalAlpha = Math.min(1, (this.pale - .3) / .7) * Math.min(1, (s - 7) / 3); const z = Math.ceil(S);
      const c0 = Math.max(0, Math.floor(-vx / s)), c1 = Math.min(p.w - 1, Math.floor((this.W - vx) / s)), r0 = Math.max(0, Math.floor(-vy / s)), r1 = Math.min(p.h - 1, Math.floor((this.H - vy) / s));
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const k = j * p.w + i, v = p.cells[k]; if (v && !this.filled[k]) x.drawImage(this.sprite(v, +(v === this.color), z), Math.round(OX + i * S), Math.round(OY + j * S)); }
      x.globalAlpha = 1;
    }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fx = this.fx.filter(([k, t1]) => { const a = (t - t1) / 420; if (a >= 1) return false; if (a < 0 || still.matches) return a < 0; const X = vx + (k % p.w + .5) * s, Y = vy + ((k / p.w | 0) + .5) * s, q = s * (1 + .35 * Math.sin(a * Math.PI)); x.fillStyle = p.pal[p.cells[k] - 1]; x.fillRect(X - q / 2, Y - q / 2, q, q); x.fillStyle = `rgba(255,255,255,${.65 * (1 - a)})`; x.fillRect(X - q / 2, Y - q / 2, q, q); return true; });
    this.rings = this.rings.filter(([X, Y, t1]) => { const a = (t - t1) / 2600; if (a >= 1) return false; const pulse = still.matches ? .5 : (a * 3.2) % 1; x.strokeStyle = p.pal[this.color - 1] || '#6b5ce0'; x.lineWidth = 5; x.globalAlpha = 1 - pulse * .8; x.beginPath(); x.arc(vx + X * s, vy + Y * s, s * .8 + 8 + pulse * 30, 0, 7); x.stroke(); x.globalAlpha = 1; return true; });
    if (this.finger && this.touch) { const [X, Y] = this.finger, R = 46; x.lineWidth = 7; x.strokeStyle = p.pal[this.color - 1] || '#6b5ce0'; x.beginPath(); x.arc(X, Y, R, 0, 7); x.stroke(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.beginPath(); x.arc(X, Y, R - 4.5, 0, 7); x.stroke(); }
    if (more || this.fx.length || this.rings.length) this.dirty();
  }
}
