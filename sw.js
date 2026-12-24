/* Qalbu App v2.5 — Service Worker (mode offline). Hak cipta © 2026 Qalbu App (uronly1one). */
const VERSION = '2.5';
const APP_CACHE = 'qalbu-app-' + VERSION;
const QURAN_CACHE = 'qalbu-quran-v1'; // font Qur'an & library pihak ketiga (tetap tersimpan antar versi)
const V = '?v=' + VERSION;
// Semua file yang dibutuhkan agar aplikasi (termasuk Qur'an & Tahlil) bisa dibuka tanpa internet
const CORE = ['./', './index.html', './style.css' + V, './app.js' + V, './manifest.json', './icon.svg'];
const LAZY = ['./page-flip.js?v=2.0.7', './mushaf-data.js?v=2.1', './quran.js?v=2.1', './tahlil-data.js' + V, './tahlil.js' + V];
const NET_TIMEOUT = 3500; // sinyal lemah: setelah ini pakai simpanan

// Halaman cadangan bila simpanan kosong sama sekali (tidak lagi sekadar tulisan "Offline")
const OFFLINE_PAGE = '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Qalbu offline</title><body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;background:#f4f7f4;color:#243b2a;text-align:center"><div style="padding:24px;max-width:320px"><div style="font-size:40px">🌙</div><h2 style="margin:8px 0">Qalbu belum tersimpan untuk offline</h2><p style="font-size:14px;line-height:1.5;color:#5a6d5e">Sambungkan internet sekali, buka Qalbu sampai Beranda tampil, lalu aplikasi bisa dipakai tanpa internet.</p><button onclick="location.reload()" style="margin-top:10px;border:0;border-radius:999px;padding:12px 22px;background:#4f7758;color:#fff;font-weight:700;font-size:14px">Coba lagi</button></div></body></html>';
const offlineResponse = () => new Response(OFFLINE_PAGE, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

// Pastikan semua file inti ada di simpanan; yang hilang diunduh ulang (penyembuhan otomatis saat online)
async function ensureCore() {
  const c = await caches.open(APP_CACHE);
  await Promise.all(CORE.concat(LAZY).map(async (u) => {
    try { if (!(await c.match(u, { ignoreVary: true }))) await c.add(u); } catch (_) {}
  }));
}
async function findCached(req) {
  const opts = { ignoreSearch: true, ignoreVary: true };
  return (await caches.match(req, opts)) || (await caches.match('./index.html', opts)) || (await caches.match('./', opts));
}
// Navigasi (membuka halaman, termasuk dari iframe Nawa): jaringan dulu, lalu simpanan, terakhir halaman cadangan
function navigate(e) {
  const req = e.request;
  return new Promise((resolve) => {
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; resolve(r); } };
    const timer = setTimeout(() => { findCached(req).then((hit) => { if (hit) done(hit); }); }, NET_TIMEOUT);
    fetch(req).then((res) => {
      clearTimeout(timer);
      if (res && res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(APP_CACHE).then((c) => c.put('./index.html', copy)).then(ensureCore).catch(() => {}));
      }
      done(res);
    }).catch(() => {
      clearTimeout(timer);
      findCached(req).then((hit) => done(hit || offlineResponse()));
    });
  });
}

self.addEventListener('message', (e) => { if (e.data === 'ensure') e.waitUntil(ensureCore()); });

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
      .then(() => self.clients.claim()).then(ensureCore)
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
      fromCache().then((hit) => { if (!settled) { settled = true; resolve(hit || new Response('', { status: 504, statusText: 'Offline' })); } });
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

  // Membuka halaman (apa pun parameter di URL-nya): selalu lewat jalur navigasi
  if (req.mode === 'navigate') { e.respondWith(navigate(e)); return; }

  // Pemeriksaan versi: harus jaringan asli, jangan dijawab dari simpanan
  if (url.searchParams.has('ts')) return;

  // File berversi (?v=): URL-nya sudah menjadi kunci versi → simpanan dulu (cepat & offline)
  if (url.searchParams.has('v')) {
    e.respondWith(caches.open(APP_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }).catch(() => c.match(req, { ignoreSearch: true }).then((h) => h || new Response('', { status: 504 }))))));
    return;
  }
  // Halaman & manifest: jaringan dulu, cadangan simpanan
  e.respondWith(networkFirst(req, './index.html'));
});
