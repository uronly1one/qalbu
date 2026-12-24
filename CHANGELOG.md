# Changelog — Qalbu App

## 2.6
- Perbaikan unduhan Al-Qur'an offline yang macet: hanya 48 berkas font (±36 MB) yang diunduh, bukan 605.
- Unduhan bisa dilanjutkan (berkas yang sudah tersimpan dilewati) dan menampilkan jumlah MB.
- Tidak ada perubahan SQL.

## 2.5
- Perbaikan mode offline: Qalbu yang dibuka dari Nawa saat tanpa internet tidak lagi menampilkan tulisan "Offline" kosong.
- Simpanan offline diperiksa dan diisi ulang otomatis setiap kali dibuka saat online.
- Halaman cadangan yang jelas bila simpanan belum ada; status "siap offline" ditampilkan di menu "!".
- Tidak ada perubahan SQL.

## 2.4
- Mode offline otomatis: terdeteksi sendiri, bar "Mode offline" muncul/hilang otomatis.
- Service worker baru: seluruh aplikasi (Beranda, Amalan, Al-Qur'an, Tahlil, tema) tersimpan dan terbuka tanpa internet; sinyal lemah otomatis memakai simpanan.
- Antrean kiriman: chat, agenda, infaq, progres amalan dan posisi Qur'an terkirim otomatis saat online lagi.
- Jadwal sholat 7 hari ke depan tersimpan untuk offline.
- Tombol "Unduh" di menu "!" untuk menyimpan font Al-Qur'an (604 halaman) agar bisa dibaca offline.
- Tidak ada perubahan SQL.

## 2.3
- Qalbu memakai proyek Supabase Nawa (tabel berawalan qalbu_), sehingga proyek Supabase Qalbu tidak diperlukan lagi.
- database.sql dijalankan sekali di SQL Editor proyek Nawa (aman diulang, tabel Nawa tidak disentuh).
- Semua fitur tetap sama.

## 2.2
- Tema baru "Pastel Senja" (palet #9EABA2 #BDD1C5 #EECC8C #E8B298 #D3A29D #A36361).
- Pemilih tema di menu "!" (Info Versi): Hijau Sage (bawaan) dan Pastel Senja. Pilihan tersimpan di perangkat dan langsung berlaku tanpa kedip saat aplikasi dibuka.
- Warna cincin, busur tilawah, kartu, header, tombol, dan bilah navigasi kini memakai variabel tema.
- Tidak ada perubahan SQL.

## [2.1] - 2026-12-17
### Diubah
- **Beranda dirancang ulang**: persentase amalan besar, tiga cincin progres (amalan, tilawah, hari tuntas pekan ini), dan karakter pria berkopiah, bersarung, berbaju koko yang bisa diketuk agar berjalan.
- Strip pekan (Sen–Min) dengan cincin tiap hari, tombol Lanjut Baca Al-Qur'an, dan empat kartu info (sholat berikutnya, posisi bacaan, tanggal Hijriah, amalan).
- Kartu **Tilawah hari ini** dengan target halaman per hari (5 / 10 / 20) dan penunjuk semangat.

## [2.0] - 2026-12-17
### Ditambahkan
- **Layar selalu menyala** saat membaca Al-Qur'an, Tahlil, dan Istighosah (otomatis kembali normal setelah ditutup). Ada cadangan untuk HP/browser yang menolak.
- **Auto save progres baca Al-Qur'an**: halaman terakhir tersimpan setiap pindah halaman; ceklis Tilawah hari ini tercentang otomatis setelah membaca; tersinkron ke server saat menutup pembaca atau keluar aplikasi (tanpa menekan "Simpan progres"). Jalankan ulang database.sql agar posisi bacaan juga tersimpan di server.
- Tombol **⚡ Mode ringan** di pembaca Al-Qur'an (pindah halaman tanpa animasi lengkung).

### Diubah
- Animasi geser halaman Al-Qur'an diperingan: durasi dipersingkat, bayangan dihapus, render halaman sekitar ditunda sampai animasi selesai.
- Jam di Beranda hanya jam:menit (detik dihapus) dan diperbarui sekali per menit.

## [1.9] - 2026-12-16
### Ditambahkan
- Tahlil: doa "Allahummashrif 'annas-su'a bima syi'ta wa kaifa syi'ta, innaka 'ala ma tasya'u qadir" (3x) setelah bagian Ahlul Bait.

## [1.8] - 2026-12-16
### Diubah
- **Isi Tahlil disesuaikan dengan yang berlaku di masyarakat.** Urutan baru: Hadiah Al-Fatihah → Al-Ikhlas, Al-Falaq, An-Nas → Al-Fatihah → Al-Baqarah 1–5 → Ayat Kursi → Al-Baqarah 284–286.
- Bagian setelah "al-qaumil kafirin" diganti dengan **Tahlil singkat** dari rekaman ustadz (shalawat, hasbalah, istighfar, tahlil, tasbih, dan penutup).

## [1.7] - 2026-12-15
### Diubah
- **Qalbu hanya bisa dibuka dengan akun Nawa.** Form login, daftar, dan PIN dihapus. Nama, nomor WA, dan foto otomatis mengikuti akun Nawa.
- Belum login Nawa: tampil layar kunci dengan tombol "Buka Nawa" dan "periksa lagi". Setelah login Nawa, Qalbu langsung terbuka.
- Logout di Nawa otomatis mengunci Qalbu. Tombol Keluar Akun di Qalbu dihapus.
- Sesi Nawa diperiksa ke server Nawa (bila token masih berlaku); jaringan putus tetap diizinkan agar bisa dipakai offline.
- Status Master dibaca dari akun Nawa (admin) atau dari database.sql.

## [1.6] - 2026-12-12
### Ditambahkan
- **Tahlil & Istighosah** langsung di aplikasi (tanpa PDF): dua tombol di Beranda, teks Arab saja, mode layar penuh (layar tetap menyala), ukuran huruf bisa diatur, penghitung bacaan (3x, 11x, 33x, 100x), dan **daftar nama** yang dihadiahi di bagian Hadiah Al-Fatihah (tersimpan di HP).
- Ayat Al-Qur'an diambil dari data Tanzil (quran-json); dzikir & doa memakai versi umum, mohon dicek dengan guru/kitab.

## [1.5] - 2026-12-12
### Ditambahkan
- **Cek Update di halaman login**: versi terpasang tampil di layar login, dan tombol "Cek Update" memeriksa versi terbaru langsung dari server (tanpa cache), lalu memuat ulang otomatis bila ada pembaruan. Pesan hasil: sudah terbaru / ditemukan versi baru / gagal memeriksa.
- **Akun Master** (👑): ditandai di Profil; dibuat lewat database.sql dan tidak bisa dibuat/diambil dari aplikasi. Admin Nawa otomatis berstatus Master.
- **database.sql baru** (satu berkas, aman dijalankan berulang): tabel + indeks, PIN lama otomatis di-hash, aturan akses lebih ketat (chat, agenda, infaq dan akun tidak bisa dihapus dari aplikasi), batas isi pesan, chat realtime, dan akun master.

### Diperbaiki
- Penomoran versi dikembalikan ke 2 angka (1.5). Rilis "1.4.1" dilebur ke sini.
- Tombol "Masuk sebagai ..." untuk akun admin Nawa (dari 1.4.1) tetap disertakan.

## [1.4] - 2026-12-11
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

## [1.3] - 2026-12-07
- Rilis v1.3 (tema sage, login WA + PIN, navigasi notch, chat komunitas, tombol kembali).
