// Everything stays on this device. IndexedDB comes first; if it fails, localStorage takes over.
const mem = { progress: new Map(), photos: new Map() };
const slow = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new DOMException('No answer', 'TimeoutError')), ms))]);
let dbp;
const open = () => dbp ||= slow(new Promise((res, rej) => {
  const q = indexedDB.open('malen-mit-zahlen', 1);
  q.onupgradeneeded = () => { q.result.createObjectStore('progress'); q.result.createObjectStore('photos'); };
  q.onsuccess = () => { q.result.onclose = () => { dbp = null; }; q.onsuccess = null; res(q.result); };
  q.onerror = () => rej(q.error);
}), 4000);
async function once(store, mode, fn) {
  const db = await open();
  return slow(new Promise((res, rej) => { const t = db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error || new DOMException('Aborted', 'AbortError')); }), 6000);
}
// iOS drops the connection when the app sleeps, so a failed call gets a fresh connection and a second try
async function run(...a) {
  try { return await once(...a); } catch { const old = dbp; dbp = null; old?.then(d => d.close()).catch(() => {}); return once(...a); }
}

// --- backup in localStorage: typed arrays travel as base64 ---
const key = (s, id) => `mmz.${s}.${id}`;
const pack = v => JSON.stringify(v, (_, x) => ArrayBuffer.isView(x) ? { $: x.constructor.name, d: btoa(Array.from(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), c => String.fromCharCode(c)).join('')) } : x);
const unpack = t => JSON.parse(t, (_, x) => x?.$ ? new (x.$ === 'Uint16Array' ? Uint16Array : Uint8Array)(Uint8Array.from(atob(x.d), c => c.charCodeAt(0)).buffer) : x);
const backups = s => { try { return Object.keys(localStorage).filter(k => k.startsWith(key(s, ''))); } catch { return []; } };
const forget = k => { try { localStorage.removeItem(k); } catch { /* nothing stored */ } };

export async function load() {
  await Promise.all(['progress', 'photos'].map(async s => {
    try { const [k, v] = await Promise.all([run(s, 'readonly', o => o.getAllKeys()), run(s, 'readonly', o => o.getAll())]); k.forEach((id, i) => mem[s].set(id, v[i])); } catch { /* use the backup */ }
    for (const k of backups(s)) try { const id = k.slice(key(s, '').length), v = unpack(localStorage.getItem(k)), have = mem[s].get(id); if (!have || (v.t || 0) > (have.t || 0)) mem[s].set(id, v); } catch { /* unreadable backup */ }
  }));
}
async function put(s, id, v) {
  mem[s].set(id, v);
  try { await run(s, 'readwrite', o => o.put(v, id)); forget(key(s, id)); }
  catch (e) { try { localStorage.setItem(key(s, id), pack(v)); } catch { throw e; } }
}
async function del(s, id) { mem[s].delete(id); forget(key(s, id)); return run(s, 'readwrite', o => o.delete(id)); }
// progress = { order: Uint16Array of cell indexes in the order they were painted, done, t, ms: painting time }
export const progress = id => mem.progress.get(id);
export const saveProgress = (id, order, done, ms) => put('progress', id, { order: Uint16Array.from(order), done, ms, t: Date.now() });
// When the page closes there is no time to wait for the database: leave a copy that load() picks up. The next save removes it.
export const keep = (id, order, done, ms) => { try { localStorage.setItem(key('progress', id), pack({ order: Uint16Array.from(order), done, ms, t: Date.now() })); } catch { /* the normal save may still work */ } };
// Painted before the game kept time: counts as 30 minutes, which is easy to beat.
const UNKNOWN = 30 * 60e3;
export const time = id => { const g = progress(id); return g?.order.length ? g.ms ?? UNKNOWN : 0; };
const best = id => 'rekord.' + id; // records sit next to the progress
export const record = id => mem.progress.get(best(id))?.ms ?? (progress(id)?.done ? time(id) : undefined);
export const saveRecord = (id, ms) => put('progress', best(id), { ms, t: Date.now() });
export async function restart(id) { const ms = record(id); if (ms !== undefined) await saveRecord(id, ms); await clearProgress(id); }
export const clearProgress = id => del('progress', id);
export const clearAll = () => { mem.progress.clear(); backups('progress').forEach(forget); return run('progress', 'readwrite', o => o.clear()); };
export const photos = () => [...mem.photos.values()].sort((a, b) => b.created - a.created);
export const savePhoto = p => put('photos', p.id, p);
export const deletePhoto = async id => { await clearProgress(id); await del('progress', best(id)); await del('photos', id); };
export const setting = (k, v) => {
  try { if (v === undefined) return localStorage.getItem('mmz.' + k); localStorage.setItem('mmz.' + k, v); } catch { return null; }
};
