# RumahKita · Sistem desain v1.0

## Adendum v1.1 · 29 Desember 2026

[Keputusan Product Owner](../12-development/DECISIONS.md) berlaku jika berbeda dengan draf v1.0. Cakupan berikut adalah spesifikasi pengembangan. Status aktual tersedia di [progres](../12-development/PROGRESS.md).

D-05 menetapkan panduan ini sebagai acuan visual utama. Pertahankan karakter hangat, pastel lembut, tema terang dan gelap serta adaptasi usia. Gunakan navigasi bawah di ponsel, sidebar yang dapat ditutup di tablet dan sidebar 248 px di desktop dengan lebar konten maksimal 1120 px. Uji 360, 768 dan 1440 px. Pemilih anggota mendukung banyak penerima dan tanggal maksimum mengikuti hari aktual. Layar tahap 08 tetap referensi visual historis. D-07 menambahkan pilihan menulis tanpa analisis dan pencabutan persetujuan.

## Arsip v1.0 · 24 Desember 2026

Tahap 07 · 24 Desember 2026 · Usulan visual berdasarkan PRD, aturan akses dan sitemap v1.0. Panduan HTML menampilkan contoh lokal. PNG merupakan lembar identitas visual, sedangkan SVG adalah simbol yang dapat dipakai tanpa teks.

## Identitas

Gabungkan simbol rumah berhati persik dengan nama RumahKita dalam Lora Bold. Ukuran simbol minimum 24 px dengan ruang bebas ¼ lebar simbol. Pada latar gelap, tempatkan simbol di atas bidang krem. Gunakan warna pastel untuk permukaan dan pinus untuk tindakan utama.

| Variabel CSS | Terang | Gelap | Pemakaian |
|---|---|---|---|
| --bg | #FAF8F3 | #14241F | Kanvas |
| --card | #FFFFFF | #20362F | Kartu, dialog, isian |
| --ink | #243E35 | #F8F5EA | Judul, teks utama |
| --muted | #596A61 | #C1D0C7 | Teks pendukung |
| --accent | #28614D | #ADE0BC | Tombol utama dan fokus |
| --on | #FFFFFF | #173427 | Teks tombol utama |
| --soft | #E3EEDD | #304C3A | Sage untuk rekomendasi |
| --warm | #FAE4D7 | #553931 | Persik untuk pengingat |
| --sky | #DDE9F5 | #30465A | Informasi jadwal |
| --line | #E2E4DB | #39544A | Pemisah dekoratif |
| --danger | #A53D31 | #FFB3A1 | Kesalahan dengan teks dan ikon |

## Tipografi dan tata letak

- Lora 700 untuk judul halaman 30/38 px dan judul bagian 24/32 px. DM Sans 700 untuk judul kartu 18/26 px dan label 14/20 px. DM Sans 400 untuk isi 16/24 px dan keterangan 13/20 px.
- Gunakan satuan rem pada aplikasi. Mode lansia menggunakan isi 20/30 px dan kontrol minimal 52 px. Semua mode mendukung pembesaran teks dan tidak mengandalkan warna saja.
- Skala jarak 4, 8, 12, 16, 24, 32 dan 48 px. Radius isian 13 px, panel 16 px, kartu 22 px, ilustrasi 28 px. Ikon garis 20 px, tebal 1,8 px. Area sentuh minimal 44 px.
- Usulan layar aplikasi pada 360 px memakai satu kolom, tepi 16 px dan tab bawah dengan ruang aman perangkat. Pada 768 px gunakan tepi 24 px dan panel navigasi yang bisa ditutup. Pada 1440 px gunakan sidebar 248 px dan konten maksimal 1120 px. Hindari formulir yang tertutup keyboard.
- P0 menampilkan Beranda, Agenda, Jurnal dan Lainnya. P1 menambah Kenangan. Darurat tersedia sejak P1. Urutan konten utama untuk anak mengutamakan mood dan jajan, remaja jurnal, dewasa agenda, lansia acara terdekat. Tampilan tidak memberi izin tambahan.

## Kontrak komponen untuk implementasi

| Modul | Komponen | Perilaku |
|---|---|---|
| RK-03–07 | Pemilih ruang | Tampilkan ruang aktif di header dan formulir. Saat ada draf, tawarkan simpan di asal atau tetap di sana. Bersihkan konten asal sebelum memuat tujuan. |
| RK-08 | Pemilih mood | Lima ilustrasi berlabel. Hanya satu pilihan aktif. Tampilkan tanda pilihan dan teks. Simpan nonaktif sampai ada pilihan. |
| RK-09, 14 | Kontrol pembaca | Awali dengan Privat. Tampilkan penjelasan AI sebelum menulis. Periksa ruang dan penerima pada dialog. Refleksi tetap pribadi. |
| RK-10, 12 | Agenda dan notifikasi | Satu aksi utama per kelompok. Tampilkan konfirmasi singkat jika berhasil. Kesalahan tetap terlihat sampai ditangani. Jangan masukkan isi privat ke pengingat. |
| RK-16, 17 | Kas dan jajan | Tampilkan saldo jajan tanpa mengharuskan akses laporan. Sembunyikan kas di keluarga besar. Bedakan nominal dengan label pemasukan dan pengeluaran. |
| RK-20, 31 | Kartu media | Cantumkan nama album, ruang, izin, dan status unggahan. Beri aksi coba ulang hanya pada berkas gagal. |
| RK-33 | Kartu Asisten | Satu saran, sumber yang boleh dibaca dan tautan ke fitur. Sembunyikan kartu atas permintaan pengguna. Jangan membuat agenda otomatis. |

## Keadaan dan pengujian tahap 08

- Sediakan keadaan normal, disorot, fokus, ditekan, nonaktif dan memuat. Gunakan garis fokus 3 px dengan jarak 3 px. Kurangi transisi saat pengguna memilih pengurangan gerak.
- Dialog fokus pada pilihan aman, Escape menutup dan fokus kembali ke pemicu. Untuk penghapusan, sebutkan objek dan konsekuensi. Pertahankan isian saat jaringan putus.
- Untuk daftar kosong berikan satu tindakan yang diizinkan. Saat hak berakhir, singkirkan judul dan cuplikan. Saat AI tertunda, konfirmasi bahwa diary sudah tersimpan.
- Sebelum implementasi, uji kedua tema pada lebar 360, 768 dan 1440 px, pembesaran 200%, navigasi keyboard, pembaca layar, dan perubahan ruang sewaktu data masih dimuat.
