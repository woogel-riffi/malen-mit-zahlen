import gallery from './pictures.js';
import icons from './icons.js';
import tabIcons from './tab-icons.js';
import { inkOn } from './color.js';
import { thumb, total, finished, mascot, sheet as template } from './picture.js';
import { Painter } from './painter.js';
import { logo } from './logo.js';
import * as store from './store.js';
import * as sound from './sound.js';
import * as photo from './photo.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in n && k !== 'list' ? n[k] = v : n.setAttribute(k, v); n.append(...kids); return n; };
const btn = (icon, text, onclick, cls = '') => el('button', { className: 'btn ' + cls, type: 'button', innerHTML: icons[icon] || '', onclick }, el('span', { textContent: text }));
const shelf = $('#shelf'), studio = $('#studio'), content = $('#content'), tabs = $('#tabs'), dlg = $('#sheet'), palette = $('#palette');
const say = t => { $('#live').textContent = t; };
let toastT; const toast = (t, ms = 2600) => { const n = $('#toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove('on'), ms); };
const byId = id => gallery.find(p => p.id === id) || store.photos().find(p => p.id === id);
// The claude.ai build cannot print, and saves files through the viewer.
const hosted = document.documentElement.dataset.host === 'claude';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

$$('[data-act=settings]').forEach(b => { b.innerHTML = icons.gear; }); $('.back').innerHTML = icons.back;
$('[data-tool=wide]').innerHTML = icons.wide; $('[data-tool=bucket]').innerHTML = icons.bucket; $('[data-act=fit]').innerHTML = icons.fit; $('[data-act=hint]').innerHTML = icons.hint;
tabs.innerHTML = [['#bilder', 'Malen'], ['#foto', 'Foto'], ['#meine', 'Meine Bilder']].map(([h, t]) => `<a href="${h}"><span>${t}</span></a>`).join('');
[byId('fuchs'), ...tabIcons].forEach((p, i) => tabs.children[i].prepend(mascot(p, !i)));

// --- library ----------------------------------------------------------------
function card(p) {
  const g = store.progress(p.id), n = g?.order.length || 0, share = n / total(p), state = g?.done ? 'fertig' : n ? Math.max(1, Math.floor(share * 100)) + ' Prozent ausgemalt' : 'noch nicht begonnen';
  const c = el('button', { className: 'card', type: 'button', ariaLabel: `${p.title}, ${state}`, onclick: () => { location.hash = '#bild-' + p.id; } }, thumb(p, g?.order, g?.done));
  if (g?.done) c.append(el('span', { className: 'tick', innerHTML: icons.tick }));
  else if (n) { const i = el('i'); i.style.width = Math.max(4, share * 100) + '%'; c.append(el('span', { className: 'bar' }, i)); }
  return c;
}
const section = (title, list) => list.length ? [el('h2', { textContent: title }), el('div', { className: 'grid' }, ...list.map(card))] : [];
function showGallery() {
  const list = gallery.filter(p => !p.old).sort((a, b) => total(a) - total(b));
  content.replaceChildren(...section('Kleine Bilder', list.filter(p => total(p) < 1700)), ...section('Mittlere Bilder', list.filter(p => total(p) >= 1700 && total(p) < 3400)), ...section('Riesige Bilder', list.filter(p => total(p) >= 3400)));
}
function showMine() {
  const ph = store.photos(), all = [...gallery, ...ph], pr = p => store.progress(p.id), recent = (a, b) => pr(b).t - pr(a).t;
  const going = all.filter(p => pr(p)?.order.length && !pr(p).done).sort(recent), done = all.filter(p => pr(p)?.done).sort(recent), fresh = ph.filter(p => !pr(p)?.order.length);
  const parts = [...section('Hier geht es weiter', going), ...section('Neue Fotos', fresh), ...section('Fertig gemalt', done)];
  content.replaceChildren(...(parts.length ? parts : [el('div', { className: 'empty' }, el('h2', { textContent: 'Noch keine Bilder gemalt' }), el('p', { textContent: 'Such dir ein Bild aus. Hier findest du es dann wieder.' }), btn('', 'Bild aussuchen', () => { location.hash = '#bilder'; }, 'main'))]));
}

// --- photo import -------------------------------------------------------------
const LEVELS = [['Leicht', 32, 10, 17], ['Mittel', 48, 16, 11.4], ['Fein', 64, 22, 8.5], ['Superfein', 96, 28, 5.7]];
function showPhoto(src) {
  const input = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = input.files[0]; if (!f) return; try { showPhoto(await photo.read(f)); } catch { toast('Dieses Bild lässt sich nicht öffnen. Nimm ein Foto im Format JPG oder PNG.'); } input.value = ''; } });
  if (!src) { content.replaceChildren(el('div', { className: 'empty' }, el('h2', { textContent: 'Aus einem Foto ein Ausmalbild machen' }), el('p', { textContent: 'Am besten klappt es mit einem Motiv, das gross und gut zu sehen ist. Das Foto bleibt auf diesem Gerät.' }), btn('photo', 'Foto auswählen', () => input.click(), 'main'), input)); return; }
  let level = 1, pic, crop = { size: Math.min(src.width, src.height) }; crop.x = (src.width - crop.size) / 2; crop.y = (src.height - crop.size) / 2;
  const raw = el('canvas', { width: 640, height: 640 }), px = el('canvas', { className: 'px' }), box = el('div', { className: 'crop', role: 'img', ariaLabel: 'Bildausschnitt: ziehen zum Verschieben, zwei Finger zum Vergrössern' }, raw, px), ptr = new Map(); let later;
  const make = () => { pic = photo.pixelate(src, crop, LEVELS[level][1], LEVELS[level][2]); box.classList.remove('moving'); if (!pic) return; const t = thumb(pic, null, true); px.width = t.width; px.height = t.height; px.getContext('2d').drawImage(t, 0, 0); info.textContent = `${pic.pal.length} Farben, ${total(pic).toLocaleString('de-CH')} Felder`; };
  const move = () => { crop.size = Math.min(src.width, src.height, Math.max(60, crop.size)); crop.x = Math.max(0, Math.min(src.width - crop.size, crop.x)); crop.y = Math.max(0, Math.min(src.height - crop.size, crop.y)); const x = raw.getContext('2d'); x.clearRect(0, 0, 640, 640); x.drawImage(src, crop.x, crop.y, crop.size, crop.size, 0, 0, 640, 640); box.classList.add('moving'); clearTimeout(later); later = setTimeout(make, 260); };
  const scale = (f, X, Y) => { const r = box.getBoundingClientRect(), u = (X - r.left) / r.width, v = (Y - r.top) / r.height, s = Math.min(src.width, src.height, Math.max(60, crop.size / f)); crop.x += (crop.size - s) * u; crop.y += (crop.size - s) * v; crop.size = s; };
  box.onpointerdown = e => { box.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); };
  box.onpointermove = e => { const o = ptr.get(e.pointerId); if (!o) return; const before = [...ptr.values()]; ptr.set(e.pointerId, [e.clientX, e.clientY]); const now = [...ptr.values()], u = crop.size / box.clientWidth / now.length; crop.x -= (e.clientX - o[0]) * u; crop.y -= (e.clientY - o[1]) * u; if (now.length === 2) { const d = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); scale(d(now) / Math.max(10, d(before)), (now[0][0] + now[1][0]) / 2, (now[0][1] + now[1][1]) / 2); } move(); };
  box.onpointerup = box.onpointercancel = e => ptr.delete(e.pointerId);
  box.addEventListener('wheel', e => { e.preventDefault(); scale(Math.exp(-e.deltaY * .003), e.clientX, e.clientY); move(); }, { passive: false });
  const info = el('p'), seg = el('div', { className: 'seg' }, ...LEVELS.map(([t, , , q], i) => { const s = el('i'); s.style.setProperty('--q', q + 'px'); return el('button', { type: 'button', ariaPressed: String(i === level), onclick: () => { level = i; $$('button', seg).forEach((b, j) => { b.ariaPressed = String(i === j); }); make(); } }, s, t); }));
  const go = async () => { if (!pic) return; const p = { id: 'foto-' + Date.now().toString(36), title: 'Mein Foto', w: pic.w, h: pic.h, pal: pic.pal, cells: pic.cells, created: Date.now() }; try { await store.savePhoto(p); } catch (e) { unsaved(e); } location.hash = '#bild-' + p.id; };
  content.replaceChildren(el('div', { className: 'import ready' }, box, el('div', { className: 'controls' }, el('fieldset', {}, el('legend', { textContent: 'Wie fein soll das Bild werden?' }), seg), info, el('div', { className: 'row' }, btn('', 'Losmalen', go, 'main'), btn('photo', 'Anderes Foto', () => input.click())), input)));
  raw.getContext('2d').drawImage(src, crop.x, crop.y, crop.size, crop.size, 0, 0, 640, 640); make();
}

// --- colouring ----------------------------------------------------------------
let cur, saveT, busy;
const painter = new Painter($('#stage'), { fill: onFill, view: () => { $('[data-act=fit]').disabled = !painter.zoomed; } });
// Say it once per visit, and only call the storage full when it is.
let warned = false; const unsaved = e => { if (warned) return; warned = true; toast(e?.name === 'QuotaExceededError' ? 'Der Speicher ist voll. Lösche ein altes Foto, damit wieder gesichert wird.' : `Sichern klappt gerade nicht. Du kannst weitermalen, aber lass die Seite offen. (${e?.name || 'Fehler'})`, 7000); };
const save = () => { clearTimeout(saveT); saveT = 0; if (cur) store.saveProgress(cur.id, painter.order, cur.done, elapsed()).then(() => { warned = false; }, unsaved); };
// --- stopwatch: always counts quietly, and shows only when it is switched on ---
const timed = () => store.setting('timer') === '1', clock = $('.clock'); let ticker, shown = false;
const elapsed = () => cur.ms + (cur.from ? performance.now() - cur.from : 0);
const run = () => { if (cur && !cur.done && !cur.from && painter.order.length && !document.hidden) cur.from = performance.now(); };
const pause = () => { if (cur?.from) { cur.ms = elapsed(); cur.from = 0; saveT ||= 1; } }; // 1: something to save
const span = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), two = n => String(n).padStart(2, '0'); return (h ? h + ':' + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + two(s % 60); };
function showClock() {
  clearTimeout(ticker); clock.hidden = !timed() || !cur || cur.done; if (clock.hidden) return;
  clock.classList.toggle('open', shown); clock.ariaPressed = String(shown); clock.innerHTML = icons.clock;
  if (shown) { const t = el('span'); clock.append(t); const tick = () => { if (!cur) return; const ms = elapsed(); t.textContent = span(ms); ticker = setTimeout(tick, document.hidden || !cur.from ? 1000 : 1010 - ms % 1000); }; tick(); }
}
clock.onclick = () => { shown = !shown; showClock(); };
function openPicture(p) {
  const g = store.progress(p.id); cur = { id: p.id, p, done: !!g?.done, ms: store.time(p.id), from: 0 }; busy = false; shown = false; $('#stage').style.marginBottom = '';
  studio.classList.toggle('done', cur.done); $('#finish').hidden = !cur.done; $('#stage').ariaLabel = p.title; setTool('pen');
  painter.open(p, g?.order || [], cur.done); palette.replaceChildren(); $('[data-act=fit]').disabled = true;
  run(); showClock(); if (cur.done) return showFinish();
  p.pal.forEach((c, i) => { if (!painter.left[i + 1]) return; const b = el('button', { className: 'pot', type: 'button', textContent: i + 1, onclick: () => { pick(i + 1); sound.select(); } }); b.dataset.n = i + 1; b.style.cssText = `--c:${c};--t:${inkOn(c)}`; palette.append(b); });
  palette.scrollLeft = 0; pick(+palette.firstChild?.dataset.n);
}
const pot = n => $(`.pot[data-n="${n}"]`, palette);
function ring(n) { const b = pot(n); if (!b) return; const q = Math.floor(100 - painter.left[n] / painter.count[n] * 100) + '%'; if (b.q !== q) b.style.setProperty('--p', b.q = q); b.ariaLabel = `Farbe ${n}, noch ${painter.left[n]} Felder`; }
function pick(n) {
  if (!n) return; painter.setColor(n); $$('.pot', palette).forEach(b => { b.ariaPressed = String(+b.dataset.n === n); ring(+b.dataset.n); });
  const b = pot(n); palette.scrollTo({ left: b.offsetLeft - palette.clientWidth / 2 + 31, behavior: calm() ? 'auto' : 'smooth' });
}
let ringRaf;
function onFill(k, n) {
  run();
  sound.paint((k % cur.p.w) / cur.p.w, (k / cur.p.w | 0) / cur.p.h); saveT ||= setTimeout(save, 3000);
  if (!ringRaf) ringRaf = requestAnimationFrame(() => { ringRaf = 0; ring(painter.color); });
  if (painter.left[n]) return;
  const b = pot(n), id = cur; if (painter.left.every(v => !v)) return complete();
  sound.colorDone(); say(`Farbe ${n} ist fertig`); b.innerHTML = icons.tick; b.disabled = true;
  setTimeout(() => { if (cur !== id) return; b.classList.add('gone'); setTimeout(() => b.remove(), 320);
    if (painter.color === n) { const open = $$('.pot', palette).map(q => +q.dataset.n).filter(q => painter.left[q]); pick(open.find(q => q > n) || open[0]); } }, 750);
}
async function complete() {
  const me = cur; pause(); const old = store.record(cur.id); cur.done = true; cur.fresh = old === undefined ? 'first' : cur.ms < old ? 'best' : ''; if (cur.fresh) store.saveRecord(cur.id, cur.ms).catch(unsaved); save(); showClock(); busy = true; painter.locked = true; studio.classList.add('done'); $('#finish').hidden = true; say(`${cur.p.title} ist fertig`);
  sound.pictureDone(); await new Promise(r => setTimeout(r, calm() ? 100 : 900)); if (cur !== me) return;
  if (!calm()) { await painter.replay(); if (cur !== me) return; confetti(cur.p.pal); }
  busy = false; showFinish();
}
function showFinish() {
  const f = $('#finish'), p = cur.p; f.hidden = false;
  const t = timed();
  f.replaceChildren(...(t ? [el('p', { className: 'time' }, el('b', { textContent: 'Zeit ' + span(cur.ms) }), el('span', { textContent: cur.fresh === 'best' ? 'Neuer Rekord!' : 'Rekord ' + span(store.record(cur.id)) }))] : []), btn('back', 'Weitere Bilder', () => { location.hash = '#bilder'; }, 'main'), btn('play', 'Film ab', async () => { if (busy) return; busy = true; const me = cur; const ok = await painter.replay(); if (me === cur) busy = false; if (ok && me === cur && !calm()) confetti(p.pal); }), btn('save', 'Bild sichern', () => share(p)), ...(hosted ? [] : [btn('print', 'Drucken', () => print(p, true))]), ...(t ? [btn('again', 'Nochmal malen', again)] : []));
  if (t) { $('#stage').style.marginBottom = f.offsetHeight + 'px'; if (cur.fresh === 'best') say('Neuer Rekord'); }
}
const again = () => { const p = cur.p; confirmHold('Nochmal malen?', 'Das Bild wird wieder grau. Dein Rekord bleibt.', async () => { clearTimeout(saveT); saveT = 0; await store.restart(p.id); openPicture(p); }, 'Zum Starten gedrückt halten'); };
const setTool = t => { painter.tool = t; $$('[data-tool]').forEach(b => { b.ariaPressed = String(b.dataset.tool === t); }); };
$$('[data-tool]').forEach(b => { b.onclick = () => setTool(painter.tool === b.dataset.tool ? 'pen' : b.dataset.tool); });
$('[data-act=fit]').onclick = () => painter.fly(painter.home()); $('[data-act=hint]').onclick = () => painter.hint();
$('.back').onclick = () => { location.hash = back; };

// --- save, print, confetti ------------------------------------------------------
async function share(p) {
  const blob = await new Promise(r => finished(p).toBlob(r, 'image/png')), file = new File([blob], p.title.replace(/\s+/g, '-') + '.png', { type: 'image/png' });
  if (hosted) {
    const d = await window.claude?.use?.('downloads'); if (!d) return toast('Sichern geht hier nicht. Mach einen Screenshot.');
    try { await d.save({ filename: file.name, data: blob }); } catch { toast('Das Bild wurde nicht gesichert.'); } return;
  }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast('Das hat nicht geklappt. Versuch es noch einmal.'); } return; }
  const a = el('a', { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Bild gesichert');
}
async function print(p, colored) {
  await document.fonts.load('500 20px Lexend'); const blob = await new Promise(r => (colored ? finished(p, 2400) : template(p)).toBlob(r, 'image/png')), img = el('img', { src: URL.createObjectURL(blob), alt: p.title });
  await img.decode().catch(() => {}); $('#print').replaceChildren(img); dlg.close(); window.print();
}
function confetti(colors) {
  const c = $('#confetti'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, t0 = performance.now();
  const bits = Array.from({ length: 150 }, (_, i) => ({ x: W * (i % 2 ? .02 : .98), y: H * .72, vx: (i % 2 ? 1 : -1) * (2 + Math.random() * 10) * Math.max(.6, W / 1100), vy: -(9 + Math.random() * 13) * Math.max(.7, H / 900), s: 7 + Math.random() * 9, c: colors[i % colors.length] })); let last = t0;
  const step = t => { const d = Math.min(2.5, (t - last) / 16.7); last = t; x.clearRect(0, 0, W, H); for (const b of bits) { b.vy += .32 * d; b.vx *= .99 ** d; b.x += b.vx * d; b.y += b.vy * d; x.fillStyle = b.c; x.fillRect(b.x, b.y, b.s, b.s); } if (t - t0 < 4200) requestAnimationFrame(step); else x.clearRect(0, 0, W, H); };
  requestAnimationFrame(step);
}

// --- settings ---------------------------------------------------------------------
function dialog(title, ...kids) {
  dlg.replaceChildren(el('header', {}, el('h2', { textContent: title }), el('button', { className: 'round', type: 'button', ariaLabel: 'Schliessen', innerHTML: icons.close, onclick: () => dlg.close() })), el('div', { className: 'list' }, ...kids)); if (!dlg.open) dlg.showModal();
}
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
$$('[data-act=settings]').forEach(b => { b.onclick = settings; });
function toggle(text, get, set) { const b = btn('', text, () => { set(!get()); b.ariaChecked = String(get()); }, 'switch'); b.setAttribute('role', 'switch'); b.ariaChecked = String(get()); b.append(el('i')); return b; }
const credits = () => el('p', { className: 'credits', innerHTML: 'Strand mit Palmen: Foto von Peter Gill, <a href="https://commons.wikimedia.org/wiki/File:Bora_Bora_-_panoramio_-_Peter_Gill.jpeg" target="_blank" rel="noopener">Wikimedia Commons</a>, <a href="https://creativecommons.org/licenses/by/3.0/deed.de" target="_blank" rel="noopener">CC BY 3.0</a>, als Pixelbild bearbeitet, mit gezeichnetem Meer und Boot.<br>Clownfisch: Foto von Dmitry Domrin, <a href="https://commons.wikimedia.org/wiki/File:Clownfish_among_anemone_tentacles.jpg" target="_blank" rel="noopener">Wikimedia Commons</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noopener">CC BY 4.0</a>, als Pixelbild bearbeitet.' });
function settings() {
  const sw = [toggle('Leise Klänge', sound.isOn, sound.setOn), toggle('Stoppuhr', timed, v => { store.setting('timer', v ? '1' : '0'); showClock(); if (cur?.done && !busy) { $('#stage').style.marginBottom = ''; showFinish(); } })];
  if (!cur) return dialog('Einstellungen', ...sw, btn('trash', 'Allen Fortschritt löschen', () => confirmHold('Allen Fortschritt löschen?', 'Alle ausgemalten Bilder werden wieder grau, und die Rekorde verschwinden. Deine Fotos bleiben erhalten.', async () => { await store.clearAll(); toast('Fortschritt gelöscht'); route(); }), 'warn'), credits());
  const p = cur.p, list = [...sw]; if (!hosted) list.push(btn('print', 'Leeres Ausmalbild drucken', () => print(p, false)));
  if (painter.order.length) list.push(btn('again', 'Dieses Bild neu beginnen', () => confirmHold('Neu beginnen?', 'Alle Farben in diesem Bild verschwinden.', async () => { clearTimeout(saveT); saveT = 0; await store.restart(p.id); openPicture(p); })));
  if (p.created) list.push(btn('trash', 'Dieses Foto löschen', () => confirmHold('Foto löschen?', 'Das Ausmalbild wird von diesem Gerät entfernt.', async () => { clearTimeout(saveT); saveT = 0; cur = null; await store.deletePhoto(p.id); location.hash = '#meine'; }), 'warn'));
  dialog(p.title, ...list);
}
// Pressing and holding protects against curious little fingers.
function confirmHold(title, text, action, label = 'Zum Löschen gedrückt halten') {
  const b = btn('', label, null, 'hold warn'); let t;
  const start = () => { if (t) return; b.classList.add('on'); t = setTimeout(async () => { dlg.close(); try { await action(); } catch { toast('Das hat nicht geklappt. Versuch es noch einmal.'); } }, 1600); }, stop = () => { clearTimeout(t); t = 0; b.classList.remove('on'); };
  b.onpointerdown = start; b.onpointerup = b.onpointerleave = b.onpointercancel = b.onblur = stop; b.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(); } }; b.onkeyup = stop; b.oncontextmenu = e => e.preventDefault();
  dialog(title, el('p', { textContent: text }), b, btn('', 'Abbrechen', () => dlg.close())); dlg.onclose = () => { stop(); dlg.onclose = null; };
}

// --- navigation ---------------------------------------------------------------------
let back = '#bilder'; const scroll = {}; let here;
function route() {
  const h = location.hash || '#bilder', id = h.match(/^#bild-(.+)/)?.[1], p = id && byId(id);
  if (here && !here.startsWith('#bild-')) scroll[here] = shelf.scrollTop;
  if (cur && (!p || cur.id !== id)) { pause(); if (saveT) save(); painter.close(); cur = null; showClock(); }
  if (dlg.open) dlg.close(); here = h; shelf.hidden = tabs.hidden = !!p; studio.hidden = !p;
  if (p) return openPicture(p);
  back = h === '#foto' ? '#meine' : h;
  $$('a', tabs).forEach(a => a.getAttribute('href') === h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  h === '#foto' ? showPhoto() : h === '#meine' ? showMine() : showGallery(); shelf.scrollTop = scroll[h] || 0;
}
addEventListener('hashchange', route);
for (const [t, n] of [['pagehide', window], ['visibilitychange', document]]) n.addEventListener(t, () => { if (t === 'visibilitychange' && !document.hidden) return run(); pause(); if (!saveT) return; if (cur) store.keep(cur.id, painter.order, cur.done, elapsed()); save(); });
addEventListener('pageshow', run);
addEventListener('keydown', e => {
  if (!cur || cur.done || dlg.open) return; const mid = [painter.W / 2, painter.H / 2], pans = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
  if (e.key === '+') painter.zoom(1.3, ...mid); else if (e.key === '-') painter.zoom(1 / 1.3, ...mid); else if (e.key === '0') painter.fly(painter.home()); else if (pans[e.key]) painter.pan(...pans[e.key]);
});

await Promise.all([store.load(), document.fonts.load('600 20px Lexend').catch(() => {})]);
logo($('#logo')); route(); navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) navigator.serviceWorker.register('sw.js');
