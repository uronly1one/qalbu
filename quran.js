/*!
 * Qalbu App v2.0 — Al-Qur'an Mushaf (mode halaman + animasi balik halaman)
 * Hak cipta © 2026 Qalbu App (uronly1one). Seluruh hak dilindungi.
 * Animasi halaman: StPageFlip (MIT). Data halaman: quran-qcf4 (MIT). Font: QCF4 Mushaf Madinah via CDN.
 */
(function () {
  'use strict';
  const D = window.QALBU_MUSHAF;
  const TOTAL = 604;
  const FONT_BASES = (window.QALBU_FONT_BASES || [
    'https://cdn.jsdelivr.net/npm/quran-qcf4@1.1.0/fonts-woff2/',
    'https://unpkg.com/quran-qcf4@1.1.0/fonts-woff2/'
  ]);
  const LSKEY = 'qalbu_v14_quranLast';
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const toAr = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- font ---------- */
  const fonts = {};
  function fontFile(key) { return key === 'bsml' ? 'QCF4_QBSML.woff2' : `QCF4_Hafs_${String(key).padStart(2, '0')}_W.woff2`; }
  function family(key) { return key === 'bsml' ? 'qcf4_bsml' : 'qcf4_' + String(key).padStart(2, '0'); }
  function loadFont(key) {
    if (fonts[key]) return fonts[key];
    const src = FONT_BASES.map((b) => `url(${b}${fontFile(key)}) format('woff2')`).join(', ');
    const ff = new FontFace(family(key), src, { display: 'block' });
    fonts[key] = ff.load().then((f) => { document.fonts.add(f); return f; }).catch((e) => { delete fonts[key]; throw e; });
    return fonts[key];
  }

  /* ---------- meta ---------- */
  const SURAH = D.surahs; // [nama, arab, halamanAwal, jumlahAyat, makkiyah]
  function juzOf(p) { let j = 1; for (let i = 0; i < D.juz.length; i++) if (D.juz[i] <= p) j = i + 1; return j; }
  function surahTop(p) {
    const lines = D.pages[p - 1][1];
    const starting = [];
    let before = 1;
    SURAH.forEach((s, i) => { if (s[2] === p) starting.push(i + 1); else if (s[2] < p) before = i + 1; });
    if (starting.length && lines[0].charAt(0) === 'H') return starting[0];
    return before;
  }

  /* ---------- state ---------- */
  let root, stage, bookEl, pf = null, pageEls = [], cur = 1, geo = null, rendered = new Set(), built = false;
  let sheetTab = 'surah';
  let flipping = false, lite = false, dwellT = null, idleT = null, savedT = null, readCount = 0;
  const LS_LITE = 'qalbu_v14_quranLite', LS_TODAY = 'qalbu_v14_quranToday';
  try { lite = localStorage.getItem(LS_LITE) === '1'; } catch (_) {}
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const idle = (fn, t) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: t || 500 }) : setTimeout(fn, 60));

  function readLast() { try { return JSON.parse(localStorage.getItem(LSKEY)) || null; } catch (_) { return null; } }
  function saveLast(p) {
    const s = SURAH[surahTop(p) - 1];
    try { localStorage.setItem(LSKEY, JSON.stringify({ page: p, surah: s[0], at: Date.now() })); } catch (_) {}
    window.dispatchEvent(new CustomEvent('qalbu:quranpage', { detail: { page: p } }));
  }

  /* ---------- kerangka UI ---------- */
  function buildShell() {
    root = document.getElementById('quranReader');
    root.innerHTML = `
      <div class="qr-top">
        <button class="qr-ib" data-q="close" aria-label="Tutup">‹</button>
        <div class="qr-title"><b id="qrSurah">Al-Fatihah</b><small id="qrMeta">Juz 1 • Halaman 1</small><i class="qr-saved" id="qrSaved">✓ Progres tersimpan</i></div>
        <button class="qr-ib qr-lite" data-q="lite" id="qrLite" aria-label="Mode ringan" title="Mode ringan (tanpa animasi lengkung)">⚡</button>
        <button class="qr-ib" data-q="list" aria-label="Daftar surah">☰</button>
      </div>
      <div class="qr-stage" id="qrStage"><div class="qr-mirror"><div class="qr-book" id="qrBook"></div></div><div class="qr-hint" id="qrHint">Geser ke kanan ➜ halaman berikutnya</div></div>
      <div class="qr-bottom">
        <button class="qr-ib" data-q="next" aria-label="Halaman berikutnya">‹</button>
        <input type="range" id="qrRange" min="1" max="${TOTAL}" value="1" aria-label="Pilih halaman" />
        <span class="qr-pg" id="qrPg">1 / ${TOTAL}</span>
        <button class="qr-ib" data-q="prev" aria-label="Halaman sebelumnya">›</button>
      </div>
      <div class="qr-sheet-back" data-q="sheetclose"></div>
      <div class="qr-sheet" id="qrSheet">
        <div class="qs-grip"></div>
        <div class="qs-tabs"><button class="active" data-qtab="surah">Surah</button><button data-qtab="juz">Juz</button></div>
        <input class="qs-search" id="qsSearch" type="search" placeholder="Cari surah atau nomor…" autocomplete="off" />
        <div class="qs-list" id="qsList"></div>
      </div>`;
    stage = root.querySelector('#qrStage');
    bookEl = root.querySelector('#qrBook');

    root.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]');
      if (q) {
        const a = q.dataset.q;
        if (a === 'close') return close();
        if (a === 'list') return openSheet();
        if (a === 'lite') return toggleLite();
        if (a === 'sheetclose') return closeSheet();
        if (a === 'next') return go(cur + 1, true);
        if (a === 'prev') return go(cur - 1, true);
      }
      const tab = e.target.closest('[data-qtab]');
      if (tab) { sheetTab = tab.dataset.qtab; root.querySelectorAll('[data-qtab]').forEach((b) => b.classList.toggle('active', b === tab)); return renderList(); }
      const it = e.target.closest('[data-qgo]');
      if (it) { closeSheet(); return go(Number(it.dataset.qgo), false); }
    });
    root.querySelector('#qsSearch').addEventListener('input', renderList);
    const range = root.querySelector('#qrRange');
    range.addEventListener('input', () => { root.querySelector('#qrPg').textContent = `${range.value} / ${TOTAL}`; });
    range.addEventListener('change', () => go(Number(range.value), false));
    bindGestures();
    let rt;
    window.addEventListener('resize', () => { if (!root.classList.contains('open')) { geo = null; return; } clearTimeout(rt); rt = setTimeout(() => rebuildBook(), 250); });
  }

  /* ---------- geometri halaman ---------- */
  function computeGeo() {
    const sw = stage.clientWidth - 16, sh = stage.clientHeight - 8;
    const ratio = 0.64;
    let pw = Math.min(sw, sh * ratio, 560);
    let ph = pw / ratio;
    if (ph > sh) { ph = sh; pw = ph * ratio; }
    pw = Math.floor(pw); ph = Math.floor(ph);
    return { pw, ph };
  }

  function makePageEl(p) {
    const el = document.createElement('div');
    el.className = 'mp';
    el.dataset.p = p;
    el.innerHTML = `<div class="mp-in"><div class="mp-frame"><div class="mp-head"><span class="mh-s"></span><span class="mh-j"></span></div><div class="mp-body"></div><div class="mp-foot">${toAr(p)}</div><div class="mp-load"><i></i></div></div></div>`;
    return el;
  }

  /* ---------- render isi halaman ---------- */
  const mctx = document.createElement('canvas').getContext('2d');
  function measure(text, fam, size) { mctx.font = `${size}px "${fam}"`; return mctx.measureText(text).width; }

  async function renderPage(p) {
    if (p < 1 || p > TOTAL || rendered.has(p)) return;
    rendered.add(p);
    const el = pageEls[p - 1];
    const [fn, lines] = D.pages[p - 1];
    const needs = new Set([fn]);
    lines.forEach((l) => { if (l[0] === 'H') needs.add('bsml'); if (l[0] === 'B') needs.add(1); });
    try { await Promise.all([...needs].map(loadFont)); }
    catch (_) {
      rendered.delete(p);
      const ld = el.querySelector('.mp-load');
      ld.innerHTML = '<span>Gagal memuat mushaf.<br/>Ketuk untuk coba lagi.</span>';
      ld.onclick = () => { ld.innerHTML = '<i></i>'; renderPage(p); };
      return;
    }
    if (!rendered.has(p)) return;
    const body = el.querySelector('.mp-body');
    const s = SURAH[surahTop(p) - 1];
    el.querySelector('.mh-s').textContent = `${s[0]}`;
    el.querySelector('.mh-j').textContent = `Juz ${juzOf(p)}`;
    const bw = geo.bodyW, bh = geo.bodyH;
    const short = lines.length < 15;
    const lineH = bh / 15;
    const fam = family(fn);
    let maxW = 0;
    lines.forEach((l) => { if (l[0] !== 'H' && l[0] !== 'B') maxW = Math.max(maxW, measure(l, fam, 100)); });
    let fs = maxW ? (bw * 0.985 * 100) / maxW : lineH * 0.6;
    fs = short ? Math.min(fs * 0.86, lineH * 0.95) : Math.min(fs, lineH * 0.78);
    const html = lines.map((l) => {
      if (l[0] === 'H') {
        const t = l.slice(1);
        const hfs = Math.min(lineH * 0.8, (bw * 0.9 * 100) / Math.max(1, measure(t, 'qcf4_bsml', 100)));
        return `<div class="ml h" style="font-family:qcf4_bsml;font-size:${hfs.toFixed(1)}px">${esc(t)}</div>`;
      }
      if (l[0] === 'B') {
        const t = l.slice(1);
        return `<div class="ml b" style="font-family:qcf4_01 !important;font-size:${fs.toFixed(1)}px">${[...t].map((c) => `<span>${c}</span>`).join('')}</div>`;
      }
      const w = measure(l, fam, fs);
      const center = short || w < bw * 0.9;
      return `<div class="ml${center ? ' c' : ''}">${[...l].map((c) => `<span>${c}</span>`).join('')}</div>`;
    }).join('');
    body.className = 'mp-body' + (short ? ' short' : '');
    body.style.fontFamily = fam;
    body.style.fontSize = fs.toFixed(1) + 'px';
    body.innerHTML = html;
    const ld = el.querySelector('.mp-load');
    if (ld) ld.style.display = 'none';
  }

  function unrenderFar(center) {
    rendered.forEach((p) => {
      if (Math.abs(p - center) > 5) {
        rendered.delete(p);
        const el = pageEls[p - 1];
        el.querySelector('.mp-body').innerHTML = '';
        const ld = el.querySelector('.mp-load');
        if (ld) { ld.style.display = ''; ld.innerHTML = '<i></i>'; ld.onclick = null; }
      }
    });
  }

  function ensureAround(p) {
    renderPage(p);
    [p + 1, p - 1, p + 2, p - 2].forEach((q) => setTimeout(() => renderPage(q), 60));
    unrenderFar(p);
    const nextFont = D.pages[Math.min(TOTAL, p + 6) - 1][0];
    setTimeout(() => loadFont(nextFont).catch(() => {}), 1500);
  }

  /* ---------- buku (StPageFlip) ---------- */
  function rebuildBook() {
    if (pf) { try { pf.destroy(); } catch (_) {} pf = null; }
    stage.querySelectorAll('.qr-mirror').forEach((b) => b.remove());
    const mirror = document.createElement('div');
    mirror.className = 'qr-mirror';
    bookEl = document.createElement('div');
    bookEl.className = 'qr-book';
    bookEl.id = 'qrBook';
    mirror.appendChild(bookEl);
    stage.insertBefore(mirror, stage.firstChild);
    geo = computeGeo();
    bookEl.style.width = geo.pw + 'px';
    bookEl.style.height = geo.ph + 'px';
    // ukur area teks sekali (semua halaman berukuran sama)
    const probe = makePageEl(1);
    probe.style.cssText = `position:absolute;left:0;top:0;width:${geo.pw}px;height:${geo.ph}px;visibility:hidden;`;
    bookEl.appendChild(probe);
    const pb = probe.querySelector('.mp-body');
    geo.bodyW = pb.clientWidth; geo.bodyH = pb.clientHeight;
    probe.remove();
    pageEls = [];
    rendered = new Set();
    const frag = document.createDocumentFragment();
    for (let p = 1; p <= TOTAL; p++) { const el = makePageEl(p); pageEls.push(el); frag.appendChild(el); }
    bookEl.appendChild(frag);
    pf = new St.PageFlip(bookEl, Object.assign({
      width: geo.pw, height: geo.ph, size: 'fixed', usePortrait: true, showCover: false,
      drawShadow: false, maxShadowOpacity: 0, flippingTime: 380, startPage: cur - 1,
      useMouseEvents: false, mobileScrollSupport: false, showPageCorners: false, autoSize: false, startZIndex: 0
    }, window.QALBU_FLIP || {}));
    pf.loadFromHTML(pageEls);
    pf.on('flip', (e) => { cur = e.data + 1; onPage(); });
    pf.on('changeState', (e) => { flipping = e.data !== 'read'; });
    onPage();
  }

  function onPage() {
    const s = SURAH[surahTop(cur) - 1];
    root.querySelector('#qrSurah').textContent = `${s[0]}  ${s[1]}`;
    root.querySelector('#qrMeta').textContent = `Juz ${juzOf(cur)} • Halaman ${cur}`;
    root.querySelector('#qrRange').value = cur;
    root.querySelector('#qrPg').textContent = `${cur} / ${TOTAL}`;
    renderPage(cur);
    clearTimeout(idleT);
    idleT = setTimeout(() => idle(() => ensureAround(cur)), flipping ? 450 : 120);
    saveLast(cur);
    watchRead();
  }

  /* ---------- auto simpan progres baca ---------- */
  function showSaved() {
    const el = root && root.querySelector('#qrSaved');
    if (!el) return;
    el.classList.add('on');
    clearTimeout(savedT);
    savedT = setTimeout(() => el.classList.remove('on'), 1800);
  }
  function watchRead() {
    clearTimeout(dwellT);
    const p = cur;
    dwellT = setTimeout(() => markRead(p), 6000);
  }
  function readToday() {
    try { const j = JSON.parse(localStorage.getItem(LS_TODAY)); if (j && j.d === today() && Array.isArray(j.pages)) return j; } catch (_) {}
    return { d: today(), pages: [] };
  }
  function markRead(p) {
    if (!root || !root.classList.contains('open') || document.hidden || p !== cur) return;
    const j = readToday();
    if (!j.pages.includes(p)) {
      j.pages.push(p);
      try { localStorage.setItem(LS_TODAY, JSON.stringify(j)); } catch (_) {}
      showSaved();
    }
    window.dispatchEvent(new CustomEvent('qalbu:quranread', { detail: { page: p, count: j.pages.length } }));
  }
  function flushSave() {
    clearTimeout(dwellT);
    if (cur && built) saveLast(cur);
    window.dispatchEvent(new CustomEvent('qalbu:quransave'));
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && root && root.classList.contains('open')) flushSave(); });
  window.addEventListener('pagehide', () => { if (root && root.classList.contains('open')) flushSave(); });

  /* ---------- mode ringan ---------- */
  function applyLite() {
    const b = root && root.querySelector('#qrLite');
    if (b) b.setAttribute('aria-pressed', lite ? 'true' : 'false');
  }
  function toggleLite() {
    lite = !lite;
    try { localStorage.setItem(LS_LITE, lite ? '1' : '0'); } catch (_) {}
    applyLite();
    const h = root.querySelector('#qrHint');
    h.textContent = lite ? 'Mode ringan aktif: pindah halaman tanpa lengkungan' : 'Mode animasi lengkap aktif';
    h.style.opacity = '1'; setTimeout(hideHint, 2200);
  }
  function fade() { bookEl.classList.remove('lite-fade'); void bookEl.offsetWidth; bookEl.classList.add('lite-fade'); }

  function go(p, animate) {
    p = Math.max(1, Math.min(TOTAL, p));
    if (!pf || p === cur) return;
    if (animate && !lite && Math.abs(p - cur) === 1) { if (p > cur) pf.flipNext('top'); else pf.flipPrev('top'); return; }
    cur = p;
    pf.turnToPage(p - 1);
    if (lite && animate) fade();
    onPage();
  }

  /* ---------- gestur (dicerminkan untuk arah kanan-ke-kiri) ---------- */
  function bindGestures() {
    let start = null, active = false;
    const toBook = (e) => {
      const r = bookEl.getBoundingClientRect();
      return { x: r.right - e.clientX, y: e.clientY - r.top };
    };
    stage.style.touchAction = 'none';
    stage.addEventListener('pointerdown', (e) => {
      if (!pf || e.button > 0) return;
      const r = bookEl.getBoundingClientRect();
      if (e.clientX < r.left - 10 || e.clientX > r.right + 10 || e.clientY < r.top || e.clientY > r.bottom) return;
      active = true;
      start = { x: e.clientX, y: e.clientY, t: Date.now() };
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      if (!lite) pf.startUserTouch(toBook(e));
      hideHint();
    });
    stage.addEventListener('pointermove', (e) => { if (active && pf && !lite) pf.userMove(toBook(e), e.pointerType !== 'mouse'); });
    const end = (e) => {
      if (!active || !pf) return;
      active = false;
      const dx = e.clientX - start.x, dy = e.clientY - start.y, dt = Date.now() - start.t;
      const r = bookEl.getBoundingClientRect();
      const relX = (start.x - r.left) / r.width;
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
        // ketukan: sisi kiri = halaman berikutnya, sisi kanan = sebelumnya, tengah = diam
        if (!lite) pf.userStop(toBook(e), true);
        if (relX < 0.3) go(cur + 1, true); else if (relX > 0.7) go(cur - 1, true);
        return;
      }
      if (dt < 320 && Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
        if (!lite) pf.userStop(toBook(e), true);
        if (dx > 0) go(cur + 1, true); else go(cur - 1, true);
        return;
      }
      if (lite) { if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { if (dx > 0) go(cur + 1, true); else go(cur - 1, true); } return; }
      pf.userStop(toBook(e), false);
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }
  function hideHint() { const h = root && root.querySelector('#qrHint'); if (h) h.style.opacity = '0'; }

  /* ---------- daftar surah / juz ---------- */
  function renderList() {
    const q = root.querySelector('#qsSearch').value.trim().toLowerCase().replace(/['\-\s]/g, '');
    const list = root.querySelector('#qsList');
    const curS = surahTop(cur), curJ = juzOf(cur);
    if (sheetTab === 'surah') {
      list.innerHTML = SURAH.map((s, i) => ({ s, n: i + 1 }))
        .filter(({ s, n }) => !q || String(n) === q || s[0].toLowerCase().replace(/['\-\s]/g, '').includes(q) || s[1].includes(q))
        .map(({ s, n }) => `<div class="qs-item${n === curS ? ' current' : ''}" data-qgo="${s[2]}">
          <span class="qs-num">${n}</span>
          <span class="qs-main"><b>${esc(s[0])}</b><small>${s[4] ? 'Makkiyah' : 'Madaniyah'} • ${s[3]} ayat • hal. ${s[2]}</small></span>
          <span class="qs-ar">${esc(s[1])}</span></div>`).join('') || '<p style="padding:16px; text-align:center; color:#8b7a55; font-size:12px;">Tidak ditemukan</p>';
    } else {
      list.innerHTML = D.juz.map((pg, i) => ({ pg, n: i + 1 }))
        .filter(({ n }) => !q || String(n) === q || ('juz' + n).includes(q))
        .map(({ pg, n }) => `<div class="qs-item${n === curJ ? ' current' : ''}" data-qgo="${pg}">
          <span class="qs-num">${n}</span>
          <span class="qs-main"><b>Juz ${n}</b><small>Mulai ${esc(SURAH[surahTop(pg) - 1][0])} • hal. ${pg}</small></span>
          <span class="qs-ar">${toAr(n)}</span></div>`).join('');
    }
    const c = list.querySelector('.current');
    if (c && !q) c.scrollIntoView({ block: 'center' });
  }
  function openSheet() { root.classList.add('sheet-open'); renderList(); }
  function closeSheet() { root.classList.remove('sheet-open'); }

  /* ---------- buka / tutup ---------- */
  function open(opts) {
    if (!built) { buildShell(); built = true; }
    const last = readLast();
    const target = opts.page || (last && last.page) || 1;
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    applyLite();
    if (window.QalbuWake) window.QalbuWake.on('quran');
    const first = !pf;
    if (first || !geo) { cur = target; requestAnimationFrame(() => { rebuildBook(); if (opts.list) openSheet(); }); }
    else { go(target, false); if (opts.list) openSheet(); }
    const h = root.querySelector('#qrHint');
    h.style.opacity = '1';
    setTimeout(hideHint, 3500);
  }
  function close() {
    flushSave();
    if (window.QalbuWake) window.QalbuWake.off('quran');
    closeSheet();
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
  }
  function handleBack() {
    if (!root || !root.classList.contains('open')) return false;
    if (root.classList.contains('sheet-open')) closeSheet(); else close();
    return true;
  }

  window.QalbuQuran = { open, close, handleBack, go: (p) => go(p, false) };
})();
