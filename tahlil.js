/*!
 * Qalbu App v1.9 — Tahlil & Istighosah (teks Arab, tanpa PDF)
 * Hak cipta © 2026 Qalbu App (uronly1one). Seluruh hak dilindungi.
 * Ayat Al-Qur'an dari tahlil-data.js (quran-json / Tanzil, CC-BY-4.0).
 */
(function () {
  'use strict';
  const A = window.QALBU_AYAT || {};
  const LS = { names: 'qalbu_tahlil_names', fs: 'qalbu_tahlil_fs' };
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- TEKS ---------- */
  const HADIAH = [
    'إِلَى حَضْرَةِ النَّبِيِّ الْمُصْطَفَى سَيِّدِنَا مُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ وَعَلَى آلِهِ وَصَحْبِهِ وَأَزْوَاجِهِ وَذُرِّيَّاتِهِ وَأَهْلِ بَيْتِهِ أَجْمَعِينَ، شَيْءٌ لِلّٰهِ لَهُمُ الْفَاتِحَةُ',
    'ثُمَّ إِلَى أَرْوَاحِ إِخْوَانِهِمْ مِنَ الْأَنْبِيَاءِ وَالْمُرْسَلِينَ وَالْأَوْلِيَاءِ وَالشُّهَدَاءِ وَالصَّالِحِينَ وَالصَّحَابَةِ وَالتَّابِعِينَ وَالْعُلَمَاءِ الْعَامِلِينَ وَالْمُصَنِّفِينَ الْمُخْلِصِينَ وَجَمِيعِ الْمَلَائِكَةِ الْمُقَرَّبِينَ، شَيْءٌ لِلّٰهِ لَهُمُ الْفَاتِحَةُ',
    'ثُمَّ إِلَى أَرْوَاحِ جَمِيعِ أَهْلِ الْقُبُورِ مِنَ الْمُسْلِمِينَ وَالْمُسْلِمَاتِ وَالْمُؤْمِنِينَ وَالْمُؤْمِنَاتِ مِنْ مَشَارِقِ الْأَرْضِ إِلَى مَغَارِبِهَا بَرِّهَا وَبَحْرِهَا، خُصُوصًا آبَاءَنَا وَأُمَّهَاتِنَا وَأَجْدَادَنَا وَجَدَّاتِنَا وَمَشَايِخَنَا وَمَشَايِخَ مَشَايِخِنَا وَلِمَنِ اجْتَمَعْنَا هُنَا بِسَبَبِهِ، شَيْءٌ لِلّٰهِ لَهُمُ الْفَاتِحَةُ'
  ];
  const BISM = A.bismillah || 'بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيمِ';
  const FATIHAH = BISM + ' ' + (A.fatihah || '');
  const SHOLAWAT = 'اللّٰهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِ سَيِّدِنَا مُحَمَّدٍ';
  const SHOLAWAT2 = 'اللّٰهُمَّ صَلِّ وَسَلِّمْ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ';
  // penanda akhir ayat: lingkaran bernomor (tidak bergantung glyph font)
  const fmt = (t) => String(t || '').replace(/\u06DD([\u0660-\u0669]+)/g, '<span class="th-n">$1</span>');
  const sura = (b, t) => ({ title: t, ar: BISM + ' ' + b });

  const BOOKS = {
    tahlil: {
      label: 'Tahlil',
      items: [
        { title: 'Hadiah Al-Fatihah', hadiah: true },
        { ...sura(A.ikhlas, 'Al-Ikhlas (3x)'), count: 3 },
        sura(A.falaq, 'Al-Falaq'),
        sura(A.nas, 'An-Nas'),
        { title: 'Al-Fatihah', ar: FATIHAH },
        { title: 'Al-Baqarah 1–5', ar: A.baqarah1 },
        { title: 'Ayat Kursi', ar: A.kursi },
        { title: 'Al-Baqarah 284–286', ar: A.baqarah284 },
        /* ---- Tahlil singkat (dari rekaman ustadz) ---- */
        { title: 'Doa untuk Ahlul Bait', ar: A.hud73 + ' ' + A.ahzab33 },
        { title: 'Doa Dijauhkan dari Keburukan (3x)', ar: 'اللّٰهُمَّ اصْرِفْ عَنَّا السُّوءَ بِمَا شِئْتَ وَكَيْفَ شِئْتَ، إِنَّكَ عَلَى مَا تَشَاءُ قَدِيرٌ', count: 3 },
        { title: 'Perintah Bershalawat', ar: A.ahzab56 },
        { title: 'Shalawat Afdhal (3x)', ar: 'اللّٰهُمَّ صَلِّ أَفْضَلَ صَلَاةٍ عَلَى أَسْعَدِ مَخْلُوقَاتِكَ سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ وَسَلِّمْ عَدَدَ مَعْلُومَاتِكَ وَمِدَادَ كَلِمَاتِكَ كُلَّمَا ذَكَرَكَ الذَّاكِرُونَ وَغَفَلَ عَنْ ذِكْرِكَ الْغَافِلُونَ', count: 3 },
        { title: 'Doa untuk Para Sahabat', ar: 'رَضِيَ اللهُ تَبَارَكَ وَتَعَالَى عَنْ سَادَاتِنَا أَصْحَابِ رَسُولِ اللهِ أَجْمَعِينَ' },
        { title: 'Hasbalah', ar: 'حَسْبُنَا اللهُ وَنِعْمَ الْوَكِيلُ نِعْمَ الْمَوْلَى وَنِعْمَ النَّصِيرُ' },
        { title: 'Doa Memohon Ampun', ar: 'غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ' },
        { title: 'Hauqalah', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ الْعَلِيِّ الْعَظِيمِ' },
        { title: 'Istighfar (3x)', ar: 'أَسْتَغْفِرُ اللهَ الْعَظِيمَ', count: 3 },
        { title: 'Istighfar', ar: 'أَسْتَغْفِرُ اللهَ الَّذِي لَا إِلٰهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ' },
        { title: 'Tahlil (100x)', ar: 'لَا إِلٰهَ إِلَّا اللهُ', count: 100 },
        { title: 'Kalimat Thayyibah', ar: 'لَا إِلٰهَ إِلَّا اللهُ سَيِّدُنَا مُحَمَّدٌ رَسُولُ اللهِ، لَا إِلٰهَ إِلَّا اللهُ سَيِّدُنَا مُحَمَّدٌ حَبِيبُ اللهِ' },
        { title: 'Shalawat', ar: 'صَلَّى اللهُ عَلَى مُحَمَّدٍ، صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ' },
        { title: 'Shalawat', ar: 'اللّٰهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ، يَا رَبِّ صَلِّ عَلَيْهِ وَسَلِّمْ' },
        { title: 'Tasbih', ar: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ' },
        { title: 'Shalawat Penutup (3x)', ar: 'اللّٰهُمَّ صَلِّ عَلَى حَبِيبِكَ سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ وَبَارِكْ وَسَلِّمْ أَجْمَعِينَ', count: 3 },
        { title: 'Al-Fatihah Penutup', ar: 'شَيْءٌ لِلّٰهِ لَهُمُ الْفَاتِحَةُ. ' + FATIHAH }
      ]
    },
    istighosah: {
      label: 'Istighosah',
      items: [
        { title: 'Hadiah Al-Fatihah', hadiah: true },
        { title: 'Al-Fatihah', ar: FATIHAH },
        { title: 'Istighfar (33x)', ar: 'أَسْتَغْفِرُ اللهَ الْعَظِيمَ الَّذِي لَا إِلٰهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ', count: 33 },
        { title: 'Hauqalah (33x)', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ الْعَلِيِّ الْعَظِيمِ', count: 33 },
        { title: 'Hasbalah (33x)', ar: 'حَسْبُنَا اللهُ وَنِعْمَ الْوَكِيلُ نِعْمَ الْمَوْلَى وَنِعْمَ النَّصِيرُ', count: 33 },
        { title: 'Doa Nabi Yunus (11x)', ar: A.anbiya87, count: 11 },
        { title: 'Istighotsah (33x)', ar: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ', count: 33 },
        { title: 'Sholawat (11x)', ar: SHOLAWAT2, count: 11 },
        { title: 'Ayat Kursi', ar: A.kursi },
        { ...sura(A.ikhlas, 'Al-Ikhlas'), count: 3 },
        sura(A.falaq, 'Al-Falaq'),
        sura(A.nas, 'An-Nas'),
        { title: 'Hasbiyallah (7x)', ar: A.tawbah129, count: 7 },
        { title: 'Doa Keselamatan', ar: 'اللّٰهُمَّ إِنَّا نَسْأَلُكَ سَلَامَةً فِي الدِّينِ وَعَافِيَةً فِي الْجَسَدِ وَزِيَادَةً فِي الْعِلْمِ وَبَرَكَةً فِي الرِّزْقِ وَتَوْبَةً قَبْلَ الْمَوْتِ وَرَحْمَةً عِنْدَ الْمَوْتِ وَمَغْفِرَةً بَعْدَ الْمَوْتِ، اللّٰهُمَّ هَوِّنْ عَلَيْنَا فِي سَكَرَاتِ الْمَوْتِ وَالنَّجَاةَ مِنَ النَّارِ وَالْعَفْوَ عِنْدَ الْحِسَابِ' },
        { title: 'Doa Nabi Adam', ar: A.araf23 },
        { title: 'Doa Sapu Jagat', ar: A.rabbana201 },
        { title: 'Penutup', ar: A.saffat },
        { title: 'Al-Fatihah Penutup', ar: FATIHAH }
      ]
    }
  };

  /* ---------- UI ---------- */
  let root = null, kind = 'tahlil', fs = Number(get(LS.fs, 28)) || 28, counts = {}, wake = null, immersive = false;

  function names() { return get(LS.names, '').split('\n').map((s) => s.trim()).filter(Boolean); }

  function build() {
    root = document.getElementById('tahlilReader');
    root.innerHTML = `
      <div class="th-top" id="thTop">
        <button class="th-ib" id="thClose" aria-label="Tutup">✕</button>
        <div class="th-seg" role="tablist">
          <button data-thkind="tahlil" role="tab">Tahlil</button>
          <button data-thkind="istighosah" role="tab">Istighosah</button>
        </div>
        <button class="th-ib" id="thNames" aria-label="Daftar nama" title="Daftar nama">👤</button>
        <button class="th-ib" id="thImm" aria-label="Layar penuh" title="Layar penuh">⛶</button>
      </div>
      <div class="th-tools" id="thTools">
        <button class="th-tb" id="thMinus" aria-label="Perkecil huruf">A−</button>
        <button class="th-tb" id="thPlus" aria-label="Perbesar huruf">A+</button>
        <button class="th-tb" id="thReset">↺ Ulang hitungan</button>
      </div>
      <div class="th-body" id="thBody"></div>
      <button class="th-restore" id="thRestore" aria-label="Tampilkan menu">⛶</button>
      <div class="th-sheet" id="thSheet">
        <div class="th-sheet-card">
          <h3>Daftar nama untuk dihadiahi</h3>
          <p>Satu nama per baris. Akan tampil di bagian Hadiah Al-Fatihah.</p>
          <textarea id="thNamesTxt" rows="6" placeholder="Contoh:&#10;Bapak Fulan bin Fulan&#10;Ibu Fulanah binti Fulan"></textarea>
          <div class="th-sheet-btns"><button class="th-tb" id="thNamesCancel">Batal</button><button class="th-tb th-prim" id="thNamesSave">Simpan</button></div>
        </div>
      </div>`;
    root.addEventListener('click', onClick);
  }

  function render() {
    const b = BOOKS[kind];
    root.querySelectorAll('[data-thkind]').forEach((x) => x.classList.toggle('on', x.dataset.thkind === kind));
    const ns = names();
    const html = b.items.map((it, i) => {
      if (it.hadiah) {
        const pre = ns.length ? (ns.length === 1 ? 'خُصُوصًا إِلَى رُوحِ' : 'خُصُوصًا إِلَى أَرْوَاحِ') : '';
        return `<section class="th-card"><h4>${esc(it.title)}</h4>
          ${HADIAH.map((t) => `<p class="th-ar">${t}</p>`).join('')}
          ${ns.length ? `<p class="th-ar">${pre}</p><ul class="th-names">${ns.map((n) => `<li>${esc(n)}</li>`).join('')}</ul><p class="th-ar">شَيْءٌ لِلّٰهِ لَهُمُ الْفَاتِحَةُ</p>` : `<button class="th-addnames" data-thaddnames>+ Tambah nama yang dihadiahi</button>`}
        </section>`;
      }
      const key = kind + i, c = counts[key] || 0, done = it.count && c >= it.count;
      return `<section class="th-card"><h4>${esc(it.title)}</h4><p class="th-ar">${fmt(it.ar)}</p>
        ${it.count ? `<button class="th-count${done ? ' done' : ''}" data-thcount="${key}" data-thmax="${it.count}">${done ? '✓ Selesai' : c + ' / ' + it.count}<small>${done ? it.count + 'x' : 'ketuk tiap bacaan'}</small></button>` : ''}
      </section>`;
    }).join('');
    const body = root.querySelector('#thBody');
    body.innerHTML = html + '<p class="th-foot">Teks ayat: quran-json (Tanzil). Dzikir & doa: versi umum — mohon dicek dengan guru/kitab Anda.</p>';
    body.style.setProperty('--thfs', fs + 'px');
    body.scrollTop = 0;
  }

  function onClick(e) {
    const t = e.target;
    const k = t.closest('[data-thkind]');
    if (k) { kind = k.dataset.thkind; return render(); }
    const c = t.closest('[data-thcount]');
    if (c) {
      const key = c.dataset.thcount, max = Number(c.dataset.thmax);
      counts[key] = Math.min(max, (counts[key] || 0) + 1);
      const done = counts[key] >= max;
      c.classList.toggle('done', done);
      c.firstChild.textContent = done ? '✓ Selesai' : counts[key] + ' / ' + max;
      c.querySelector('small').textContent = done ? max + 'x' : 'ketuk tiap bacaan';
      try { if (navigator.vibrate) navigator.vibrate(done ? [30, 40, 30] : 12); } catch (_) {}
      return;
    }
    if (t.closest('[data-thaddnames]') || t.closest('#thNames')) return openSheet();
    if (t.closest('#thClose')) return close();
    if (t.closest('#thImm')) return setImmersive(true);
    if (t.closest('#thRestore')) return setImmersive(false);
    if (t.closest('#thPlus')) return setFs(fs + 3);
    if (t.closest('#thMinus')) return setFs(fs - 3);
    if (t.closest('#thReset')) { counts = {}; return render(); }
    if (t.closest('#thNamesCancel')) return closeSheet();
    if (t.closest('#thNamesSave')) { set(LS.names, root.querySelector('#thNamesTxt').value.slice(0, 2000)); closeSheet(); return render(); }
  }
  function setFs(v) { fs = Math.max(18, Math.min(56, v)); set(LS.fs, fs); root.querySelector('#thBody').style.setProperty('--thfs', fs + 'px'); }
  function setImmersive(on) { immersive = on; root.classList.toggle('imm', on); }
  function openSheet() { root.querySelector('#thNamesTxt').value = names().join('\n'); root.classList.add('sheet'); }
  function closeSheet() { root.classList.remove('sheet'); }

  async function lock() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (_) {} }
  function unlock() { try { if (wake) wake.release(); } catch (_) {} wake = null; }
  document.addEventListener('visibilitychange', () => { if (root && root.classList.contains('open') && document.visibilityState === 'visible') lock(); });

  function open(opts) {
    if (!root) build();
    kind = opts && BOOKS[opts.kind] ? opts.kind : 'tahlil';
    counts = {}; setImmersive(false); closeSheet(); render();
    root.classList.add('open'); root.setAttribute('aria-hidden', 'false');
    lock();
  }
  function close() {
    if (!root) return;
    closeSheet(); setImmersive(false); unlock();
    root.classList.remove('open'); root.setAttribute('aria-hidden', 'true');
  }
  function handleBack() {
    if (!root || !root.classList.contains('open')) return false;
    if (root.classList.contains('sheet')) closeSheet();
    else if (immersive) setImmersive(false);
    else close();
    return true;
  }
  window.QalbuTahlil = { open, close, handleBack };
})();
