# RumahKita · Roadmap pengembangan

**Versi 1.3 · 30 Desember 2026.** Urutan usulan v1.0 dipertahankan, dengan kriteria baru dari [Product Owner](DECISIONS.md). Urutan mengikuti tiga fase [PRD](../04-RumahKita-PRD-v1.0.md). Delapan belas sprint menyatakan urutan kerja yang bisa dipecah setelah kapasitas tim diketahui. Belum ada tanggal rilis yang dijanjikan. [Progres](PROGRESS.md) mencatat kondisi aktual, [backlog](BACKLOG.md) merinci setiap RK dan [keputusan](DECISIONS.md) memisahkan batas tetap dari usulan.

| Fase web | Sprint usulan | Cakupan kontrak | Hasil utama |
|---|---|---|---|
| P0 | 01–08 | RK-01–14 · 121 operasi | Pengguna dapat mulai sendiri, bergabung, berbagi secara terbatas dan mencabut akses. |
| P1 | 09–14 | RK-15–25 · 86 operasi | Keluarga mengelola berkas, kas, jajan dan kegiatan bersama sesuai izin masing-masing. |
| P2 | 15–18 | RK-26–33 · 34 operasi | Keluarga merawat riwayat dan membuka informasi sensitif hanya saat berhak. |

Angka operasi mengikuti OpenAPI v1.11. Ukur kemajuan berdasarkan kriteria penerimaan tiap RK dan uji lintas modul.

## Sprint 01

**Selesai 29 Desember 2026.** [Verifikasi Sprint 01](PROGRESS.md#bukti-sprint-01) lulus di PostgreSQL 16.16. Pengujian isolasi menggunakan data dan sesi fiktif. Tidak ada modul RK yang dinyatakan selesai pada sprint ini.

| Urutan | Hasil yang diserahkan | Ketergantungan |
|---|---|---|
| S01-01 | Catatan hasil tes starter di Node 24, pnpm 11.25.0 dan PostgreSQL 16. Pastikan port proxy sesuai hasil build | Ruang disk memadai dan database terisolasi |
| S01-02 | Kredensial migrasi terpisah dari aplikasi, hak minimum yang teruji, batas konteks transaksi | S01-01 |
| S01-03 | Pemeriksaan akses NestJS yang dapat dipakai ulang dan tes positif serta negatif memakai dua akun dan dua keluarga | S01-02, BR-01, BR-03, BR-13, BR-15 |
| S01-04 | Pola DTO, galat aman, matriks autentikasi dan rancangan alur sesi web untuk RK-01, 02, 04 dan 06 | Dapat dimulai bersama S01-02. Ikuti D-01, D-02, D-10 dan D-16 |
| S01-05 | Pemeriksaan regresi, daftar uji, hasil yang bisa direproduksi dan serah terima | S01-01 sampai S01-04 |

**Batas pekerjaan.** Gunakan sesi dan objek contoh yang hanya dibuat dalam pengujian. Jangan membuka rute login palsu, mengirim kredensial ke browser, menghubungkan penyedia nyata atau mengaktifkan UI produk. Pertahankan demo selama tes starter masih membutuhkannya. Detail penerimaan beserta urutan verifikasi tersedia di [backlog Sprint 01](BACKLOG.md#sprint-01).

**Demonstrasi akhir sprint.** Dengan kondisi awal yang sama, pengguna A dapat membaca objek yang diizinkan di ruang A. Pengguna B tidak mendapatkan metadata objek itu. Saat keanggotaan A berakhir, permintaan berikutnya ditolak. Koneksi yang digunakan ulang tidak membawa identitas sebelumnya. Skenario lulus dan gagal harus tercatat, termasuk kondisi yang belum dapat diuji.

**Sprint 02 selesai pada 29 Desember 2026 ([bukti](PROGRESS.md#finalisasi-sprint-02)). Sprint 03 diterima secara fungsional. Sprint 04 diterima Product Owner pada 30 Desember 2026. Sprint 05 diterima Product Owner pada 2 Januari 2027. Sprint 06 dimulai dengan Checkpoint A (Diary Vault sebagai acceptance gate wajib). Lihat instruksi Product Owner di dokumentasi dan PROGRESS.md.**

## P0 · Penggunaan pribadi dan keluarga

Sasarannya agar pengguna dapat masuk, menyelesaikan profil dan memakai ruang pribadi tanpa harus bergabung dengan keluarga. P0 mencakup RK-01 sampai RK-14.

| Sprint usulan | Modul utama | Pengalaman yang harus bisa dibuktikan | Prasyarat utama |
|---|---|---|---|
| 01 | Fondasi RK-01, 02, 04, 06 | Isolasi dan pemeriksaan izin dalam tes | Kondisi awal di laporan audit |
| 02 · **Selesai** | RK-01, RK-02, RK-04 sebagian | Daftar email dengan verifikasi dan kirim ulang, profil dan ruang pribadi atomik, lanjutkan onboarding, keluar dan masuk ulang. Mulai formulir dan navigasi di `@rk/ui`. Selaraskan halaman awal `/` dan tes demo | Sprint 01, D-01, D-02, D-05, D-16 |
| 03 · **Diterima** | RK-01, RK-02 lanjutan | Pemulihan email, daftar sesi, keluar semua perangkat, sinkronisasi antartab, verifikasi ulang, Google dan Apple melalui penyedia uji, pembatalan tanpa sesi, pengaturan akun | Alur email stabil, D-02. Uji penutupan akun Owner bersama sprint 04 |
| 04 · [Diterima](SPRINT-04.md) | RK-03, RK-04, RK-05, RK-06 dan uji RK-01 | Buat keluarga inti atau besar, QR 24 jam, persetujuan, peran, keluar, arsip dan simpan otomatis draf asal selama 30 hari. Uji penutupan akun sebelum dan setelah alih Owner | Sesi sah, D-03, D-04, D-06, D-09, D-16, D-23, D-25–33 |
| 05 · [Accepted](SPRINT-05.md) | RK-01, RK-02, RK-06 untuk anak | Profil tanpa login, akun kelolaan dan mandiri, wali dua pihak (D-34) dan deklaratif (D-39) untuk keluarga satu pengelola, verifikasi dan pembatasan di bawah 18 tahun (D-43). Konversi ke mandiri diblokir (D-44) sampai pembuktian identitas independen. Klaim profil, OAuth dan pemulihan dewasa Deferred | Keanggotaan aktif, D-34, D-35, D-37, D-39, D-43, D-44. Diary tidak aktif. ADR-001 dan threat model Diary Vault (D-40) tersedia. Perlindungan setelah reset PIN menunggu implementasi Sprint 06 |
| 06 · [Diterima secara lokal](SPRINT-06.md) | Gate: Diary Vault ([ADR-001](ADR-001-DIARY-VAULT.md)), lalu RK-08, RK-09, RK-14 | Mood dan diary privat, enkripsi terpisah dari kredensial login, sharing, metadata privacy, AI reflection dengan consent per versi dan penyedia mock | D-07–09, D-15, D-40, D-44–46, security gate akun mandiri, regresi P0 |
| 07 · [Agenda dan Kalender](SPRINT-07.md) | RK-10, RK-11, RK-12 dan uji RK-04 | Kalender bulanan, peserta, pengulangan dan pengecualian, hari spesial, preferensi dan pengingat yang diperbarui atau dibatalkan. Uji perpindahan ruang saat ada draf agenda | D-09, identitas anggota dan proses latar |
| 08 | RK-07, RK-13 dan integrasi P0 | Beranda empat tampilan, panduan umum, saran personal terpisah dan tampilan kosong tanpa keluarga. Uji seluruh perjalanan P0 | Sumber konten berizin, D-05 dan D-10 |

**Syarat uji coba yang diusulkan.** Sebelum produksi, uji Google dan Apple OAuth dengan kredensial resmi di lingkungan integrasi atau staging HTTPS (kewajiban dari tinjauan Sprint 03, 29 Desember 2026). Buktikan seluruh kriteria RK-01–14 di desktop dan ponsel, termasuk U-01, U-02, U-03, U-04 dan U-06 dari PRD serta U-08 dari matriks akses. Ulangi U-04 setelah kas tersedia dan U-06 dengan data jurnal. Hentikan rilis jika ada kebocoran. Sebelum memakai data nyata, selesaikan persetujuan, retensi, penghapusan dan evaluasi penyedia. Pengujian tiruan hanya membuktikan integrasi lokal.

PRD mengusulkan pengukuran setelah empat minggu uji coba. Target awalnya aktivasi pribadi dalam 24 jam ≥60%, QR valid berujung keanggotaan dalam 24 jam ≥80%, dan 10 dari 10 peserta memahami pembaca diary serta peran AI. Gunakan hitungan agregat tanpa isi aktivitas. Target belum divalidasi.

## P1 · Keuangan dan kegiatan bersama

| Sprint usulan | Modul utama | Pengalaman yang harus bisa dibuktikan | Prasyarat utama |
|---|---|---|---|
| 09 | RK-15 dan integrasi RK-09 | Koneksi penyimpanan terpisah dari login, unggah, coba ulang, lampiran RK-09 dan pencabutan izin berkas | Kontrol akses induk, D-11, Drive tiruan, A08 |
| 10 | RK-16 dan sebagian RK-17 | Kas keluarga inti, pencatat, kategori, anggaran bulanan unik per kategori, tagihan, pembalikan dan laporan. Sertakan pengaturan ambang baca dari RK-17 sebelum uji kas anak | Keanggotaan dan wali, D-12, D-13, A07 dan A09 |
| 11 | RK-17, RK-18 | Jajan mandiri tanpa membuka kas, alokasi wali dan progres tabungan | Buku kas dan idempotensi sprint 10 |
| 12 | RK-19, RK-20 | Struk dapat dikoreksi sebelum satu konfirmasi. Album foto dan video hanya bagi penerima | RK-15, RK-16, D-11, D-13, pemindai tiruan |
| 13 | RK-22, RK-23, RK-24, RK-25 | Darurat dari halaman utama, tugas berulang, belanja bersama dan voting berbatas waktu | Notifikasi, jadwal, izin per objek dan D-14 |
| 14 | RK-21 dan integrasi P1 | Hasil voting menjadi rencana liburan, satu agenda dan album. Estimasi perjalanan keluarga besar terpisah dari kas inti | RK-10, RK-20, RK-25 |

**Syarat rilis usulan.** Lulus RK-15–25, regresi P0, U-05, U-07, U-09 dan U-10. Buktikan persaingan transaksi dengan dua penarikan dan dua konfirmasi struk serentak. Laporkan izin Drive yang tersisa secara jujur. Verifikasi penyedia di lingkungan yang diizinkan sebelum menyatakan pencabutan eksternal tuntas.

## P2 · Riwayat, dokumen dan saran

| Sprint usulan | Modul utama | Pengalaman yang harus bisa dibuktikan | Prasyarat utama |
|---|---|---|---|
| 15 | RK-26, RK-29 | Pohon keluarga tanpa siklus, resep dan pemindahan bahan pilihan ke belanja | Profil, anggota, RK-24 dan D-14 |
| 16 | RK-27, RK-28 | Informasi kesehatan dan dokumen dengan penerima pilihan, pengingat aman dan penanganan berkas hilang | Wali, penyimpanan, notifikasi dan D-14 |
| 17 | RK-30, RK-31 | Kapsul terkunci sampai waktunya dan rekaman yang mengikuti izin diary atau album | RK-09, RK-15, RK-20, pencabutan hak langsung |
| 18 | RK-32, RK-33 dan integrasi P2 | Rekap bulanan/tahunan per penerima serta saran dengan sumber yang dapat diperiksa. Perluasan bertahap ke keuangan, liburan, pengasuhan, hari spesial, resep dan kenangan mengikuti D-15 | Sumber terotorisasi, evaluasi ulang saat izin berubah |

**Syarat rilis usulan.** Lulus RK-26–33, U-11 dan regresi U-01–10. Uji waktu buka dan akses berkas asli, periode kosong, perubahan penerima dan pencabutan sumber. RK-33 tetap parsial selama baru mencakup agenda.

## Kriteria selesai lintas sprint

1. Kaitkan perubahan dengan RK, aturan BR, rute web dan operasi OpenAPI yang relevan. Gunakan [matriks uji U-01–11](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md). Uji kasus diizinkan, ditolak dan izin dicabut pada backend.
2. Pertahankan dua aplikasi dan paket bersama. Gunakan nama kode berbahasa Inggris, UX Indonesia, TypeScript ketat tanpa `any`, DTO tervalidasi dan pemetaan respons eksplisit. Sinkronkan kedua representasi OpenAPI lalu jalankan `pnpm contracts` jika berubah. Jangan menyunting tipe hasil generator.
3. Gunakan migrasi lanjutan yang terdaftar, `synchronize: false`, data fiktif dan koneksi uji terisolasi. Jalankan `pnpm test`, `pnpm typecheck`, `pnpm build`, lalu `pnpm db:test` untuk perubahan database dan `pnpm smoke` saat dua layanan aktif. Laporkan hambatan.
4. Untuk perubahan UI, bandingkan dengan [desain](../07/RumahKita-Design-System-v1.0.md) dan [prototipe](../08/RumahKita-Prototipe-v1.0.html). Uji 360, 768 dan 1440 px, kedua tema, zoom 200%, keyboard, pembaca layar, fokus dialog, gerak berkurang dan kondisi kosong, memuat, gagal serta akses berakhir. Sasaran sentuh minimal 44 px dan 52 px pada mode lansia.
5. Perbarui bukti di [PROGRESS](PROGRESS.md) dan [CHANGELOG](CHANGELOG.md). Tandai RK selesai hanya setelah seluruh kriteria penerimaan modul terbukti, termasuk pekerjaan yang tersebar di beberapa sprint.

## Setelah web stabil

Rencanakan evaluasi Capacitor untuk Android dan iOS secara terpisah. Uji penyimpanan sesi, tautan aplikasi, kamera QR, mikrofon, unggahan, notifikasi, area aman dan perangkat fisik. Pertahankan kebijakan server yang sama. Belum ada komitmen jadwal mobile atau publikasi.
