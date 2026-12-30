import { canvas, tones, unpack } from './picture.js';
const DARK = [88, 80, 122], still = matchMedia('(prefers-reduced-motion: reduce)');
const RESTING = 600; // ms
const ease = t => 1 - (1 - t) ** 3;
const join = (a, b) => a && b ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : a || b;

// The colouring canvas: view (zoom and pan), wiping, bucket, hint and replay.
export class Painter {
  constructor(el, on) {
    this.el = el; this.x = el.getContext('2d'); this.on = on; this.ptr = new Map(); this.still = new Map(); this.view = { s: 1, x: 0, y: 0 };
    this.tool = 'pen'; this.color = 0; this.fx = []; this.rings = []; this.touched = [];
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
    this.run = (this.run || 0) + 1; this.fx = []; this.rings = []; this.ptr.clear(); this.mode = null; this.anim = null; this.locked = !!done; this.sprites = null; this.last = null; this.touched = [];
    this.t0 = performance.now() + 650; this.pale = done || still.matches ? 1 : 0; // first the grey picture, then the numbers
    this.stale = true; this.resize(true);
  }
  close() { this.run++; this.p = null; this.ptr.clear(); }
  resize(fit) {
    const r = this.el.getBoundingClientRect(); if (!r.width || !this.p) return;
    const was = !this.W || this.view.s <= this.fit * 1.02, dpr = Math.min(2.5, devicePixelRatio || 1);
    const cx = this.W ? (this.W / 2 - this.view.x) / this.view.s : 0, cy = this.H ? (this.H / 2 - this.view.y) / this.view.s : 0;
    this.W = r.width; this.H = r.height; this.dpr = dpr; this.el.width = Math.round(r.width * dpr); this.el.height = Math.round(r.height * dpr);
    const { w, h } = this.p, side = this.W > 700 && innerWidth > innerHeight ? 200 : 28; // held sideways, the tools stand beside the picture
    this.fit = Math.min((this.W - side) / w, (this.H - 24) / h); this.max = Math.max(54, this.fit);
    if (fit === true || was) this.view = this.home(); else { this.view.x = this.W / 2 - cx * this.view.s; this.view.y = this.H / 2 - cy * this.view.s; this.clamp(); }
    this.sprites = null; this.last = null; this.draw(); this.dirty();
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
    const [x, y] = this.pos(e), now = performance.now();
    // A finger that has not moved for a while does not count: a thumb holding the tablet, or one whose lifting iOS never reported.
    // Otherwise every new touch would be the second finger of a zoom, and painting would be stuck.
    for (const id of this.ptr.keys()) if (now - this.still.get(id)[2] > RESTING) { this.ptr.delete(id); clearTimeout(this.wait); this.finger = null; }
    this.ptr.set(e.pointerId, [x, y]); this.still.set(e.pointerId, [x, y, now]); this.touch = e.pointerType !== 'mouse';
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
    const o = this.ptr.get(e.pointerId); if (!o || !this.p) return; const [x, y] = this.pos(e), q = this.still.get(e.pointerId);
    if (Math.hypot(x - q[0], y - q[1]) > 8) this.still.set(e.pointerId, [x, y, performance.now()]);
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
    if (!this.ptr.size) { if (this.moved && this.mode !== 'paint') this.last = null; /* one clean drawing after sliding */ this.mode = null; this.finger = null; } this.dirty();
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
    this.filled[k] = 1; this.order.push(k); this.left[v]--; this.touched.push(k); this.fx.push([k, performance.now() + delay]); this.dirty();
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
  dirty() { if (!this.raf && this.p) this.raf = requestAnimationFrame(t => { this.raf = 0; if (t - this.shown < 10) return this.dirty(); this.shown = t; this.draw(t); }); } // at most 60 pictures a second, also on 120 Hz screens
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
  render(g, { s, X, Y }, S, x0, y0, x1, y1) { // paper, picture and numbers inside one rectangle of the sheet
    const { p, dpr } = this, M = 9 * dpr; if (x1 <= x0 || y1 <= y0) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.clearRect(x0, y0, x1 - x0, y1 - y0); g.imageSmoothingEnabled = false;
    const paper = (dy, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X - M, Y - M + dy, p.w * S + 2 * M, p.h * S + 2 * M, 14 * dpr); g.fill(); }; paper(4 * dpr, '#ebc458'); paper(0, '#fff'); // white sheet under the picture
    g.drawImage(this.base, X, Y, p.w * S, p.h * S);
    if (s >= 8 && !this.locked && this.pale > .3) {
      g.globalAlpha = Math.min(1, (this.pale - .3) / .7) * Math.min(1, (s - 7) / 3); const z = Math.ceil(S), cell = (v, n) => Math.max(0, Math.min(n - 1, v));
      const c0 = cell(Math.floor((x0 - X) / S) - 1, p.w), c1 = cell(Math.floor((x1 - X) / S) + 1, p.w), r0 = cell(Math.floor((y0 - Y) / S) - 1, p.h), r1 = cell(Math.floor((y1 - Y) / S) + 1, p.h);
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const k = j * p.w + i, v = p.cells[k]; if (v && !this.filled[k]) g.drawImage(this.sprite(v, +(v === this.color), z), Math.round(X + i * S), Math.round(Y + j * S)); }
    }
    g.restore();
  }
  draw(t = performance.now()) {
    if (!this.p || !this.W) return; const { x, dpr, p } = this; let more = false;
    if (this.pale < 1) { this.pale = Math.min(1, Math.max(0, (t - this.t0) / 550)); this.stale = true; more = true; }
    if (this.anim) { const { a, b, t: t1, ms } = this.anim, k = ease(Math.min(1, Math.max(0, (t - t1) / ms))), s = a.s * (b.s / a.s) ** k, q = b.s === a.s ? k : (s - a.s) / (b.s - a.s); this.view = { s, x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q }; if (k >= 1) { this.anim = null; this.view = { ...b }; this.on.view?.(); } else more = true; }
    const { s, x: vx, y: vy } = this.view, S = s * dpr, snap = v => this.anim ? v : Math.round(v), W = this.el.width, H = this.el.height;
    const K = { s, X: snap(vx * dpr), Y: snap(vy * dpr), locked: this.locked }, L = this.last, sheet = this.sheet ||= canvas(W, H), g = this.sx ||= sheet.getContext('2d');
    if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; this.last = null; }
    // Saves battery: the sheet keeps the finished drawing, and only what changed is drawn again.
    const dx = L ? K.X - L.X : 0, dy = L ? K.Y - L.Y : 0; let area = null;
    if (this.stale || !this.last || L.s !== s || L.locked !== K.locked || dx % 1 || dy % 1 || Math.abs(dx) >= W || Math.abs(dy) >= H) {
      if (this.stale) this.bake(); this.render(g, K, S, 0, 0, W, H); area = [0, 0, W, H];
    } else {
      if (dx || dy) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(sheet, dx, dy); g.globalCompositeOperation = 'source-over'; area = [0, 0, W, H];
        if (dx) this.render(g, K, S, dx > 0 ? 0 : W + dx, 0, dx > 0 ? dx : W, H); if (dy) this.render(g, K, S, 0, dy > 0 ? 0 : H + dy, W, dy > 0 ? dy : H);
      }
      if (this.touched.length) {
        let a = 1e9, b = 1e9, c = -1, d = -1;
        for (const k of this.touched) { const i = k % p.w, j = k / p.w | 0; this.bx.fillStyle = p.pal[p.cells[k] - 1]; this.bx.fillRect(i, j, 1, 1); a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); d = Math.max(d, j); }
        const r = [Math.floor(K.X + a * S) - 1, Math.floor(K.Y + b * S) - 1, Math.ceil(K.X + (c + 1) * S) + 1, Math.ceil(K.Y + (d + 1) * S) + 1]; this.render(g, K, S, ...r); area = join(area, r);
      }
    }
    this.touched = []; this.last = K;
    // what moves above the sheet: sparkling cells, hint rings and the ring around the finger
    let over = null; const add = (X, Y, r) => { over = join(over, [Math.floor((X - r) * dpr) - 2, Math.floor((Y - r) * dpr) - 2, Math.ceil((X + r) * dpr) + 2, Math.ceil((Y + r) * dpr) + 2]); };
    this.fx = this.fx.filter(([k, t1]) => { const a = (t - t1) / 420; if (a >= 1 || (a >= 0 && still.matches)) return false; if (a >= 0) add(vx + (k % p.w + .5) * s, vy + ((k / p.w | 0) + .5) * s, s * .7); return true; });
    this.rings = this.rings.filter(([X, Y, t1]) => { if (t - t1 >= 2600) return false; add(vx + X * s, vy + Y * s, s * .8 + 42); return true; });
    const finger = this.touch && this.finger; if (finger) add(...finger, 50);
    area = join(join(area, over), this.over); this.over = over;
    if (area) {
      const a = Math.max(0, area[0]), b = Math.max(0, area[1]), w = Math.min(W, area[2]) - a, h = Math.min(H, area[3]) - b;
      x.setTransform(1, 0, 0, 1, 0, 0); if (w > 0 && h > 0) { x.clearRect(a, b, w, h); x.drawImage(sheet, a, b, w, h, a, b, w, h); }
    }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const [k, t1] of this.fx) { const a = (t - t1) / 420; if (a < 0) continue; const X = vx + (k % p.w + .5) * s, Y = vy + ((k / p.w | 0) + .5) * s, q = s * (1 + .35 * Math.sin(a * Math.PI)); x.fillStyle = p.pal[p.cells[k] - 1]; x.fillRect(X - q / 2, Y - q / 2, q, q); x.fillStyle = `rgba(255,255,255,${.65 * (1 - a)})`; x.fillRect(X - q / 2, Y - q / 2, q, q); }
    for (const [X, Y, t1] of this.rings) { const pulse = still.matches ? .5 : ((t - t1) / 2600 * 3.2) % 1; x.strokeStyle = p.pal[this.color - 1] || '#6b5ce0'; x.lineWidth = 5; x.globalAlpha = 1 - pulse * .8; x.beginPath(); x.arc(vx + X * s, vy + Y * s, s * .8 + 8 + pulse * 30, 0, 7); x.stroke(); x.globalAlpha = 1; }
    if (finger) { const [X, Y] = finger, R = 46; x.lineWidth = 7; x.strokeStyle = p.pal[this.color - 1] || '#6b5ce0'; x.beginPath(); x.arc(X, Y, R, 0, 7); x.stroke(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.beginPath(); x.arc(X, Y, R - 4.5, 0, 7); x.stroke(); }
    if (more || this.fx.length || this.rings.length) this.dirty();
  }
}
