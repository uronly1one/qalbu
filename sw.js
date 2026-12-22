/* Qalbu App v2.4 — Service Worker (mode offline). Hak cipta © 2026 Qalbu App (uronly1one). */
const VERSION = '2.4';
const APP_CACHE = 'qalbu-app-' + VERSION;
const QURAN_CACHE = 'qalbu-quran-v1'; // font Qur'an & library pihak ketiga (tetap tersimpan antar versi)
const V = '?v=' + VERSION;
// Semua file yang dibutuhkan agar aplikasi (termasuk Qur'an & Tahlil) bisa dibuka tanpa internet
const CORE = ['./', './index.html', './style.css' + V, './app.js' + V, './manifest.json', './icon.svg'];
const LAZY = ['./page-flip.js?v=2.0.7', './mushaf-data.js?v=2.1', './quran.js?v=2.1', './tahlil-data.js' + V, './tahlil.js' + V];
const NET_TIMEOUT = 3500; // sinyal lemah: setelah ini pakai simpanan

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(APP_CACHE);
    await c.addAll(CORE);
    await Promise.all(LAZY.map((u) => c.add(u).catch(() => {}))); // gagal satu tidak membatalkan pemasangan
    await self.skipWaiting();
  })());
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

// Jaringan dulu (maks. NET_TIMEOUT), lalu simpanan. Cocok untuk index.html & manifest.
function networkFirst(req, fallbackUrl) {
  return new Promise((resolve) => {
    let settled = false;
    const fromCache = () => caches.open(APP_CACHE).then((c) => c.match(req, { ignoreSearch: true }))
      .then((hit) => hit || (fallbackUrl ? caches.match(fallbackUrl) : undefined));
    const timer = setTimeout(() => { fromCache().then((hit) => { if (hit && !settled) { settled = true; resolve(hit); } }); }, NET_TIMEOUT);
    fetch(req).then((res) => {
      clearTimeout(timer);
      if (res && res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then((c) => c.put(req, copy)); }
      if (!settled) { settled = true; resolve(res); }
    }).catch(() => {
      clearTimeout(timer);
      fromCache().then((hit) => { if (!settled) { settled = true; resolve(hit || new Response('Offline', { status: 503, statusText: 'Offline' })); } });
    });
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Font Qur'an (QCF4), library berversi & font web: simpan permanen
  if (/quran-qcf4@/.test(url.pathname) || /@supabase\/supabase-js@/.test(url.pathname) ||
      url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com') {
    e.respondWith(cacheFirst(req, QURAN_CACHE).catch(() => new Response('', { status: 504 })));
    return;
  }
  if (url.origin !== self.location.origin) return; // Supabase, jadwal sholat, dll.: langsung ke jaringan

  // Pemeriksaan versi: harus jaringan asli, jangan dijawab dari simpanan
  if (url.searchParams.has('ts')) return;

  // File berversi (?v=): URL-nya sudah menjadi kunci versi → simpanan dulu (cepat & offline)
  if (url.searchParams.has('v')) {
    e.respondWith(caches.open(APP_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }).catch(() => c.match(req, { ignoreSearch: true }).then((h) => h || new Response('Offline', { status: 503 }))))));
    return;
  }
  // Halaman & manifest: jaringan dulu, cadangan simpanan
  e.respondWith(networkFirst(req, './index.html'));
});
