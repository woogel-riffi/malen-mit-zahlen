// Offline use: serve from the cache at once, fetch the newer version in the background.
const NAME = 'malen-v12';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'fonts/lexend.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', ...['app', 'color', 'icons', 'logo', 'painter', 'photo', 'picture', 'pictures', 'sound', 'store', 'tab-icons'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('malen-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const c = caches.open(NAME), fresh = c.then(async k => { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) await k.put(e.request, r.clone()); return r; });
  e.waitUntil(fresh.catch(() => {})); e.respondWith(c.then(async k => (await k.match(e.request, { ignoreSearch: true })) || fresh));
});
