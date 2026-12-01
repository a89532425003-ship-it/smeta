// Смета плотника — работа без интернета.
// Копии файлов лежат и в кэше, и в IndexedDB: на этом сайте могут жить другие приложения, и их обновление может стереть чужой кэш.
const CACHE = 'smeta-v1.2.0';
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./vendor/html2pdf.bundle.min.js", "./fonts/fonts.css", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./fonts/fira-sans-condensed-cyrillic-600-normal.woff2", "./fonts/fira-sans-condensed-cyrillic-700-normal.woff2", "./fonts/fira-sans-condensed-latin-600-normal.woff2", "./fonts/fira-sans-condensed-latin-700-normal.woff2", "./fonts/fira-sans-condensed-latin-ext-600-normal.woff2", "./fonts/fira-sans-condensed-latin-ext-700-normal.woff2", "./fonts/fira-sans-cyrillic-400-normal.woff2", "./fonts/fira-sans-cyrillic-500-normal.woff2", "./fonts/fira-sans-cyrillic-600-normal.woff2", "./fonts/fira-sans-cyrillic-700-normal.woff2", "./fonts/fira-sans-latin-400-normal.woff2", "./fonts/fira-sans-latin-500-normal.woff2", "./fonts/fira-sans-latin-600-normal.woff2", "./fonts/fira-sans-latin-700-normal.woff2", "./fonts/fira-sans-latin-ext-400-normal.woff2", "./fonts/fira-sans-latin-ext-500-normal.woff2", "./fonts/fira-sans-latin-ext-600-normal.woff2", "./fonts/fira-sans-latin-ext-700-normal.woff2"];
const DBN = 'smeta-sw', ST = 'files';
const idb = () => new Promise((res, rej) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbPut = (k, v) => idb().then(db => new Promise((res, rej) => { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }));
const idbGet = k => idb().then(db => new Promise((res, rej) => { const t = db.transaction(ST, 'readonly'); const q = t.objectStore(ST).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
const key = u => { const p = new URL(u, self.registration.scope).pathname; return p.endsWith('/') ? p + 'index.html' : p; };
const late = ms => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
async function keep(url, res) {
  const r1 = res.clone(), r2 = res.clone();
  try { const c = await caches.open(CACHE); await c.put(new Request(url), r1); } catch (e) { /* кэш недоступен */ }
  try { await idbPut(key(url), { b: await r2.arrayBuffer(), t: res.headers.get('content-type') || '' }); } catch (e) { /* IndexedDB недоступна */ }
}
async function fromStore(url) {
  try { const m = await caches.match(url, { ignoreSearch: true }); if (m) return m; } catch (e) { /* нет кэша */ }
  try { const v = await idbGet(key(url)); if (v) return new Response(v.b, { status: 200, headers: { 'content-type': v.t } }); } catch (e) { /* нет копии */ }
  return null;
}
self.addEventListener('install', e => {
  e.waitUntil(Promise.all(ASSETS.map(a => { const u = new URL(a, self.registration.scope).href; return fetch(u, { cache: 'reload' }).then(r => r.ok ? keep(u.endsWith('/') ? u + 'index.html' : u, r) : null).catch(() => null); })).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('smeta-') === 0 && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const url = new URL(r.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || url.pathname.indexOf(scope.pathname) !== 0) return;
  if (r.mode === 'navigate') {
    const idx = new URL('./index.html', scope).href;
    e.respondWith(Promise.race([fetch(r), late(3500)]).then(res => { if (res && res.ok) keep(idx, res.clone()); return res; }).catch(() => fromStore(idx).then(m => m || fetch(r))));
    return;
  }
  e.respondWith(fromStore(r.url).then(m => m || fetch(r).then(res => { if (res && res.ok) keep(r.url, res.clone()); return res; })));
});
