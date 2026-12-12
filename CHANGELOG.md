# Changelog — Qalbu App

## [1.4.1] - 2026-12-12
- Perbaikan: tombol "Masuk sebagai ..." kini juga muncul untuk akun admin Nawa.

## [1.4.0] - 2026-12-11
### Ditambahkan
- **Al-Qur'an Mushaf Madinah** (mode halaman, 604 halaman, 15 baris persis mushaf cetak) dengan animasi balik halaman kanan-ke-kiri ala flipbook; daftar Surah & Juz, pencarian, slider halaman, dan "lanjutkan bacaan" otomatis.
- **Beranda waktu nyata**: jam, tanggal Hijriah & Masehi hari ini, serta hitung mundur ke waktu sholat berikutnya (Pulau Bawean).
- **Kalender Hijriah otomatis** (1448 H, Umm al-Qura, sesuai kalender Indonesia) + koreksi ±1/±2 hari di Profil.
- **Ceklis amalan menyesuaikan momen**: bulan Hijriah (Rajab, Sya'ban, Ramadhan, Syawal, Dzulhijjah, Muharram, Maulid), Senin–Kamis, Ayyamul Bidh, malam Jumat & Jumat; larangan puasa di hari raya & tasyriq; progres tersimpan per tanggal.
- Kartu **Momen Mendatang** (Isra' Mi'raj, Nisfu Sya'ban, Ramadhan, dll.), doa & niat, dzikir tasbih, dan judul infaq yang ikut berubah sesuai momen.
- **Login otomatis dari Nawa** (akun Nawa langsung masuk Qalbu) + tombol "Masuk sebagai …" di layar login.
- **Animasi loading** saat daftar, login, dan logout.

### Diperbaiki
- Koneksi Supabase yang selama ini mati (kata "supabase" sempat terganti "admin"), sehingga akun, chat, agenda, dan infaq kini tersinkron antar pengguna; chat realtime.
- Lag/berat: hapus efek blur berat, splash 2,4 detik dipercepat, library dimuat belakangan, Al-Qur'an hanya dimuat saat dibuka, tombol kembali tidak lagi terdaftar ganda.
- Keamanan: teks chat/nama tidak lagi bisa menyisipkan kode (XSS); PIN baru disimpan dalam bentuk hash.
- Ceklis tidak lagi "nyangkut" dari hari sebelumnya; foto profil tidak lagi ikut tersimpan di setiap pesan.

## [1.3.0] - 2026-12-07
- Rilis v1.3 (tema sage, login WA + PIN, navigasi notch, chat komunitas, tombol kembali).
