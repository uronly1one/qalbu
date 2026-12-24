/*!
 * Qalbu App v2.6
 * Hak cipta © 2026 Qalbu App (uronly1one). Seluruh hak dilindungi.
 */
'use strict';

const APP_VERSION = '2.6';
const SUPABASE_URL = 'https://xtopjgxpcuzllzggnhny.supabase.co'; // v2.3: memakai proyek Supabase Nawa (tabel qalbu_*)
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh0b3BqZ3hwY3V6bGx6Z2duaG55Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MTMwNjYsImV4cCI6MjExMTI4OTA2Nn0.M-l4JppxPgOfN7uYprjgElsz5eCt6sxode_jbMKYJhs';
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';

/* ---------------- util ---------------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = 'qalbu_v14_';
const store = {
  get(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(LS + k); } catch (_) {} }
};
const legacy = (k, d) => { try { const v = localStorage.getItem('qalbu_v13_' + k); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
const THEMES = { sage: '#4f7758', senja: '#a36361' };
function applyTheme(t) {
  if (!THEMES[t]) t = 'sage';
  if (t === 'sage') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', THEMES[t]);
  document.querySelectorAll('[data-theme-set]').forEach((b) => b.classList.toggle('on', b.getAttribute('data-theme-set') === t));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

let toastTimer;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2400);
}

/* Nomor WA dibakukan ke format 08xxxxxxxx */
function normalizeWa(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('62')) d = '0' + d.slice(2);
  else if (d.startsWith('8')) d = '0' + d;
  return d;
}


/* ---------------- Supabase (dimuat belakangan agar app cepat terbuka) ---------------- */
let sb = null;
let sbPromise = null;
function loadSupabase() {
  if (sb) return Promise.resolve(sb);
  if (sbPromise) return sbPromise;
  if (navigator.onLine === false) return Promise.resolve(null); // v2.4: offline, tidak mencoba jaringan
  sbPromise = new Promise((resolve) => {
    const done = () => {
      try {
        if (window.supabase && window.supabase.createClient) {
          sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
        }
      } catch (e) { console.warn('Supabase init gagal', e); }
      resolve(sb);
    };
    if (window.supabase) return done();
    const s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.async = true;
    s.onload = done;
    s.onerror = () => { sbPromise = null; resolve(null); };
    document.head.appendChild(s);
  });
  return sbPromise;
}

/* =========================================================
   MODE OFFLINE OTOMATIS (v2.4)
   - Terdeteksi sendiri lewat status jaringan browser; bar "Mode offline" muncul/hilang otomatis.
   - Semua fitur personal (amalan, Qur'an, Tahlil, jadwal, tema) tetap jalan tanpa internet.
   - Kiriman chat/agenda/infaq/amalan saat offline masuk antrean dan terkirim otomatis saat online.
   ========================================================= */
const isOnline = () => navigator.onLine !== false;
let outboxBusy = false;
function outboxGet() { const o = store.get('outbox', []); return Array.isArray(o) ? o : []; }
function outboxAdd(t, row) { const o = outboxGet(); o.push({ t, row, n: 0, at: Date.now() }); store.set('outbox', o.slice(-200)); updateOfflineBar(); }
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
function updateOfflineBar() {
  const bar = document.getElementById('offlineBar');
  if (!bar) return;
  const n = outboxGet().length;
  const off = !isOnline();
  bar.classList.toggle('show', off);
  document.body.classList.toggle('is-offline', off);
  const txt = document.getElementById('offlineTxt');
  if (txt) txt.textContent = off ? (n ? `Mode offline • ${n} menunggu dikirim` : 'Mode offline • data tersimpan di perangkat') : '';
  const cs = document.getElementById('chatConnState');
  if (cs && off) cs.textContent = 'Offline';
}
async function flushOutbox() {
  if (outboxBusy || !isOnline() || !state.user) return;
  const list = outboxGet();
  if (!list.length) return;
  outboxBusy = true;
  const client = await Promise.race([loadSupabase(), sleep(6000).then(() => null)]);
  if (!client) { outboxBusy = false; return; }
  const rest = [];
  let sent = 0;
  for (const it of list) {
    try {
      let r;
      if (it.t === 'msg') {
        r = await withTimeout(client.from('qalbu_messages').insert([it.row]).select().single(), 10000);
        if (!r.error && r.data) addMessages([r.data]);
      } else if (it.t === 'event') r = await withTimeout(client.from('qalbu_events').insert([it.row]), 10000);
      else if (it.t === 'don') r = await withTimeout(client.from('qalbu_donations').insert([it.row]), 10000);
      else continue;
      if (r && r.error) throw r.error;
      sent++;
    } catch (e) {
      // Ditolak server (ada kode galat) = buang; masalah jaringan = coba lagi nanti (maks. 6x)
      it.n = (it.n || 0) + 1;
      if (!(e && e.code) && it.n < 6) rest.push(it);
    }
  }
  store.set('outbox', rest);
  outboxBusy = false;
  updateOfflineBar();
  if (sent) { persist('messages'); showToast(`${sent} kiriman tertunda terkirim ✓`); renderChatMessages(); }
}
function goOffline() {
  updateOfflineBar();
  showToast('Offline — aplikasi tetap bisa dipakai');
  try { stopRealtime(); } catch (_) {}
}
async function goOnline() {
  updateOfflineBar();
  showToast('Kembali online — menyinkronkan…');
  if (!state.user) return;
  await sleep(600); // beri waktu jaringan stabil
  if (!isOnline()) return;
  if (store.get('habitsDirty', '') ) saveProgress(true);
  if (store.get('quranDirty', false)) pushQuranPos();
  await flushOutbox();
  hydrateRemote();
  fetchJadwal();
}
window.addEventListener('offline', goOffline);
window.addEventListener('online', goOnline);

async function checkOfflineReady() {
  const el = document.getElementById('offReady');
  if (!el) return;
  let ok = false;
  try {
    const need = ['./index.html', './app.js?v=' + APP_VERSION, './style.css?v=' + APP_VERSION];
    const hits = await Promise.all(need.map((u) => caches.match(u, { ignoreVary: true })));
    ok = hits.every(Boolean) && !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  } catch (_) {}
  el.textContent = ok ? '✓ Aplikasi siap dipakai offline' : '⚠ Belum siap offline — tetap online sebentar, lalu buka ulang';
  el.className = 'off-ready ' + (ok ? 'ok' : 'no');
}
window.addEventListener('online', () => { try { navigator.serviceWorker.ready.then((r) => r.active && r.active.postMessage('ensure')); } catch (_) {} setTimeout(checkOfflineReady, 3000); });

/* Unduh seluruh font Al-Qur'an agar bisa dibaca tanpa internet (sekali saja) */
async function downloadQuranOffline() {
  const btn = document.getElementById('btnQuranOffline');
  const msg = document.getElementById('quranOffMsg');
  if (!btn || btn.disabled) return;
  if (!isOnline()) return showToast('Perlu internet untuk mengunduh');
  const bases = ['https://cdn.jsdelivr.net/npm/quran-qcf4@1.1.0/fonts-woff2/', 'https://unpkg.com/quran-qcf4@1.1.0/fonts-woff2/'];
  // Mushaf memakai 47 font (bukan 604) + 1 font basmalah = 48 berkas, ±36 MB
  const files = ['QCF4_QBSML.woff2'];
  for (let i = 1; i <= 47; i++) files.push(`QCF4_Hafs_${String(i).padStart(2, '0')}_W.woff2`);
  btn.disabled = true;
  let done = 0, idx = 0, bytes = 0;
  const failed = [];
  const upd = () => { msg.textContent = `Mengunduh Al-Qur'an… ${done}/${files.length} • ${(bytes / 1048576).toFixed(1)} MB`; btn.textContent = `${Math.round(done * 100 / files.length)}%`; };
  upd();
  const have = async (f) => { try { return !!(await caches.match(bases[0] + f)) || !!(await caches.match(bases[1] + f)); } catch (_) { return false; } };
  const worker = async () => {
    while (idx < files.length) {
      const f = files[idx++];
      if (await have(f)) { done++; upd(); continue; } // sudah tersimpan: lewati (bisa dilanjutkan)
      let ok = false;
      for (let round = 0; round < 2 && !ok && isOnline(); round++) {
        for (const b of bases) {
          try {
            const r = await withTimeout(fetch(b + f), 90000);
            if (r.ok) { bytes += (await r.arrayBuffer()).byteLength; ok = true; break; }
          } catch (_) {}
        }
      }
      if (ok) done++; else failed.push(f);
      upd();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  btn.disabled = false;
  if (done === files.length) { store.set('quranOffline', true); msg.textContent = "Al-Qur'an tersimpan untuk offline ✓"; btn.textContent = 'Unduh ulang'; showToast("Al-Qur'an siap dibaca offline ✓"); }
  else { msg.textContent = `Terunduh ${done}/${files.length}${isOnline() ? '' : ' (koneksi putus)'}. Ketuk lanjutkan.`; btn.textContent = 'Lanjutkan'; }
}

/* =========================================================
   KALENDER HIJRIAH
   ========================================================= */
const HIJRI_MONTHS = ['Muharram', 'Shafar', "Rabi'ul Awal", "Rabi'ul Akhir", 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', "Sya'ban", 'Ramadhan', 'Syawal', "Dzulqa'dah", 'Dzulhijjah'];
const HIJRI_SHORT = ['MUHARRAM', 'SHAFAR', 'R. AWAL', 'R. AKHIR', 'J. AWAL', 'J. AKHIR', 'RAJAB', "SYA'BAN", 'RAMADHAN', 'SYAWAL', "DZULQA'DAH", 'DZULHIJJAH'];
const DAYS = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_G = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MONTHS_GS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

let hijriFmt = null;
try {
  hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const t = hijriFmt.formatToParts(new Date(Date.UTC(2026, 11, 10)));
  if (!t.some((p) => p.type === 'year' && /1448/.test(p.value))) hijriFmt = null;
} catch (_) { hijriFmt = null; }

/* Cadangan: kalender Hijriah tabular (jika browser tidak mendukung Umm al-Qura) */
function tabularHijri(y, m, d) {
  const jd = Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) + Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) - Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) + d - 32075;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hm = Math.floor((24 * l) / 709);
  return { d: l - Math.floor((709 * hm) / 24), m: hm, y: 30 * n + j - 30 };
}

const hijriCache = new Map();
function hijriOf(date) {
  const off = state.hijriOffset || 0;
  const key = dateKey(date) + '|' + off;
  if (hijriCache.has(key)) return hijriCache.get(key);
  const u = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + off, 12));
  let r;
  if (hijriFmt) {
    const parts = hijriFmt.formatToParts(u);
    const g = (t) => parseInt((parts.find((p) => p.type === t) || {}).value, 10);
    r = { d: g('day'), m: g('month'), y: g('year') };
  } else {
    r = tabularHijri(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate());
  }
  if (hijriCache.size > 800) hijriCache.clear();
  hijriCache.set(key, r);
  return r;
}
const hijriLabel = (h) => `${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y} H`;
const gregLabel = (d) => `${d.getDate()} ${MONTHS_G[d.getMonth()]} ${d.getFullYear()}`;

/* Momen penting tahunan (bulan, tanggal Hijriah) */
const MOMENTS = [
  { m: 1, d: 1, title: 'Tahun Baru Islam', icon: '🌙', desc: 'Awal tahun Hijriah. Perbanyak muhasabah dan doa awal tahun.' },
  { m: 1, d: 10, title: "Hari 'Asyura", icon: '🤲', desc: "Puasa 'Asyura menghapus dosa setahun yang lalu. Santuni anak yatim." },
  { m: 3, d: 12, title: 'Maulid Nabi SAW', icon: '🕌', desc: 'Peringatan kelahiran Rasulullah SAW. Perbanyak sholawat dan baca sirah.' },
  { m: 7, d: 27, title: "Isra' Mi'raj", icon: '✨', desc: "Peristiwa Isra' Mi'raj dan turunnya perintah sholat lima waktu." },
  { m: 8, d: 15, title: "Nisfu Sya'ban", icon: '🌕', desc: "Malam pertengahan Sya'ban. Perbanyak doa, istighfar, dan membaca Yasin." },
  { m: 9, d: 1, title: 'Awal Ramadhan', icon: '🌙', desc: 'Bulan puasa, bulan Al-Qur\'an, bulan penuh ampunan.' },
  { m: 9, d: 17, title: "Nuzulul Qur'an", icon: '📖', desc: "Peringatan turunnya Al-Qur'an. Perbanyak tadarus." },
  { m: 10, d: 1, title: 'Idul Fitri', icon: '🎉', desc: 'Taqabbalallahu minna wa minkum. Haram berpuasa hari ini.' },
  { m: 12, d: 9, title: 'Hari Arafah', icon: '⛰️', desc: 'Puasa Arafah menghapus dosa setahun lalu dan setahun yang akan datang.' },
  { m: 12, d: 10, title: 'Idul Adha', icon: '🐑', desc: 'Sholat Id dan ibadah qurban. Haram berpuasa hari ini.' }
];

function upcomingMoments(from, limit = 4) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < 400 && out.length < limit; i++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const h = hijriOf(day);
    for (const mo of MOMENTS) {
      if (mo.m === h.m && mo.d === h.d && !seen.has(mo.title)) {
        seen.add(mo.title);
        out.push({ ...mo, date: day, h, days: i });
      }
    }
  }
  return out;
}

/* =========================================================
   MESIN AMALAN SESUAI MOMEN (Hijriah + hari)
   ========================================================= */
function buildDayContext(date) {
  const h = hijriOf(date);
  const wd = date.getDay();
  const ramadhan = h.m === 9;
  const ied = (h.m === 10 && h.d === 1) || (h.m === 12 && h.d === 10);
  const tasyriq = h.m === 12 && h.d >= 11 && h.d <= 13;
  const noFast = ied || tasyriq;
  return { date, h, wd, ramadhan, ied, tasyriq, noFast };
}

function momentHabits(ctx) {
  const { h, wd, ramadhan, noFast } = ctx;
  const L = [];
  const add = (id, title, tag, kind, extra) => L.push({ id, title, tag, kind: kind || 'daily', ...(extra || {}) });

  /* --- Khusus momen (ditampilkan paling atas) --- */
  if (h.m === 1) {
    if (h.d === 1) { add('m1_doa', 'Doa awal tahun & muhasabah tahun baru', '1 Muharram', 'special'); }
    if (h.d === 9) add('m1_tasua', "Puasa Tasu'a (9 Muharram)", 'Muharram', 'special');
    if (h.d === 10) { add('m1_asyura', "Puasa 'Asyura (10 Muharram)", "'Asyura", 'special'); add('m1_yatim', "Menyantuni anak yatim di hari 'Asyura", "'Asyura", 'special'); }
    if (h.d <= 30 && h.d !== 9 && h.d !== 10 && wd !== 1 && wd !== 4) add('m1_puasa', 'Puasa sunnah bulan Muharram (bulan haram)', 'Muharram', 'special');
  }
  if (h.m === 3) {
    add('m3_sholawat', 'Sholawat Nabi SAW 1.000x (bulan Maulid)', 'Maulid', 'special');
    add('m3_sirah', 'Membaca maulid / sirah Nabi SAW', 'Maulid', 'special');
    if (h.d === 12) add('m3_maulid', 'Menghadiri peringatan Maulid Nabi SAW', '12 Rabiul Awal', 'special');
  }
  if (h.m === 7) {
    add('m7_istighfar', 'Istighfar 100x (bulan Rajab)', 'Rajab', 'special');
    add('m7_doa', "Doa: Allahumma barik lana fi Rajab wa Sya'ban", 'Rajab', 'special');
    if (wd !== 1 && wd !== 4) add('m7_puasa', 'Puasa sunnah Rajab (bulan haram)', 'Rajab', 'special');
    if (h.d === 26) add('m7_malam27', "Malam 27 Rajab: qiyamul lail & doa Isra' Mi'raj", "Isra' Mi'raj", 'special');
    if (h.d === 27) add('m7_israj', "Mengikuti peringatan Isra' Mi'raj", "Isra' Mi'raj", 'special');
  }
  if (h.m === 8) {
    add('m8_doa', "Doa: Allahumma barik lana fi Sya'ban wa ballighna Ramadhan", "Sya'ban", 'special');
    if (h.d <= 15 && wd !== 1 && wd !== 4) add('m8_puasa', "Puasa sunnah Sya'ban", "Sya'ban", 'special');
    add('m8_qadha', 'Lunasi qadha puasa Ramadhan (jika ada)', "Sya'ban", 'special');
    if (h.d === 14) add('m8_nisfu', "Malam Nisfu Sya'ban: Yasin 3x & doa", "Nisfu Sya'ban", 'special');
    if (h.d >= 25) add('m8_siap', 'Persiapan Ramadhan: niat, target khatam, maaf-maafan', 'Menjelang Ramadhan', 'special');
  }
  if (ramadhan) {
    add('m9_sahur', 'Makan sahur (berkah)', 'Ramadhan', 'special');
    add('m9_puasa', 'Puasa Ramadhan', 'Ramadhan', 'special');
    add('m9_tadarus', "Tadarus Al-Qur'an minimal 1 juz", 'Ramadhan', 'special', { quran: true });
    add('m9_tarawih', 'Sholat Tarawih & Witir', 'Ramadhan', 'special');
    add('m9_takjil', 'Sedekah / berbagi takjil', 'Ramadhan', 'special');
    if (h.d === 17) add('m9_nuzul', "Peringatan Nuzulul Qur'an", 'Nuzulul Qur\'an', 'special');
    if (h.d >= 20) add('m9_itikaf', "I'tikaf di masjid (10 malam terakhir)", '10 Akhir', 'special');
    if (h.d >= 20 && h.d % 2 === 0) add('m9_lq', 'Malam ganjil: qiyamul lail & doa Lailatul Qadar', 'Lailatul Qadar', 'special');
    if (h.d >= 25) add('m9_zakat', 'Tunaikan zakat fitrah sebelum sholat Id', 'Zakat Fitrah', 'special');
  }
  if (h.m === 10) {
    if (h.d === 1) {
      add('m10_takbir', 'Takbir Idul Fitri', 'Idul Fitri', 'special');
      add('m10_id', 'Sholat Idul Fitri', 'Idul Fitri', 'special');
      add('m10_silat', 'Silaturahim & halal bihalal', 'Idul Fitri', 'special');
    } else {
      add('m10_syawal', 'Puasa 6 hari bulan Syawal', 'Syawal', 'special');
      add('m10_qadha', 'Qadha puasa Ramadhan (jika ada)', 'Syawal', 'special');
    }
  }
  if (h.m === 11) add('m11_haram', 'Perbanyak amal saleh (bulan haram)', "Dzulqa'dah", 'special');
  if (h.m === 12) {
    if (h.d <= 7) add('m12_puasa', 'Puasa sunnah awal Dzulhijjah', '10 Hari Pertama', 'special');
    if (h.d <= 10) add('m12_dzikir', 'Takbir, tahmid & tahlil (10 hari pertama)', 'Dzulhijjah', 'special');
    if (h.d === 8) add('m12_tarwiyah', 'Puasa Tarwiyah (8 Dzulhijjah)', 'Tarwiyah', 'special');
    if (h.d === 9) add('m12_arafah', 'Puasa Arafah (9 Dzulhijjah)', 'Arafah', 'special');
    if (h.d === 10) { add('m12_id', 'Sholat Idul Adha', 'Idul Adha', 'special'); add('m12_qurban', 'Ibadah qurban / membantu panitia qurban', 'Idul Adha', 'special'); }
    if (h.d >= 9 && h.d <= 13) add('m12_takbir', 'Takbir setelah sholat fardhu', 'Hari Tasyriq', 'special');
    if (h.d >= 29) add('m12_akhir', 'Doa akhir tahun (sebelum Maghrib)', 'Akhir Tahun', 'special');
  }

  /* --- Mingguan & bulanan --- */
  if (!ramadhan && !noFast) {
    if (wd === 1) add('w_senin', 'Puasa sunnah Senin', 'Senin', 'weekly');
    if (wd === 4) add('w_kamis', 'Puasa sunnah Kamis', 'Kamis', 'weekly');
    if (h.d >= 13 && h.d <= 15) add('mb_bidh', `Puasa Ayyamul Bidh (${h.d} ${HIJRI_MONTHS[h.m - 1]})`, 'Ayyamul Bidh', 'weekly');
    if (h.d === 12) add('mb_bidh_niat', 'Niat puasa Ayyamul Bidh mulai besok', 'Ayyamul Bidh', 'weekly');
    if (wd === 0 || wd === 3) add('w_niat', `Niat puasa sunnah ${wd === 0 ? 'Senin' : 'Kamis'} besok`, 'Persiapan', 'weekly');
  }
  if (wd === 4) { add('w_yasin', 'Membaca Surat Yasin (malam Jumat)', 'Malam Jumat', 'weekly', { quran: 440 }); add('w_sholawat_mj', 'Perbanyak sholawat malam Jumat', 'Malam Jumat', 'weekly'); }
  if (wd === 5) {
    add('w_kahfi', 'Membaca Surat Al-Kahfi', 'Jumat', 'weekly', { quran: 293 });
    add('w_jumat', 'Mandi sunnah, wangi & Sholat Jumat', 'Jumat', 'weekly');
    add('w_sholawat', 'Sholawat Nabi SAW 100x', 'Jumat', 'weekly');
    add('w_ashar', 'Berdoa di waktu mustajab (akhir Ashar)', 'Jumat', 'weekly');
  }

  /* --- Harian --- */
  add('d_sholat', 'Sholat 5 waktu tepat waktu (berjamaah)', 'Harian');
  add('d_rawatib', 'Sholat sunnah rawatib', 'Harian');
  if (!(h.m === 10 && h.d === 1) && !(h.m === 12 && h.d === 10)) add('d_dhuha', 'Sholat Dhuha', 'Harian');
  if (!ramadhan) add('d_tilawah', "Tilawah Al-Qur'an (minimal 1 halaman)", 'Harian', 'daily', { quran: true });
  add('d_dzikir', 'Dzikir pagi & petang', 'Harian');
  add('d_sedekah', 'Sedekah harian', 'Harian');
  if (!ramadhan) add('d_tahajud', 'Qiyamul lail / Tahajud', 'Harian');
  add('d_muhasabah', 'Muhasabah & doa sebelum tidur', 'Harian');

  return L;
}

function contextDescription(ctx) {
  const { h, wd, ramadhan, ied, tasyriq } = ctx;
  const today = MOMENTS.find((mo) => mo.m === h.m && mo.d === h.d);
  if (today) return { icon: today.icon, title: today.title, desc: today.desc, special: true };
  if (tasyriq) return { icon: '🐑', title: 'Hari Tasyriq', desc: 'Hari makan & minum serta dzikir. Haram berpuasa pada hari ini.', special: true };
  if (ied) return { icon: '🎉', title: 'Hari Raya', desc: 'Haram berpuasa pada hari ini.', special: true };
  if (ramadhan) {
    if (h.d >= 21) return { icon: '🌌', title: `Ramadhan hari ke-${h.d} • 10 malam terakhir`, desc: "Kejar Lailatul Qadar: i'tikaf, qiyamul lail, dan doa \"Allahumma innaka 'afuwwun...\"", special: true };
    return { icon: '🌙', title: `Ramadhan hari ke-${h.d}`, desc: "Puasa, tarawih, dan tadarus. Raih ampunan di bulan Al-Qur'an.", special: true };
  }
  if (h.m === 7) return { icon: '🕋', title: 'Bulan Rajab • bulan haram', desc: "Perbanyak istighfar dan amal saleh. Isra' Mi'raj pada 27 Rajab.", special: false };
  if (h.m === 8) return { icon: '🌗', title: "Bulan Sya'ban", desc: "Bulan persiapan Ramadhan. Perbanyak puasa dan lunasi qadha.", special: false };
  if (h.m === 3) return { icon: '🕌', title: "Bulan Maulid (Rabi'ul Awal)", desc: 'Perbanyak sholawat dan kenali sirah Rasulullah SAW.', special: false };
  if (h.m === 1) return { icon: '🌙', title: 'Bulan Muharram • bulan haram', desc: "Puasa paling utama setelah Ramadhan adalah puasa di bulan Muharram.", special: false };
  if (h.m === 12) return { icon: '⛰️', title: 'Bulan Dzulhijjah • bulan haram', desc: 'Sepuluh hari pertama adalah hari-hari terbaik untuk beramal.', special: h.d <= 10 };
  if (h.m === 11) return { icon: '🕋', title: "Bulan Dzulqa'dah • bulan haram", desc: 'Jaga diri dari maksiat dan perbanyak amal saleh.', special: false };
  if (h.m === 10) return { icon: '🌿', title: 'Bulan Syawal', desc: 'Lanjutkan semangat Ramadhan dengan puasa 6 hari Syawal.', special: false };
  if (h.d >= 13 && h.d <= 15) return { icon: '🌕', title: 'Ayyamul Bidh', desc: 'Hari-hari purnama: disunnahkan puasa tanggal 13, 14, 15.', special: false };
  if (wd === 5) return { icon: '🕌', title: 'Hari Jumat • sayyidul ayyam', desc: 'Baca Al-Kahfi, perbanyak sholawat, dan berdoa di akhir waktu Ashar.', special: false };
  return { icon: '🌿', title: `Bulan ${HIJRI_MONTHS[h.m - 1]}`, desc: 'Istiqamah dalam amalan harian: sholat, tilawah, dzikir, dan sedekah.', special: false };
}

function doaFor(ctx) {
  const { h, wd, ramadhan } = ctx;
  const L = [];
  const add = (t, txt) => L.push({ t, txt });
  if (ramadhan) {
    add('Niat Puasa Ramadhan', "Nawaitu shauma ghadin 'an ada'i fardhi syahri Ramadhana hadzihis sanati lillahi ta'ala.");
    add('Doa Berbuka Puasa', "Dzahabazh zhama'u wabtallatil 'uruqu wa tsabatal ajru insya Allah.");
    if (h.d >= 20) add('Doa Lailatul Qadar', "Allahumma innaka 'afuwwun tuhibbul 'afwa fa'fu 'anni.");
    return L;
  }
  if (h.m === 7 || h.m === 8) add("Doa Bulan Rajab & Sya'ban", "Allahumma barik lana fi Rajaba wa Sya'bana wa ballighna Ramadhana.");
  if (h.m === 7) add('Niat Puasa Rajab', "Nawaitu shauma ghadin min syahri Rajaba sunnatan lillahi ta'ala.");
  if (h.m === 8) add("Niat Puasa Sya'ban", "Nawaitu shauma ghadin min syahri Sya'bana sunnatan lillahi ta'ala.");
  if (h.m === 10 && h.d > 1) add('Niat Puasa Syawal', "Nawaitu shauma ghadin 'an ada'i sunnatis Syawwali lillahi ta'ala.");
  if (h.m === 12 && h.d === 8) add('Niat Puasa Arafah (untuk besok)', "Nawaitu shauma 'Arafata sunnatan lillahi ta'ala.");
  if (h.m === 1 && (h.d === 8 || h.d === 9)) add("Niat Puasa 'Asyura (untuk besok)", "Nawaitu shauma 'Asyura'a sunnatan lillahi ta'ala.");
  if (h.d >= 12 && h.d <= 14 && !(h.m === 12)) add('Niat Puasa Ayyamul Bidh', "Nawaitu shauma ayyamil bidh sunnatan lillahi ta'ala.");
  if (wd === 0) add('Niat Puasa Senin (untuk besok)', "Nawaitu shauma yaumal itsnaini sunnatan lillahi ta'ala.");
  if (wd === 3) add('Niat Puasa Kamis (untuk besok)', "Nawaitu shauma yaumal khamisi sunnatan lillahi ta'ala.");
  if (wd === 1 || wd === 4 || h.m === 7 || h.m === 8 || (h.d >= 13 && h.d <= 15)) add('Doa Berbuka Puasa', "Dzahabazh zhama'u wabtallatil 'uruqu wa tsabatal ajru insya Allah.");
  if (h.m === 12 && h.d >= 29) add('Doa Akhir Tahun', "Allahumma ma 'amiltu fi hadzihis sanati mimma nahaitani 'anhu... (dibaca 3x sebelum Maghrib)");
  if (h.m === 1 && h.d === 1) add('Doa Awal Tahun', "Allahumma antal abadiyyul qadimul awwal... (dibaca 3x setelah Maghrib)");
  if (wd === 5) add('Sholawat Jumat', "Allahumma shalli 'ala sayyidina Muhammad wa 'ala ali sayyidina Muhammad.");
  add('Doa Sapu Jagat', "Rabbana atina fid dunya hasanah wa fil akhirati hasanah wa qina 'adzaban nar.");
  add('Doa Sebelum Tidur', 'Bismika Allahumma ahya wa bismika amut.');
  return L.slice(0, 5);
}

/* =========================================================
   STATE
   ========================================================= */
const state = {
  user: store.get('user', null),
  users: store.get('users', null) || legacy('users_db', []),
  done: store.get('done', {}),
  custom: store.get('custom', null) || (legacy('habits', []) || []).filter((h) => String(h.id).startsWith('h_')).map((h) => ({ id: h.id, title: h.title })),
  events: store.get('events', null) || (legacy('events', []) || []).filter((e) => !/^e\d$/.test(e.id)),
  donations: store.get('donations', null) || legacy('donations', []),
  messages: store.get('messages', []),
  lastSeen: store.get('lastSeen', {}),
  hijriOffset: store.get('hijriOffset', 0),
  tasbih: 0,
  tasbihTarget: 33,
  activeRoom: 'komunitas',
  activeRoomTitle: 'Grup Komunitas Qalbu',
  chatFilter: 'all',
  tab: 0,
  today: null
};
if (!state.user) {
  const old = legacy('user', null);
  if (old && old.wa) state.user = { ...old, wa: normalizeWa(old.wa) };
}

function persist(...keys) {
  const map = { user: 'user', users: 'users', done: 'done', custom: 'custom', events: 'events', donations: 'donations', messages: 'messages', lastSeen: 'lastSeen', hijriOffset: 'hijriOffset' };
  (keys.length ? keys : Object.keys(map)).forEach((k) => store.set(map[k], state[k]));
}

function pruneDone() {
  const keys = Object.keys(state.done).sort();
  while (keys.length > 21) delete state.done[keys.shift()];
}

/* =========================================================
   NAVIGASI + TOMBOL KEMBALI HP
   ========================================================= */
const navHistory = [0];
function initBackLock() {
  history.replaceState({ qalbu: 1 }, '', location.href);
  history.pushState({ qalbu: 2 }, '', location.href);
  window.addEventListener('popstate', () => {
    history.pushState({ qalbu: 2 }, '', location.href);
    if (window.QalbuQuran && window.QalbuQuran.handleBack()) return;
    if (window.QalbuTahlil && window.QalbuTahlil.handleBack()) return;
    const open = document.querySelectorAll('.modal-backdrop.active');
    if (open.length) { open.forEach((m) => m.classList.remove('active')); return; }
    if ($('authScreen').classList.contains('active')) return;
    if (navHistory.length > 1) { navHistory.pop(); navigateTo(navHistory[navHistory.length - 1], false); }
    else if (state.tab !== 0) navigateTo(0, false);
    else showToast('Gunakan Logout di Profil untuk keluar akun');
  });
}

function navigateTo(index, push = true) {
  index = Number(index);
  if (index === state.tab) return;
  state.tab = index;
  if (push) { navHistory.push(index); if (navHistory.length > 20) navHistory.shift(); }
  document.querySelectorAll('.page-view.active').forEach((p) => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn.active').forEach((b) => b.classList.remove('active'));
  $('page-' + index).classList.add('active');
  $('navBtn-' + index).classList.add('active');
  $('amalanStickyBottom').classList.toggle('visible', index === 1);
  $('chatStickyBottomFilter').classList.toggle('visible', index === 2);
  $('chatStickyComposeBubble').classList.toggle('visible', index === 2);
  $('navIndicator').style.transform = `translateX(${index * 100}%)`;
  $('mainScrollArea').scrollTop = 0;
  if (index === 0) renderClock(true);
  if (index === 2) { renderChatRoster(); renderChatMessages(); markRoomSeen(); }
  if (index === 3) { renderStack(); renderInfaq(); }
}

/* =========================================================
   LOADING OVERLAY
   ========================================================= */
function showLoading(text) {
  $('loText').textContent = text;
  $('loadOverlay').classList.add('show');
}
function hideLoading() { $('loadOverlay').classList.remove('show'); }

/* =========================================================
   LOGIN OTOMATIS DARI NAWA (domain sama: uronly1one.github.io)
   ========================================================= */
function readNawaMe() {
  try {
    const me = JSON.parse(localStorage.getItem('nawa_me'));
    if (!me || !me.id) return null;
    if (me.profile && me.profile.wa && me.profile.nama) return me;
    if (me.admin) return me; // admin Nawa (tanpa data profil)
  } catch (_) {}
  return null;
}
function nawaDisplayName(me) {
  if (me.profile && me.profile.nama) return String(me.profile.nama).trim();
  return 'Admin ' + String(me.email || 'Nawa').split('@')[0];
}
function nawaUserObj(me) {
  if (me.profile && me.profile.wa) return { wa: normalizeWa(me.profile.wa), full_name: nawaDisplayName(me), avatar_url: me.profile.foto_url || '', via: 'nawa', nawa_id: me.id || '' };
  let h = 7;
  for (const c of String(me.id)) h = (h * 31 + c.charCodeAt(0)) % 1000000000;
  return { wa: '08' + String(h).padStart(9, '0'), full_name: nawaDisplayName(me), avatar_url: '', via: 'nawa', nawa_id: me.id || '', master: true };
}
const NAWA_URL = 'https://xtopjgxpcuzllzggnhny.supabase.co';
const NAWA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh0b3BqZ3hwY3V6bGx6Z2duaG55Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MTMwNjYsImV4cCI6MjExMTI4OTA2Nn0.M-l4JppxPgOfN7uYprjgElsz5eCt6sxode_jbMKYJhs'; // kunci publik (anon) Nawa, memang untuk dipakai di sisi aplikasi
function syncWithNawa() {
  const me = readNawaMe();
  if (!me) { if (state.user) { state.user = null; persist('user'); } return false; }
  const u = nawaUserObj(me);
  if (state.user && state.user.wa === u.wa) {
    state.user = { ...state.user, full_name: u.full_name, via: 'nawa', nawa_id: u.nawa_id, avatar_url: u.avatar_url || state.user.avatar_url || '', master: u.master || state.user.master || false };
  } else {
    state.user = u;
  }
  persist('user');
  return true;
}

/* Verifikasi sesi Nawa ke server Nawa (bila token masih berlaku). Jaringan putus = tetap diizinkan. */
function nawaToken() {
  try {
    const key = 'sb-' + new URL(NAWA_URL).hostname.split('.')[0] + '-auth-token';
    const j = JSON.parse(localStorage.getItem(key));
    const s = j && (j.access_token ? j : j.currentSession);
    return s && s.access_token ? s : null;
  } catch (_) { return null; }
}
async function verifyNawa() {
  const me = readNawaMe();
  if (!me) return { ok: false, why: 'none' };
  const tk = nawaToken();
  if (!tk || !tk.expires_at || tk.expires_at * 1000 < Date.now() + 5000) return { ok: true, soft: true };
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(NAWA_URL + '/auth/v1/user', { headers: { apikey: NAWA_KEY, Authorization: 'Bearer ' + tk.access_token }, signal: ctl.signal });
    clearTimeout(t);
    if (r.status === 401 || r.status === 403) return { ok: false, why: 'expired' };
    if (r.ok) { const u = await r.json(); if (u && u.id && me.id && u.id !== me.id) return { ok: false, why: 'mismatch' }; }
  } catch (_) {}
  return { ok: true };
}

const LOCK_MSG = {
  none: 'Akun Nawa belum terdeteksi di HP ini. Login dulu di Nawa, lalu kembali ke sini.',
  expired: 'Sesi Nawa sudah berakhir. Buka Nawa dan login lagi (kode OTP WhatsApp).',
  mismatch: 'Akun Nawa berubah. Buka Nawa dan login ulang.'
};
function lockApp(why) {
  stopRealtime();
  if (state.user) { state.user = null; persist('user'); }
  $('mainAppShell').classList.remove('ready');
  document.querySelectorAll('.modal-backdrop.active').forEach((m) => m.classList.remove('active'));
  const qr = window.QalbuQuran; if (qr && qr.close) qr.close();
  const th = window.QalbuTahlil; if (th && th.close) th.close();
  $('lockStatus').textContent = LOCK_MSG[why] || LOCK_MSG.none;
  $('authScreen').classList.add('active');
  hideLoading();
}
let lastVerify = 0;
async function guard(force) {
  if (!readNawaMe()) { if ($('mainAppShell').classList.contains('ready') || state.user) lockApp('none'); return false; }
  if (!force && Date.now() - lastVerify < 30000) return true;
  lastVerify = Date.now();
  const v = await verifyNawa();
  if (!v.ok) { lockApp(v.why); return false; }
  return true;
}
async function recheckLock() {
  showLoading('Memeriksa akun Nawa…');
  const ok = await guard(true);
  if (!ok) { hideLoading(); return showToast('Belum login di Nawa'); }
  syncWithNawa();
  await sleep(500);
  enterApplication(`Assalamu'alaikum, ${state.user.full_name}`);
}
async function fetchMaster() {
  if (!state.user) return;
  const me = readNawaMe();
  if (me && me.admin) { state.user.master = true; persist('user'); return renderProfile(); }
  const client = await loadSupabase();
  if (!client || !state.user) return;
  try {
    const { data } = await client.from('qalbu_users').select('is_master').eq('wa', state.user.wa).maybeSingle();
    if (data && state.user) { state.user.master = !!data.is_master; persist('user'); renderProfile(); }
  } catch (_) {}
}

async function remoteUpsertUser(u) {
  const client = await loadSupabase();
  if (!client) return;
  try {
    await client.from('qalbu_users').upsert([{ wa: u.wa, full_name: u.full_name, avatar_url: u.avatar_url || '' }], { onConflict: 'wa' });
  } catch (_) {}
}

function enterApplication(greet) {
  $('authScreen').classList.remove('active');
  $('mainAppShell').classList.add('ready');
  renderAll();
  hideLoading();
  if (greet) showToast(greet);
  hydrateRemote();
  if (state.user) { remoteUpsertUser(state.user); fetchMaster(); }
  setTimeout(walkFigure, 900);
}

/* =========================================================
   PROFIL
   ========================================================= */
function avatarHtml(u) {
  if (!u) return '<span>Q</span>';
  return u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="" loading="lazy" />` : `<span>${esc((u.full_name || 'Q').charAt(0).toUpperCase())}</span>`;
}
function renderProfile() {
  if (!state.user) return;
  $('userSubtitle').textContent = state.user.master ? `👑 Master • ${state.user.full_name}` : `${state.user.full_name} • ${state.user.wa}`;
  $('headerAvatarBox').innerHTML = avatarHtml(state.user);
  $('profilePreviewCircle').innerHTML = avatarHtml(state.user);
  $('editProfileName').value = state.user.full_name;
  $('editProfileWa').value = state.user.wa;
  $('profileNawaNote').style.display = state.user.via === 'nawa' ? 'block' : 'none';
  const o = state.hijriOffset;
  $('hijriOffsetVal').textContent = o === 0 ? 'Sesuai kalender (0)' : `${o > 0 ? '+' : ''}${o} hari`;
}
function handleAvatarUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file || !state.user) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const m = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 160, 160);
    URL.revokeObjectURL(url);
    state.user.avatar_url = c.toDataURL('image/jpeg', 0.78);
    persist('user');
    renderProfile();
    showToast('Foto diperbarui — ketuk Simpan Profil');
  };
  img.src = url;
}
function changeHijriOffset(delta) {
  state.hijriOffset = Math.max(-2, Math.min(2, (state.hijriOffset || 0) + delta));
  hijriCache.clear();
  persist('hijriOffset');
  renderProfile();
  state.today = null;
  renderAll();
}
async function saveProfile() {
  if (!state.user) return;
  persist('user');
  remoteUpsertUser(state.user);
  closeModal('modalProfile');
  renderProfile();
  showToast('Profil tersimpan');
}

/* =========================================================
   MODAL
   ========================================================= */
function openModal(id) {
  $(id).classList.add('active');
  if (id === 'modalProfile') renderProfile();
  if (id === 'modalImsak') renderJadwal();
}
function closeModal(id) { $(id).classList.remove('active'); }

/* =========================================================
   RENDER: BERANDA / WAKTU
   ========================================================= */
function tzLabel() {
  const off = -new Date().getTimezoneOffset() / 60;
  return off === 7 ? 'WIB' : off === 8 ? 'WITA' : off === 9 ? 'WIT' : `GMT${off >= 0 ? '+' : ''}${off}`;
}

let clockTimer = null;
function renderClock(force) {
  const now = new Date();
  const key = dateKey(now);
  if (force || state.today !== key) {
    const dayChanged = state.today && state.today !== key;
    state.today = key;
    if (dayChanged) renderAll();
    const h = hijriOf(now);
    $('htDay').textContent = DAYS[now.getDay()];
    $('htHijri').textContent = hijriLabel(h);
    $('htGreg').textContent = gregLabel(now);
    $('htTz').textContent = tzLabel();
    $('momentPill').textContent = `${HIJRI_MONTHS[h.m - 1].toUpperCase()} ${h.y} H`;
  }
  const t = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  if (force || $('htClock').textContent !== t) {
    $('htClock').textContent = t;
    renderNextPrayer(now);
  }
}
/* Jam hanya jam:menit, jadi cukup diperbarui sekali tiap pergantian menit (hemat baterai). */
function startClock() {
  stopClock();
  renderClock(true);
  const tick = () => {
    if (!document.hidden) {
      if (state.tab === 0) renderClock(false);
      else if (state.today !== dateKey(new Date())) renderClock(true);
    }
    clockTimer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
  };
  clockTimer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
}
function stopClock() { if (clockTimer) clearTimeout(clockTimer); clockTimer = null; }

/* Jadwal sholat Pulau Bawean */
const PRAYERS = [['imsak', 'Imsak'], ['subuh', 'Subuh'], ['terbit', 'Terbit'], ['dhuha', 'Dhuha'], ['dzuhur', 'Dzuhur'], ['ashar', 'Ashar'], ['maghrib', 'Maghrib'], ['isya', 'Isya']];
const PRAYER_NEXT = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
let jadwal = store.get('jadwal', null);
const JADWAL_DEFAULT = { imsak: '03:31', subuh: '03:41', terbit: '04:58', dhuha: '05:26', dzuhur: '11:22', ashar: '14:46', maghrib: '17:32', isya: '18:46' };
const toMin = (s) => { const [a, b] = String(s).split(':').map(Number); return a * 60 + b; };
const addMin = (s, m) => { const t = (toMin(s) + m + 1440) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };

function currentJadwal() {
  const k = dateKey(new Date());
  if (jadwal && jadwal.date === k) return jadwal;
  const days = store.get('jadwalDays', {});
  if (days[k]) return { date: k, t: days[k], src: 'api' }; // dari simpanan offline
  return { date: k, t: JADWAL_DEFAULT, src: 'perkiraan' };
}
/* Simpan jadwal 7 hari ke depan agar tetap akurat saat offline */
let prefetching = false;
async function prefetchJadwal(now) {
  if (prefetching) return;
  prefetching = true;
  try {
    const days = store.get('jadwalDays', {});
    const keep = {};
    const today = dateKey(now);
    Object.keys(days).forEach((d) => { if (d >= today) keep[d] = days[d]; });
    for (let i = 1; i <= 7; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dk = dateKey(dt);
      if (keep[dk]) continue;
      if (!isOnline()) break;
      try {
        const res = await withTimeout(fetch(`https://api.myquran.com/v2/sholat/jadwal/1612/${dt.getFullYear()}/${pad(dt.getMonth() + 1)}/${pad(dt.getDate())}`), 8000);
        if (!res.ok) break;
        const j = ((await res.json()).data || {}).jadwal;
        if (!j) break;
        const t = {};
        PRAYERS.forEach(([key]) => { if (j[key]) t[key] = addMin(j[key], -1); });
        keep[dk] = t;
      } catch (_) { break; }
    }
    store.set('jadwalDays', keep);
  } catch (_) {}
  prefetching = false;
}
function renderNextPrayer(now) {
  const j = currentJadwal().t;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let next = PRAYER_NEXT.find((p) => toMin(j[p]) > nowMin);
  let diff;
  if (next) diff = toMin(j[next]) - nowMin;
  else { next = 'subuh'; diff = 1440 - nowMin + toMin(j.subuh); }
  const name = PRAYERS.find((p) => p[0] === next)[1];
  const hh = Math.floor(diff / 60), mm = diff % 60;
  $('htNext').textContent = `🕌 ${name} ${j[next]} • ${hh ? hh + ' jam ' : ''}${mm} menit lagi`;
  if ($('igNext')) $('igNext').textContent = `${name} ${j[next]}`;
}
function renderJadwal() {
  const cj = currentJadwal();
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const next = PRAYER_NEXT.find((p) => toMin(cj.t[p]) > nowMin) || 'subuh';
  $('baweanScheduleList').innerHTML = PRAYERS.filter((p) => cj.t[p[0]]).map(([k, n]) =>
    `<div class="jadwal-row${k === next ? ' next' : ''}"><span>${n}</span><strong>${esc(cj.t[k])} WIB</strong></div>`).join('');
  $('baweanScheduleMeta').textContent = `Pulau Bawean • Kab. Gresik (${cj.src === 'api' ? 'Kemenag RI, hari ini' : 'perkiraan, sedang memuat'})`;
}
async function fetchJadwal() {
  const now = new Date();
  const k = dateKey(now);
  if (jadwal && jadwal.date === k && jadwal.src === 'api') return;
  try {
    if (!isOnline()) return;
    const res = await withTimeout(fetch(`https://api.myquran.com/v2/sholat/jadwal/1612/${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())}`), 8000);
    if (!res.ok) return;
    const json = await res.json();
    const j = json && json.data && json.data.jadwal;
    if (!j) return;
    const t = {};
    // Pulau Bawean ± 1 menit lebih awal dari pesisir Gresik
    PRAYERS.forEach(([key]) => { if (j[key]) t[key] = addMin(j[key], -1); });
    jadwal = { date: k, t, src: 'api' };
    store.set('jadwal', jadwal);
    prefetchJadwal(now);
    renderNextPrayer(new Date());
    if ($('modalImsak').classList.contains('active')) renderJadwal();
  } catch (_) {}
}

/* =========================================================
   RENDER: AMALAN
   ========================================================= */
function todayHabits() {
  const ctx = buildDayContext(new Date());
  const list = momentHabits(ctx);
  state.custom.forEach((c) => list.push({ id: c.id, title: c.title, tag: 'Pribadi', kind: 'mine' }));
  return { ctx, list };
}
function habitItemHtml(h, i, withTag) {
  const done = !!(state.done[state.today] || {})[h.id];
  const tagCls = h.kind === 'special' ? ' special' : h.kind === 'weekly' ? ' weekly' : h.kind === 'mine' ? ' mine' : '';
  const side = h.quran ? `<button class="hb-quran" data-quranpage="${h.quran === true ? '' : h.quran}">Baca</button>`
    : h.kind === 'mine' && withTag ? `<button class="hb-side" data-delhabit="${esc(h.id)}" aria-label="Hapus">✕</button>` : '';
  return `<div class="step-item${done ? ' is-done' : ''}" data-habit="${esc(h.id)}">
    <span class="step-num-badge${done ? ' done' : ''}">${done ? '✓' : i + 1}</span>
    <span class="hb-main"><span class="hb-title">${esc(h.title)}</span>${withTag ? `<span class="hb-tag${tagCls}">${esc(h.tag)}</span>` : ''}</span>${side}</div>`;
}
function renderHabits() {
  const { ctx, list } = todayHabits();
  const d = state.done[state.today] || {};
  const h = ctx.h;
  $('todayDayTitle').textContent = `${DAYS[ctx.wd]}, ${h.d} ${HIJRI_MONTHS[h.m - 1]}`;
  $('amalanTitle').textContent = `Ceklis ${DAYS[ctx.wd]}, ${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y} H`;
  $('amalanSub').textContent = `${list.length} amalan menyesuaikan momen hari ini`;

  const focus = list.filter((x) => !d[x.id]).slice(0, 4);
  const homeList = focus.length ? focus : list.slice(0, 4);
  $('homeHabitsContainer').innerHTML = homeList.map((x, i) => habitItemHtml(x, i, true)).join('');

  const groups = [['special', 'KHUSUS MOMEN INI'], ['weekly', 'SUNNAH PEKAN & BULAN INI'], ['daily', 'AMALAN HARIAN'], ['mine', 'AMALAN PRIBADI']];
  let n = 0;
  $('fullHabitsContainer').innerHTML = groups.map(([k, label]) => {
    const items = list.filter((x) => x.kind === k);
    if (!items.length) return '';
    return `<div class="habit-group-label">${label}</div>` + items.map((x) => habitItemHtml(x, n++, true)).join('');
  }).join('');

  const total = list.length || 1;
  const doneCount = list.filter((x) => d[x.id]).length;
  const pct = Math.round((doneCount / total) * 100);
  renderHome(pct, doneCount, list.length);
}

/* ---------- Beranda: cincin, minggu ini, tilawah ---------- */
const QURAN_GOALS = [5, 10, 20];
function weekStats() {
  const now = new Date();
  const mondayOff = (now.getDay() + 6) % 7; // Senin = awal pekan
  const out = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOff + i);
    const k = dateKey(dt);
    const ids = momentHabits(buildDayContext(dt)).map((x) => x.id);
    const mine = k === dateKey(now) ? state.custom.map((c) => c.id) : [];
    const all = ids.concat(mine);
    const d = state.done[k] || {};
    const n = all.filter((id) => d[id]).length;
    out.push({ k, wd: dt.getDay(), frac: all.length ? n / all.length : 0, full: all.length > 0 && n >= all.length, today: k === dateKey(now), future: dt > now && k !== dateKey(now) });
  }
  return out;
}
function setRing(id, frac) { const el = $(id); if (!el) return; const f = Math.max(0, Math.min(1, frac)); el.setAttribute('stroke-dasharray', `${f * 100} 100`); el.style.opacity = f > 0 ? 1 : 0; }
function renderHome(pct, doneCount, totalCount) {
  if (!$('h2Pct')) return;
  const now = new Date();
  const goal = Number(store.get('quranGoal', 10)) || 10;
  const pages = todayQuranPages();
  const wk = weekStats();
  const fullDays = wk.filter((x) => x.full).length;
  const first = state.user ? String(state.user.full_name || '').trim().split(/\s+/)[0] : '';
  $('h2Hi').textContent = first ? `Assalamu'alaikum, ${first}` : "Assalamu'alaikum";
  $('h2Pct').textContent = pct;
  $('h2Amal').textContent = `${doneCount}/${totalCount}`;
  $('h2Hal').textContent = pages;
  $('h2Week').textContent = `${fullDays}/7`;
  setRing('rgA', pct / 100);
  setRing('rgB', pages / goal);
  setRing('rgC', fullDays / 7);
  // pekan
  $('wkRow').innerHTML = wk.map((x) => {
    const nm = ['Ahd', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][x.wd];
    const ring = x.full
      ? '<span class="wk-star">★</span>'
      : `<svg viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" fill="none" stroke="#eee7d8" stroke-width="3"/>${x.frac > 0 ? `<circle cx="13" cy="13" r="10" fill="none" stroke="#4f7758" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(4, Math.round(x.frac * 100))} 100" transform="rotate(-90 13 13)"/>` : ''}</svg>`;
    return `<div class="wk-d${x.today ? ' today' : ''}${x.future ? ' future' : ''}">${ring}<span>${nm}</span></div>`;
  }).join('');
  // kartu info
  const hj = hijriOf(now);
  $('igHijri').textContent = `${hj.d} ${HIJRI_MONTHS[hj.m - 1]}`;
  $('igAmal').textContent = `${doneCount}/${totalCount}`;
  const last = store.get('quranLast', null);
  $('igPage').textContent = last && last.page ? `Hal. ${last.page}` : 'Mulai';
  const nx = ($('htNext').textContent || '').replace('🕌 ', '').split(' • ')[0];
  $('igNext').textContent = nx || '—';
  // tilawah
  const tp = Math.min(100, Math.round((pages / goal) * 100));
  $('tlPct').textContent = `${tp}%`;
  $('tlNow').textContent = `${pages} hlm`;
  $('tlGoal').textContent = `Target ${goal} hlm`;
  $('tlJuz').textContent = `${(pages / 20).toFixed(1).replace(/\.0$/, '')} juz dibaca`;
  setRing('tlArc', pages / goal);
  $('tlMood').textContent = tp >= 100 ? '🤩' : tp >= 60 ? '😊' : tp >= 25 ? '🙂' : '😐';
  document.querySelectorAll('#tlStep button').forEach((b) => b.classList.toggle('on', Number(b.dataset.goal) === goal));
}
function walkFigure() {
  const f = $('h2Fig');
  if (!f || f.classList.contains('walk')) return;
  f.classList.add('walk');
  setTimeout(() => f.classList.remove('walk'), 2600);
}
function toggleHabit(id) {
  const k = state.today || dateKey(new Date());
  const d = state.done[k] || (state.done[k] = {});
  if (d[id]) delete d[id]; else d[id] = 1;
  pruneDone();
  persist('done');
  renderHabits();
}
function addHabit() {
  const title = $('newHabitTitle').value.trim();
  if (!title) return showToast('Tulis nama amalan');
  state.custom.push({ id: 'h_' + Date.now(), title });
  $('newHabitTitle').value = '';
  persist('custom');
  renderHabits();
  closeModal('modalAddHabit');
  showToast('Amalan pribadi ditambahkan');
}
function deleteHabit(id) {
  state.custom = state.custom.filter((c) => c.id !== id);
  persist('custom');
  renderHabits();
  showToast('Amalan pribadi dihapus');
}
async function saveProgress(silent) {
  persist('done');
  if (!state.user) return;
  const client = isOnline() ? await Promise.race([loadSupabase(), sleep(4000).then(() => null)]) : null;
  if (client) {
    try {
      const { list } = todayHabits();
      const d = state.done[state.today] || {};
      const today = state.today;
      await withTimeout(client.from('qalbu_habits').delete().eq('user_wa', state.user.wa).eq('habit_date', today), 10000);
      const { error } = await withTimeout(client.from('qalbu_habits').insert(list.map((h) => ({ user_wa: state.user.wa, habit_date: today, title: h.title, is_completed: !!d[h.id] }))), 10000);
      if (!error) { store.set('habitsDirty', ''); return silent ? undefined : showToast('Progres tersinkron ke server ✓'); }
    } catch (_) {}
  }
  store.set('habitsDirty', state.today); // dikirim otomatis saat online lagi
  if (!silent) showToast(isOnline() ? 'Progres tersimpan di perangkat' : 'Offline — progres tersimpan, dikirim saat online');
}

/* =========================================================
   LAYAR SELALU MENYALA (Quran, Tahlil, Istighosah)
   Wake Lock API; cadangan: video senyap berulang untuk HP/browser yang menolak.
   ========================================================= */
const QalbuWake = (() => {
  const owners = new Set();
  let lock = null, vid = null;
  const VIDEO = { webm: 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAH5EU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggHj7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYj4hxtp6pYGuZyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhB3NZQDgibCBELqBEJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYj4hxtp6pYGuWfIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnW/54EAo6OBAACAEAIAnQEqEAAQAABHCIWFiIWEiAICAAwNYAD+/6tQgKOVgQH0ALEBAAEQEAAYABhYL/QACAAAHFO7a5G7j7OBALeK94EB8YIBn/CBAw==', mp4: 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMsbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlZ0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAAAAABAAAAAAHObWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAQABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABeW1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAATlzdGJsAAAAuXN0c2QAAAAAAAAAAQAAAKlhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAL2F2Y0MBQsAK/+EAF2dCwAqmEXsBEAAAAwAQAAADAEDxImEYAQAFaMhCMsgAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAU0AAAFNAAAAAYc3R0cwAAAAAAAAABAAAAAgAAIAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAAAgAAAAEAAAAcc3RzegAAAAAAAAAAAAAAAgAAApEAAAAJAAAAFHN0Y28AAAAAAAAAAQAAA1wAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAACom1kYXQAAAJ/BgX//3vcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MCByZWY9MTYgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MToweDEzMSBtZT11bWggc3VibWU9MTAgcHN5PTEgcHN5X3JkPTEuMDA6MC4wMCBtaXhlZF9yZWY9MSBtZV9yYW5nZT0yNCBjaHJvbWFfbWU9MSB0cmVsbGlzPTIgOHg4ZGN0PTAgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTIgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBzdGl0Y2hhYmxlPTEgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTAgd2VpZ2h0cD0wIGtleWludD0yNTAga2V5aW50X21pbj0yIHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NjAgcmM9Y3JmIG1idHJlZT0xIGNyZj00MC4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4wMACAAAAACmWIgg3kxQABIHwAAAAFQZocE9Q=' };
  function video() {
    if (vid) return vid;
    vid = document.createElement('video');
    vid.setAttribute('playsinline', ''); vid.setAttribute('muted', ''); vid.muted = true; vid.loop = true;
    vid.setAttribute('aria-hidden', 'true'); vid.tabIndex = -1;
    vid.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
    vid.src = vid.canPlayType('video/webm') ? VIDEO.webm : VIDEO.mp4;
    document.body.appendChild(vid);
    return vid;
  }
  async function acquire() {
    if (!owners.size) return;
    if ('wakeLock' in navigator && !lock) {
      try {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
      } catch (_) { lock = null; }
    }
    if (!lock && owners.size) { try { await video().play(); } catch (_) {} }
  }
  function release() {
    if (lock) { try { lock.release(); } catch (_) {} lock = null; }
    if (vid) { try { vid.pause(); } catch (_) {} }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });
  return {
    on(who) { owners.add(who); acquire(); },
    off(who) { owners.delete(who); if (!owners.size) release(); },
    active: () => owners.size > 0
  };
})();
window.QalbuWake = QalbuWake;

/* =========================================================
   RENDER: MOMEN & BERANDA
   ========================================================= */
function renderMoment() {
  const ctx = buildDayContext(new Date());
  const info = contextDescription(ctx);
  $('mcIcon').textContent = info.icon;
  $('mcTitle').textContent = info.title;
  $('mcDesc').textContent = info.desc;
  $('momentCard').classList.toggle('special', !!info.special);

  const ups = upcomingMoments(new Date(), 4);
  $('upcomingList').innerHTML = ups.map((u) => `<div class="up-item">
      <div class="up-date"><b>${u.h.d}</b><small>${HIJRI_SHORT[u.h.m - 1]}</small></div>
      <div class="up-body"><div class="up-title">${u.icon} ${esc(u.title)}</div><div class="up-sub">${DAYS[u.date.getDay()]}, ${u.date.getDate()} ${MONTHS_GS[u.date.getMonth()]} ${u.date.getFullYear()}</div></div>
      <span class="up-count">${u.days === 0 ? 'Hari ini' : u.days === 1 ? 'Besok' : u.days + ' hari'}</span></div>`).join('');

  const doa = doaFor(ctx);
  $('doaTitle').textContent = ctx.ramadhan ? '✨ Doa & Niat Ramadhan' : `✨ Doa & Niat • ${HIJRI_MONTHS[ctx.h.m - 1]}`;
  $('doaList').innerHTML = doa.map((x) => `<div class="doa-item"><strong>${esc(x.t)}</strong><em>"${esc(x.txt)}"</em></div>`).join('');

  const showZakat = ctx.ramadhan || (ctx.h.m === 10 && ctx.h.d === 1) || (ctx.h.m === 8 && ctx.h.d >= 25);
  $('zakatCard').style.display = showZakat ? '' : 'none';
  $('infaqTitle').textContent = ctx.ramadhan ? '🤲 Infaq & Patungan Bukber' : ctx.h.m === 12 && ctx.h.d <= 13 ? '🤲 Infaq & Patungan Qurban' : '🤲 Infaq Komunitas';
  $('tasbihDzikir').textContent = ctx.h.m === 12 && ctx.h.d <= 13 ? 'Allahu Akbar • Laa ilaha illallah • Walillahil hamd'
    : ctx.h.m === 7 ? 'Astaghfirullahal \'azhim • Subhanallah • Alhamdulillah'
    : ctx.h.m === 3 ? 'Allahumma shalli \'ala Muhammad • Subhanallah'
    : 'Subhanallah • Alhamdulillah • Allahu Akbar';
}

function renderQuranResume() {
  const last = store.get('quranLast', null);
  let txt = 'Mulai membaca dari Al-Fatihah';
  if (last && last.page) txt = `Lanjutkan: ${last.surah || 'Halaman'} • Hal. ${last.page}`;
  $('quranResumeHome').textContent = txt;
  $('quranResumeIbadah').textContent = last && last.page ? `604 halaman • ${txt}` : '604 halaman • Mulai dari Al-Fatihah';
}

/* =========================================================
   CHAT
   ========================================================= */
const roomKey = (a, b) => [a, b].sort().join('_');
const fmtTime = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function isMyRoom(room) { return room === 'komunitas' || (state.user && String(room).split('_').includes(state.user.wa)); }

function mentionOf(m) {
  if (!state.user || m.sender_wa === state.user.wa) return false;
  const nm = (state.user.full_name || '').toLowerCase().split(' ')[0];
  return !!nm && (m.message_text || '').toLowerCase().includes('@' + nm);
}
function unreadIn(room) {
  const seen = state.lastSeen[room] || '';
  return state.messages.filter((m) => (m.room || 'komunitas') === room && m.sender_wa !== (state.user && state.user.wa) && String(m.created_at) > seen);
}
function markRoomSeen() {
  const last = state.messages.filter((m) => (m.room || 'komunitas') === state.activeRoom).slice(-1)[0];
  if (!last) return;
  state.lastSeen[state.activeRoom] = String(last.created_at);
  persist('lastSeen');
}

function renderChatRoster() {
  if (!state.user) return;
  const me = state.user.wa;
  const people = new Map();
  state.users.forEach((u) => { const w = normalizeWa(u.wa); if (w && w !== me) people.set(w, { wa: w, name: u.full_name, avatar: u.avatar_url || '' }); });
  state.messages.forEach((m) => { if (m.sender_wa && m.sender_wa !== me && !people.has(m.sender_wa)) people.set(m.sender_wa, { wa: m.sender_wa, name: m.sender_name, avatar: '' }); });

  const rooms = [{ id: 'komunitas', name: 'Grup Komunitas', avatar: '' }];
  people.forEach((p) => rooms.push({ id: roomKey(me, p.wa), name: p.name, avatar: p.avatar }));
  let totalUnread = 0, totalMention = 0;
  const rows = rooms.map((r) => {
    const un = unreadIn(r.id);
    const men = un.filter(mentionOf).length;
    totalUnread += un.length; totalMention += men;
    return { ...r, unread: un.length, mention: men };
  });
  const ub = $('unreadCountBadge'), mb = $('mentionCountBadge');
  ub.textContent = totalUnread; ub.style.display = totalUnread ? 'inline-flex' : 'none';
  mb.textContent = totalMention; mb.style.display = totalMention ? 'inline-flex' : 'none';

  const filtered = rows.filter((r) => state.chatFilter === 'unread' ? r.unread : state.chatFilter === 'mentions' ? r.mention : true)
    .sort((a, b) => (a.id === 'komunitas' ? -1 : b.id === 'komunitas' ? 1 : b.unread - a.unread));
  $('chatRosterContainer').innerHTML = filtered.map((r) => {
    const av = r.avatar ? `<img src="${esc(r.avatar)}" alt="" loading="lazy" />` : esc((r.name || 'U').charAt(0).toUpperCase());
    const badge = r.mention ? `<span class="blue-badge">@ ${r.mention}</span>` : r.unread ? `<span class="red-badge">${r.unread}</span>` : '';
    return `<div class="chat-contact-pill${state.activeRoom === r.id ? ' selected' : ''}" data-room="${esc(r.id)}" data-roomname="${esc(r.name)}" data-roomav="${esc(r.avatar || '')}">
      <div class="contact-left"><div class="contact-avatar">${av}</div><span class="contact-name">${esc(r.name)}</span></div>${badge}</div>`;
  }).join('') || '<div style="font-size:11px; color:#64748b; text-align:center; padding:12px 4px;">Kosong</div>';
}

function renderChatMessages() {
  if (!state.user) return;
  const me = state.user.wa;
  const msgs = state.messages.filter((m) => (m.room || 'komunitas') === state.activeRoom);
  let lastDay = '';
  const box = $('chatMessagesContainer');
  box.innerHTML = msgs.map((m) => {
    const d = new Date(m.created_at);
    const dk = isNaN(d) ? '' : dateKey(d);
    let sep = '';
    if (dk && dk !== lastDay) { lastDay = dk; sep = `<div class="chat-day-sep">${dk === dateKey(new Date()) ? 'Hari ini' : `${d.getDate()} ${MONTHS_GS[d.getMonth()]}`}</div>`; }
    const mine = m.sender_wa === me;
    return sep + (mine
      ? `<div class="msg-group me"><div class="msg-meta"><span>${fmtTime(m.created_at)}${m.pending ? (m.queued ? ' • menunggu koneksi' : ' • mengirim…') : ''}</span></div><div class="msg-bubble-me">${esc(m.message_text)}</div></div>`
      : `<div class="msg-group other"><div class="msg-meta"><strong>${esc(m.sender_name)}</strong> <span>${fmtTime(m.created_at)}</span></div><div class="msg-bubble-other">${esc(m.message_text)}</div></div>`);
  }).join('') || '<p style="font-size:11.5px; color:#64748b; text-align:center; margin:auto 0; padding:12px;">Belum ada pesan. Kirim pesan pertama Anda!</p>';
  box.scrollTop = box.scrollHeight;
}

function selectRoom(id, name, avatar) {
  state.activeRoom = id;
  state.activeRoomTitle = name;
  $('activeRoomTitle').textContent = name;
  $('activeRoomAvatar').innerHTML = (avatar ? `<img src="${esc(avatar)}" alt="" />` : `<span>${esc((name || 'G').charAt(0).toUpperCase())}</span>`) + '<span class="online-dot"></span>';
  markRoomSeen();
  renderChatRoster();
  renderChatMessages();
}

function addMessages(rows) {
  const ids = new Set(state.messages.map((m) => m.id));
  let changed = false;
  rows.forEach((r) => {
    if (!isMyRoom(r.room || 'komunitas')) return;
    if (ids.has(r.id)) return;
    const pendingIdx = state.messages.findIndex((m) => m.pending && m.sender_wa === r.sender_wa && m.message_text === r.message_text && m.room === r.room);
    const clean = { id: r.id, sender_wa: r.sender_wa, sender_name: r.sender_name, room: r.room || 'komunitas', message_text: r.message_text, created_at: r.created_at };
    if (pendingIdx >= 0) state.messages[pendingIdx] = clean; else state.messages.push(clean);
    ids.add(r.id);
    changed = true;
  });
  if (!changed) return;
  state.messages.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  if (state.messages.length > 300) state.messages = state.messages.slice(-300);
  persistMessages();
  if (state.tab === 2) { markRoomSeen(); renderChatRoster(); renderChatMessages(); }
}
const persistMessages = debounce(() => persist('messages'), 400);

async function sendChatMessage(e) {
  e.preventDefault();
  const input = $('chatInputText');
  const text = input.value.trim();
  if (!text || !state.user) return;
  const msg = { id: 'tmp_' + Date.now(), sender_wa: state.user.wa, sender_name: state.user.full_name, room: state.activeRoom, message_text: text, created_at: new Date().toISOString(), pending: true };
  state.messages.push(msg);
  input.value = '';
  renderChatMessages();
  const row = { sender_wa: msg.sender_wa, sender_name: msg.sender_name, sender_avatar: '', room: msg.room, message_text: msg.message_text };
  const client = isOnline() ? await Promise.race([loadSupabase(), sleep(5000).then(() => null)]) : null;
  if (!client) { msg.queued = true; persist('messages'); outboxAdd('msg', row); renderChatMessages(); return showToast('Offline — pesan dikirim otomatis saat online'); }
  try {
    const { data, error } = await withTimeout(client.from('qalbu_messages').insert([row]).select().single(), 10000);
    if (error) throw error;
    addMessages([data]);
  } catch (e) {
    if (e && e.code) { msg.pending = false; persist('messages'); renderChatMessages(); return showToast('Pesan ditolak server'); }
    msg.queued = true;
    persist('messages');
    outboxAdd('msg', row);
    renderChatMessages();
    showToast('Koneksi lemah — pesan dikirim otomatis nanti');
  }
}

let rtChannel = null;
function startRealtime() {
  if (!sb || rtChannel || !state.user) return;
  try {
    rtChannel = sb.channel('qalbu-chat')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'qalbu_messages' }, (p) => { if (p && p.new) addMessages([p.new]); })
      .subscribe((status) => { $('chatConnState').textContent = status === 'SUBSCRIBED' ? '● Terhubung langsung' : 'Menyambungkan…'; });
  } catch (_) {}
}
function stopRealtime() { try { if (rtChannel && sb) sb.removeChannel(rtChannel); } catch (_) {} rtChannel = null; }

/* =========================================================
   KOMUNITAS: TUMPUKAN KARTU (AGENDA + MOMEN HIJRIAH)
   ========================================================= */
let stackTop = 0, stackBusy = false;
function stackItems() {
  const moments = upcomingMoments(new Date(), 5).map((u) => ({
    badge: `MOMEN • ${u.h.d} ${HIJRI_MONTHS[u.h.m - 1].toUpperCase()}`,
    title: `${u.icon} ${u.title}`,
    meta: `📅 ${DAYS[u.date.getDay()]}, ${u.date.getDate()} ${MONTHS_GS[u.date.getMonth()]} ${u.date.getFullYear()}`,
    status: u.days === 0 ? 'Hari ini' : u.days === 1 ? 'Besok' : `${u.days} hari lagi`
  }));
  const events = state.events.map((ev) => ({
    badge: `AGENDA • ${String(ev.day_label || '').toUpperCase()}`,
    title: ev.title,
    meta: `🕰️ ${ev.event_time || ''}`,
    status: ev.is_done ? '✓ Terlaksana' : 'Agenda komunitas'
  }));
  return events.concat(moments);
}
function renderStack() {
  const deck = $('communityStackDeck');
  const cards = stackItems();
  const total = cards.length;
  if (!total) { deck.innerHTML = ''; return; }
  stackTop = ((stackTop % total) + total) % total;
  deck.innerHTML = cards.map((c, idx) => {
    const rel = (idx - stackTop + total) % total;
    const cls = rel === 0 ? 'top-card' : rel === 1 ? 'mid-card' : rel === 2 ? 'back-card' : 'hidden-card';
    if (rel > 3 && rel < total - 1) return '';
    return `<div class="stacked-card ${cls}" data-stack="${idx}">
      <div><span style="display:inline-block; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px; background:${rel === 0 ? 'rgba(255,255,255,0.2)' : 'var(--sage-100)'}; color:${rel === 0 ? '#fff' : 'var(--sage-800)'};">${esc(c.badge)}</span>
      <div style="font-size:16px; font-weight:800; margin-top:10px; line-height:1.3;">${esc(c.title)}</div>
      <div style="font-size:12px; margin-top:5px; opacity:${rel === 0 ? '0.9' : '0.72'};">${esc(c.meta)}</div></div>
      <div style="font-size:11.5px; font-weight:800;">${esc(c.status)}</div></div>`;
  }).join('');
}
function stackTap(idx) {
  const total = stackItems().length;
  if (stackBusy || total <= 1) return;
  if (idx === stackTop) {
    stackBusy = true;
    const el = document.querySelector(`[data-stack="${idx}"]`);
    if (el) el.classList.add('swiping-over-back');
    setTimeout(() => { stackTop = (stackTop + 1) % total; renderStack(); stackBusy = false; }, 420);
  } else { stackTop = (stackTop + 1) % total; renderStack(); }
}
async function addEvent() {
  const day_label = $('newEventDay').value.trim() || hijriLabel(hijriOf(new Date()));
  const title = $('newEventTitle').value.trim();
  const event_time = $('newEventTime').value.trim() || '-';
  if (!title) return showToast('Tulis judul kegiatan');
  const ev = { id: 'ev_' + Date.now(), day_label, title, event_time, location: 'Komunitas', is_done: false };
  state.events.unshift(ev);
  persist('events');
  stackTop = 0;
  renderStack();
  ['newEventDay', 'newEventTitle', 'newEventTime'].forEach((i) => { $(i).value = ''; });
  closeModal('modalAddEvent');
  showToast('Kegiatan tersimpan');
  const erow = { day_label, title, event_time, location: 'Komunitas', is_done: false };
  const client = isOnline() ? await Promise.race([loadSupabase(), sleep(5000).then(() => null)]) : null;
  let okE = false;
  if (client) { try { const r = await withTimeout(client.from('qalbu_events').insert([erow]), 10000); okE = !r.error; if (r.error && r.error.code) return; } catch (_) {} }
  if (!okE) { outboxAdd('event', erow); showToast('Offline — agenda dikirim otomatis saat online'); }
}

/* Infaq */
function renderInfaq() {
  const sum = state.donations.reduce((a, d) => a + Number(d.amount || 0), 0);
  $('infaqTotalBox').textContent = `Total Infaq Terkumpul: Rp ${sum.toLocaleString('id-ID')}`;
  $('infaqListBody').innerHTML = state.donations.slice(0, 30).map((d) => `<div class="infaq-row">
      <div><strong>${esc(d.donor_name)}</strong><div style="color:var(--text-muted); font-size:11px;">${esc(d.note || '-')}</div></div>
      <strong style="color:var(--sage-800); white-space:nowrap;">Rp ${Number(d.amount).toLocaleString('id-ID')}</strong></div>`).join('') || '<p class="pc-sub">Belum ada catatan infaq.</p>';
}
async function addDonation() {
  const donor_name = $('donorName').value.trim() || (state.user ? state.user.full_name : 'Hamba Allah');
  const amount = parseInt($('donorAmount').value || '0', 10);
  const note = $('donorNote').value.trim() || 'Infaq komunitas';
  if (!amount || amount <= 0) return showToast('Masukkan nominal infaq');
  state.donations.unshift({ donor_name, amount, note, created_at: new Date().toISOString() });
  persist('donations');
  renderInfaq();
  $('donorAmount').value = '';
  $('donorNote').value = '';
  showToast('Infaq tercatat');
  const drow = { donor_name, amount, note };
  const client = isOnline() ? await Promise.race([loadSupabase(), sleep(5000).then(() => null)]) : null;
  let okD = false;
  if (client) { try { const r = await withTimeout(client.from('qalbu_donations').insert([drow]), 10000); okD = !r.error; if (r.error && r.error.code) return; } catch (_) {} }
  if (!okD) { outboxAdd('don', drow); showToast('Offline — infaq dikirim otomatis saat online'); }
}

/* Tasbih & zakat */
function tasbihTap() {
  state.tasbih += 1;
  if (navigator.vibrate) { try { navigator.vibrate(state.tasbih % state.tasbihTarget === 0 ? [40, 60, 40] : 18); } catch (_) {} }
  $('tasbihCount').textContent = state.tasbih;
  if (state.tasbih % state.tasbihTarget === 0) showToast(`Target ${state.tasbihTarget}x tercapai!`);
}
function calcZakat() {
  const people = Math.max(1, parseInt($('zakatPeople').value || '1', 10));
  const rate = Math.max(0, parseInt($('zakatRate').value || '0', 10));
  $('zakatResult').textContent = `Total Zakat Fitrah (${people} jiwa): Rp ${(people * rate).toLocaleString('id-ID')} (atau ${(people * 2.5).toFixed(1).replace('.', ',')} kg beras)`;
}

/* =========================================================
   SINKRON DATA SERVER
   ========================================================= */
let hydrating = false;
async function hydrateRemote() {
  if (hydrating || !state.user) return;
  hydrating = true;
  const client = isOnline() ? await Promise.race([loadSupabase(), sleep(6000).then(() => null)]) : null;
  if (!client) { $('chatConnState').textContent = 'Offline'; hydrating = false; return; }
  const me = state.user.wa;
  try {
    const [ev, us, msg, don] = await withTimeout(Promise.all([
      client.from('qalbu_events').select('id, day_label, title, event_time, location, is_done, created_at').order('created_at', { ascending: false }).limit(30),
      client.from('qalbu_users').select('wa, full_name, avatar_url').limit(500),
      client.from('qalbu_messages').select('id, sender_wa, sender_name, room, message_text, created_at').or(`room.eq.komunitas,room.like.%${me}%`).order('created_at', { ascending: false }).limit(150),
      client.from('qalbu_donations').select('donor_name, amount, note, created_at').order('created_at', { ascending: false }).limit(50)
    ]), 15000);
    if (ev.data) { state.events = ev.data; persist('events'); }
    if (us.data) { state.users = us.data.map((u) => ({ wa: normalizeWa(u.wa), full_name: u.full_name, avatar_url: u.avatar_url || '' })); persist('users'); }
    if (don.data) { state.donations = don.data; persist('donations'); }
    if (msg.data) {
      state.messages = state.messages.filter((m) => m.pending || String(m.id).startsWith('tmp_'));
      addMessages(msg.data.reverse());
      persist('messages');
    }
    if (ev.error && /relation .* does not exist/i.test(ev.error.message || '')) $('chatConnState').textContent = 'Tabel server belum dibuat';
    else $('chatConnState').textContent = 'Tersambung';
    if (state.tab === 3) { renderStack(); renderInfaq(); }
    if (state.tab === 2) { renderChatRoster(); renderChatMessages(); }
    startRealtime();
    pullQuranPos();
    flushOutbox();
  } catch (e) {
    $('chatConnState').textContent = 'Offline';
  }
  hydrating = false;
}

/* =========================================================
   RENDER SEMUA
   ========================================================= */
function renderAll() {
  state.today = dateKey(new Date());
  renderProfile();
  renderClock(true);
  renderHabits();
  renderMoment();
  renderQuranResume();
  if (state.tab === 2) { renderChatRoster(); renderChatMessages(); }
  if (state.tab === 3) { renderStack(); renderInfaq(); }
}

/* =========================================================
   AL-QUR'AN (dimuat saat pertama kali dibuka)
   ========================================================= */
let quranLoading = null;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function openQuran(opts) {
  if (!window.QalbuQuran) {
    showLoading("Membuka Al-Qur'an…");
    try {
      quranLoading = quranLoading || Promise.all([loadScript('./page-flip.js?v=2.0.7'), loadScript('./mushaf-data.js?v=2.1')]).then(() => loadScript('./quran.js?v=2.1'));
      await quranLoading;
    } catch (_) {
      quranLoading = null;
      hideLoading();
      return showToast("Gagal memuat Al-Qur'an. Periksa koneksi.");
    }
    hideLoading();
  }
  window.QalbuQuran.open(opts || {});
}
window.addEventListener('qalbu:quranpage', () => { renderQuranResume(); const l = store.get('quranLast', null); if ($('igPage')) $('igPage').textContent = l && l.page ? `Hal. ${l.page}` : 'Mulai'; });

/* =========================================================
   AUTO SAVE PROGRES BACA QUR'AN
   - halaman terakhir tersimpan setiap pindah halaman (di perangkat)
   - ceklis Tilawah hari ini otomatis tercentang setelah membaca
   - disinkronkan ke server otomatis (tanpa menekan "Simpan progres")
   ========================================================= */
function todayQuranPages() {
  const j = store.get('quranToday', null);
  return j && j.d === dateKey(new Date()) && Array.isArray(j.pages) ? j.pages.length : 0;
}
function autoMarkTilawah() {
  const n = todayQuranPages();
  if (!n || !state.user) return;
  const k = dateKey(new Date());
  if (state.today !== k) state.today = k;
  const d = state.done[k] || (state.done[k] = {});
  const { list } = todayHabits();
  let changed = false;
  list.forEach((h) => {
    if (h.quran !== true || d[h.id]) return;
    const need = h.id === 'm9_tadarus' ? 20 : 1; // 1 juz = 20 halaman
    if (n >= need) { d[h.id] = 1; changed = true; }
  });
  if (!changed) return;
  pruneDone();
  persist('done');
  renderHabits();
  if (store.get('autoToastDay', '') !== k) { store.set('autoToastDay', k); showToast('Tilawah hari ini tercatat otomatis ✓'); }
}
async function pushQuranPos() {
  const last = store.get('quranLast', null);
  if (!state.user || !last || !last.page) return;
  const client = isOnline() ? await Promise.race([loadSupabase(), sleep(4000).then(() => null)]) : null;
  if (!client) return store.set('quranDirty', true);
  try {
    const { error } = await client.from('qalbu_quran').upsert([{ user_wa: state.user.wa, last_page: last.page, last_surah: last.surah || '', updated_at: new Date(last.at || Date.now()).toISOString() }], { onConflict: 'user_wa' });
    if (error) throw error;
    store.set('quranDirty', false);
  } catch (_) { store.set('quranDirty', true); }
}
async function pullQuranPos() {
  if (!state.user) return;
  const client = await loadSupabase();
  if (!client) return;
  try {
    const { data } = await client.from('qalbu_quran').select('last_page, last_surah, updated_at').eq('user_wa', state.user.wa).maybeSingle();
    if (!data || !data.last_page) return;
    const local = store.get('quranLast', null);
    const at = new Date(data.updated_at).getTime();
    if (!local || !local.page || at > (local.at || 0)) {
      store.set('quranLast', { page: data.last_page, surah: data.last_surah || '', at });
      renderQuranResume();
    } else if (store.get('quranDirty', false)) pushQuranPos();
  } catch (_) {}
}
const syncQuranSoon = debounce(() => { saveProgress(true); pushQuranPos(); }, 4000);
window.addEventListener('qalbu:quranread', () => { autoMarkTilawah(); renderHabits(); syncQuranSoon(); });
window.addEventListener('qalbu:quransave', () => { autoMarkTilawah(); saveProgress(true); pushQuranPos(); });


let tahlilLoading = null;
async function openTahlil(kind) {
  if (!window.QalbuTahlil) {
    showLoading('Membuka…');
    try {
      tahlilLoading = tahlilLoading || loadScript('./tahlil-data.js?v=2.6').then(() => loadScript('./tahlil.js?v=2.6'));
      await tahlilLoading;
    } catch (_) {
      tahlilLoading = null; hideLoading();
      return showToast('Gagal memuat. Periksa koneksi.');
    }
    hideLoading();
  }
  window.QalbuTahlil.open({ kind });
}

/* =========================================================
   CEK UPDATE
   ========================================================= */
function cmpVer(a, b) {
  const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1; }
  return 0;
}
function setUpdateMsg(text, cls) {
  const m = $('authUpdMsg'), n = $('infoUpdMsg');
  if (m) { m.textContent = text; m.className = cls || ''; }
  if (n) n.textContent = text;
}
let updating = false;
async function checkUpdate() {
  if (updating) return;
  updating = true;
  const btns = [$('btnCekUpdate'), $('btnCekUpdateAuth')].filter(Boolean);
  btns.forEach((b) => { b.disabled = true; b.textContent = 'Memeriksa…'; });
  setUpdateMsg('Memeriksa versi terbaru di server…');
  let remote = null;
  try {
    const r = await fetch(`./manifest.json?ts=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) remote = (await r.json()).version || null;
  } catch (_) {}
  const finish = (msg, cls) => {
    btns.forEach((b) => { b.disabled = false; b.textContent = 'Cek Update'; });
    setUpdateMsg(msg, cls);
    showToast(msg);
    updating = false;
  };
  if (!remote) return finish(isOnline() ? 'Tidak bisa memeriksa. Periksa koneksi internet.' : 'Sedang offline. Aplikasi tetap bisa dipakai; periksa update saat online.', 'err');
  if (cmpVer(remote, APP_VERSION) <= 0) return finish(`Sudah versi terbaru (${APP_VERSION})`, 'ok');
  setUpdateMsg(`Versi ${remote} ditemukan (terpasang ${APP_VERSION}). Memperbarui…`, 'new');
  showToast(`Memperbarui ke versi ${remote}…`);
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.startsWith('qalbu-quran')).map((k) => caches.delete(k)));
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
  } catch (_) {}
  // paksa cache HTTP browser memuat ulang halaman utama sebelum reload
  try { await Promise.all([fetch('./index.html', { cache: 'reload' }), fetch('./manifest.json', { cache: 'reload' })]); } catch (_) {}
  setTimeout(() => location.reload(), 500);
}

/* =========================================================
   EVENT (satu delegasi untuk seluruh app — ringan)
   ========================================================= */
function bindEvents() {
  document.addEventListener('click', (e) => {
    const t = e.target;
    const q = t.closest('[data-quranpage]');
    if (q) { e.stopPropagation(); const p = q.dataset.quranpage; return openQuran(p ? { page: Number(p) } : {}); }
    const qq = t.closest('[data-quran]');
    if (qq) return openQuran(qq.dataset.quran === 'list' ? { list: true } : {});
    if (t.closest('#h2Fig')) return walkFigure();
    const gl = t.closest('[data-goal]');
    if (gl) { store.set('quranGoal', Number(gl.dataset.goal)); return renderHabits(); }
    const th = t.closest('[data-tahlil]');
    if (th) return openTahlil(th.dataset.tahlil);
    const del = t.closest('[data-delhabit]');
    if (del) { e.stopPropagation(); return deleteHabit(del.dataset.delhabit); }
    if (t.closest('#btnQuranOffline')) return downloadQuranOffline();
    const ths = t.closest('[data-theme-set]');
    if (ths) { store.set('theme', ths.getAttribute('data-theme-set')); return applyTheme(ths.getAttribute('data-theme-set')); }
    const hb = t.closest('[data-habit]');
    if (hb) return toggleHabit(hb.dataset.habit);
    const nav = t.closest('[data-nav]');
    if (nav) return navigateTo(nav.dataset.nav, true);
    const op = t.closest('[data-open]');
    if (op) return openModal(op.dataset.open);
    const cl = t.closest('[data-close]');
    if (cl) return closeModal(cl.dataset.close);
    if (t.classList.contains('modal-backdrop')) return closeModal(t.id);
    const room = t.closest('[data-room]');
    if (room) return selectRoom(room.dataset.room, room.dataset.roomname, room.dataset.roomav);
    const cf = t.closest('[data-chatfilter]');
    if (cf) {
      state.chatFilter = cf.dataset.chatfilter;
      document.querySelectorAll('.chat-tab-pill').forEach((b) => b.classList.toggle('active', b === cf));
      return renderChatRoster();
    }
    const st = t.closest('[data-stack]');
    if (st) return stackTap(Number(st.dataset.stack));
    const ts = t.closest('[data-tasbih]');
    if (ts) { state.tasbihTarget = Number(ts.dataset.tasbih); $('tasbihTargetInfo').textContent = `Target putaran: ${state.tasbihTarget}x`; return; }
    const ho = t.closest('[data-hoff]');
    if (ho) return changeHijriOffset(Number(ho.dataset.hoff));
    const ac = t.closest('[data-action]');
    if (!ac) return;
    switch (ac.dataset.action) {
      case 'saveProgress': return saveProgress();
      case 'addDonation': return addDonation();
      case 'addHabit': return addHabit();
      case 'addEvent': return addEvent();
      case 'saveProfile': return saveProfile();
      case 'checkUpdate': return checkUpdate();
      case 'tasbih': return tasbihTap();
      case 'tasbihReset': state.tasbih = 0; $('tasbihCount').textContent = 0; return;
    }
  });
  $('btnLockRecheck').addEventListener('click', recheckLock);
  $('chatStickyComposeBubble').addEventListener('submit', sendChatMessage);
  $('avatarInput').addEventListener('change', handleAvatarUpload);
  $('zakatPeople').addEventListener('input', calcZakat);
  $('zakatRate').addEventListener('input', calcZakat);
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    if (state.today !== dateKey(new Date())) renderAll(); else renderClock(true);
    if (!state.user) { if ($('authScreen').classList.contains('active') && readNawaMe()) recheckLock(); return; }
    const before = state.user.wa;
    if (!(await guard(false))) return;
    syncWithNawa();
    if (state.user && state.user.wa !== before) { renderAll(); hydrateRemote(); }
    fetchJadwal();
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== 'nawa_me') return;
    if (!readNawaMe()) return lockApp('none');
    const before = state.user && state.user.wa;
    syncWithNawa();
    if (before && state.user && before !== state.user.wa) location.reload();
    else if (!before && $('authScreen').classList.contains('active')) recheckLock();
  });
}

/* =========================================================
   BOOT
   ========================================================= */
let booted = false;
function boot() {
  applyTheme(store.get('theme', 'sage'));
  if (booted) return;
  booted = true;
  initBackLock();
  bindEvents();
  const now = new Date();
  $('splashHijri').textContent = hijriLabel(hijriOf(now));
  $('authVerText').textContent = 'Versi terpasang: ' + APP_VERSION;
  $('infoUpdMsg').textContent = 'Versi terpasang: ' + APP_VERSION;
  $('authBadge').textContent = `🌙 QALBU APP v${APP_VERSION} • ${HIJRI_MONTHS[hijriOf(now).m - 1].toUpperCase()} ${hijriOf(now).y} H`;
  syncWithNawa();
  startClock();
  fetchJadwal();
  updateOfflineBar();
  if (store.get('quranOffline', false) && $('btnQuranOffline')) { $('btnQuranOffline').textContent = 'Unduh ulang'; $('quranOffMsg').textContent = "Al-Qur'an tersimpan untuk offline ✓"; }
  setTimeout(() => {
    $('splashScreen').classList.add('hidden');
    if (state.user) { enterApplication(); guard(true); }
    else { lockApp('none'); }
  }, 750);
  setTimeout(() => loadSupabase(), 300);
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
      // v2.5: pastikan semua file tersimpan untuk offline, lalu tampilkan statusnya
      navigator.serviceWorker.ready.then((r) => { if (r.active && isOnline()) r.active.postMessage('ensure'); }).catch(() => {});
      setTimeout(checkOfflineReady, 2500);
    });
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
