// Soft plucked tones in a wide echo. The position in the picture chooses the note,
// so a wipe across the canvas sounds like a harp.
import { setting } from './store.js';
let ctx, bus, rest, on = setting('sound') === '1', last = 0, lastNote = -1;
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: every combination sounds calm
const hz = i => 146.83 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  const out = ctx.createGain(); out.gain.value = .5;
  const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination);
  const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * .25; d[i] = lp * (1 - i / len) ** 3.2; } }
  const rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55;
  bus = ctx.createGain(); bus.connect(out); bus.connect(rev); rev.connect(wet).connect(out);
}
function pluck(f, when = 0, vol = .16, dur = 1.7) {
  const t = ctx.currentTime + when;
  for (const [mul, type, v, d] of [[1, 'sine', 1, dur], [2, 'sine', .22, dur * .5], [3.01, 'triangle', .05, dur * .22]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f * mul;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(bus); o.start(t); o.stop(t + d + .05);
  }
}
// Saves battery: the audio engine sleeps once the echo has faded, and wakes with the next tone.
const sleep = () => { clearTimeout(rest); if (ctx?.state === 'running') ctx.suspend().catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); });
const ready = () => { if (!on) return false; init(); if (!ctx) return false; if (ctx.state !== 'running') ctx.resume().catch(() => {}); clearTimeout(rest); rest = setTimeout(sleep, 8000); return true; };
export const isOn = () => on;
export function setOn(v) { on = v; setting('sound', v ? '1' : '0'); if (!v) sleep(); if (v && ready()) [5, 9, 12].forEach((n, i) => pluck(hz(n), i * .14)); }
export function paint(x, y) { // x, y from 0 to 1
  const now = performance.now(); if (now - last < 95 || !ready()) return;
  let n = 5 + Math.round(x * 7 + (1 - y) * 4); if (n === lastNote) n += Math.random() < .5 ? 1 : 2;
  last = now; lastNote = n; pluck(hz(n), 0, .11 + Math.random() * .03);
}
export const select = () => ready() && pluck(hz(7), 0, .07, .7);
export const colorDone = () => ready() && [5, 7, 9, 12].forEach((n, i) => pluck(hz(n), i * .1, .12));
export const pictureDone = () => ready() && [0, 5, 7, 9, 10, 12, 14, 15].forEach((n, i) => pluck(hz(n), i * .19, .14, 3));
