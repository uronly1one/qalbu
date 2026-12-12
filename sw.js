/* Qalbu App v1.4.1 — Service Worker. Hak cipta © 2026 Qalbu App (uronly1one). */
const VERSION = '1.4.1';
const APP_CACHE = 'qalbu-app-' + VERSION;
const QURAN_CACHE = 'qalbu-quran-v1'; // font & data mushaf (tetap tersimpan antar versi)
const CORE = ['./', './index.html', './style.css?v=1.4.1', './app.js?v=1.4.1', './manifest.json', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP_CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== APP_CACHE && k !== QURAN_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheFirst(req, cacheName) {
  return caches.open(cacheName).then((cache) => cache.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
    return res;
  })));
}

function networkFirst(req) {
  return fetch(req).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Font & data mushaf: simpan permanen (cache-first)
  if (/quran-qcf4@/.test(url.pathname) || /\/(mushaf-data|page-flip|quran)\.js$/.test(url.pathname)) {
    e.respondWith(cacheFirst(req, QURAN_CACHE));
    return;
  }
  // Library & font pihak ketiga yang berversi: cache-first
  if (url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com' || /@supabase\/supabase-js@/.test(url.pathname)) {
    e.respondWith(cacheFirst(req, APP_CACHE));
    return;
  }
  // File aplikasi sendiri: jaringan dulu, cadangan cache (offline)
  if (url.origin === self.location.origin) {
    e.respondWith(networkFirst(req));
  }
  // Supabase, API jadwal sholat, dll. tidak di-cache
});
