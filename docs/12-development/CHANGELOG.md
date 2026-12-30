# RumahKita · Riwayat perubahan

Catat pekerjaan yang sudah dilakukan per tanggal, terbaru di atas. Sertakan tahap atau sprint, modul terdampak, perubahan perilaku, migrasi atau kontrak bila ada, dan tautan hasil verifikasi. Rencana yang belum dikerjakan tetap di [BACKLOG](BACKLOG.md).

## Sprint 07 · Agenda, kalender, dan pengingat

- Product Owner menerima Sprint 06 berdasarkan verifikasi lokal. Migrasi 019–020 memakai tabel acara, peserta, draf, preferensi, dan notifikasi yang sudah ada untuk Agenda.
- Kalender pribadi dan keluarga, pengulangan dengan pengecualian, hari spesial, dan pengingat dalam aplikasi. Pengingat memeriksa izin sumber saat dibuka. OpenAPI 1.11.0 berisi 108 dari 241 operasi aktif.
- [Laporan Sprint 07](SPRINT-07.md) memuat status verifikasi dan batas akun kelolaan.

## Sprint 06 · Diary Vault, diary, mood dan refleksi mock

- Migrasi 011–014 menutup jalur Vault historis, memindahkan kunci dan dekripsi ke klien, lalu mengaktifkan Vault dan diary privat akun mandiri. D-44 dan D-45 menahan konversi dan enrollment akun kelolaan.
- Migrasi 015–018 menambahkan draf terenkripsi, mood privat, audience dengan kunci per entri dan fingerprint D-46, serta persetujuan dan refleksi mock di browser. OpenAPI 1.10.0 berisi 90 dari 238 operasi aktif.
- [Laporan Sprint 06](SPRINT-06.md) memuat hasil pengujian dan batas perlindungan.

## 2 Januari 2027 · Penutupan keamanan Sprint 05

**Menunggu penerimaan Product Owner.** [Bukti](SPRINT-05.md#penutupan-keamanan--2-januari-2027).

- D-34 sampai D-44 dicatat. Konversi akun kelolaan ke mandiri **diblokir** karena wali yang mereset PIN dapat mengambil alih akun anak. Klaim profil, konversi OAuth dan pemulihan dewasa Deferred.
- Migrasi 010: wali deklaratif untuk keluarga satu pengelola, pembatasan di bawah 18 tahun (fungsi dan trigger), gerbang konversi. Kontrak v1.6.0, 59 dari 224 operasi aktif.
- ADR-001 dan threat model Diary Vault, PoC dengan 8 tes. Diary tidak aktif. `child-e2e.mjs` ditambahkan ke workflow (belum dijalankan).

## 1 Januari 2027 · Finalisasi Sprint 05

**Partially Accepted, finalisasi diimplementasikan.** [Bukti](SPRINT-05.md#finalisasi--1-januari-2027).

- D-34 dikoreksi: wali diajukan lalu disetujui pihak lain, dijaga constraint. Penunjukan wali oleh diri sendiri dicabut, baris lama yang disetujui sendiri dikembalikan ke menunggu.
- D-36: akun kelolaan menjadi mandiri (13–17 dengan persetujuan wali, 18+ sendiri) dengan kode email, mempertahankan profil dan riwayat, mencabut PIN dan sesi. Klaim profil tanpa login tidak diaktifkan. D-37: kategori usia child, teen, adult, elderly.
- Migrasi 009, OpenAPI v1.5.0 (224 operasi, 62 aktif). Teks yang menyatakan reset PIN tidak membuka diary dihapus: perlindungan itu belum terpenuhi (D-40).
- `db:test` kini berurutan. Tes baru: 25 tes database anak, 18 tes API commit, E2E anak dengan dua orang tua.

## 30 Desember 2026 · Sprint 05 · Akun anak dan wali

**Siap ditinjau.** [Laporan dan bukti](SPRINT-05.md). Sprint 06 belum dimulai.

- Sprint 04 ditandai Accepted dan S04-13 (regresi) ditambahkan. Utang teknis tes hak fungsi migrasi 007 diselesaikan (`privileges.mjs`).
- Migrasi 008: profil anak tanpa login, wali terverifikasi (D-34), akun kelolaan dengan PIN, kunci lima kegagalan, pembatasan akun kelolaan di server (D-35, D-38). Usia dihitung dari tanggal lahir.
- OpenAPI v1.4.0 (221 operasi, 59 aktif, 11 baru). Halaman `/masuk/anak`, `/akun/pin` dan tab Anak di keluarga. Konversi ke mandiri tidak diaktifkan (D-36).
- Pengujian: 16 tes database anak, 13 tes API commit, 7 tes hak, E2E anak di tiga peramban, axe 0 pelanggaran, regresi 84/84 dan commit 59/59.

## 30 Desember 2026 · Sprint 04 · Pengelolaan keluarga

**Siap ditinjau.** [Bukti lokal, batas pengujian dan panduan](SPRINT-04.md). Sprint 05 belum dimulai.

- Mencatat persetujuan fungsional Sprint 03, D-17 yang digantikan, status D-19–24 dan keputusan D-25–33. Menguji refresh serentak tanpa Web Locks, fallback tanpa BroadcastChannel dan penolakan sesi lama setelah logout.
- RK-03–06 dan RK-01 mendapat pengelolaan keluarga lintas ruang, QR 24 jam, persetujuan, kontrol peran dan audit, transfer Owner, keluar, arsip, pemulihan, draf privat 30 hari dan penutupan akun. Sepuluh halaman ruang dan keluarga memakai UI bersama, termasuk lambang dan status draf.
- Migrasi 005–007 menambah dua tabel, batas Owner dan undangan, pemeriksaan akses serta perlindungan riwayat. OpenAPI v1.3 memuat 215 operasi, 48 aktif termasuk 24 dari sprint ini. Tipe dan Explorer diselaraskan.
- Menambahkan pengujian transaksi dan peramban, memisahkan identitas setiap run, mewajibkan URL Mailpit uji dan menguji proxy sebelum API dinyalakan di workflow. Memperbaiki pembacaan QR lintas ukuran, fokus WebKit dan peringatan penyedia uji.
- Regresi lokal lulus termasuk 46/46 tes dalam mode commit dan 84/84 langkah E2E. GitHub Actions dan integrasi penyedia resmi belum diuji.

## 29 Desember 2026 · Sprint 03 · Keamanan akun

**Diterima secara fungsional pada 30 Desember 2026.** Bukti di [Finalisasi Sprint 03](PROGRESS.md#finalisasi-sprint-03).

- **Pemulihan kata sandi.** `/lupa-sandi` dan `/reset`, `POST /auth/recovery` dan `/auth/reset`. Token hanya hash, 30 menit, sekali pakai, reset mencabut semua sesi. [D-21](DECISIONS.md).
- **Google dan Apple.** `POST /auth/oauth/start`, `/auth/oauth`, `/auth/oauth/apple/callback`, halaman `/oauth/callback`, verifikasi OIDC sendiri, penyedia uji `/api/v1/mock-idp` dan `RK_OAUTH_MODE`. Tanpa penggabungan otomatis. [D-22](DECISIONS.md).
- **Pengaturan akun `/akun`.** Cara masuk (hubungkan, putuskan), perangkat (cabut satu, perangkat lain, semua) dan verifikasi ulang 5 menit (`/me/reauth`, `/me/oauth*`, `/me/identities*`, `/me/sessions*`). [D-23](DECISIONS.md), [D-24](DECISIONS.md).
- **Sesi bertahan setelah semua tab ditutup.** Cookie `rk_csrf` menggantikan serah terima `sessionStorage` D-17. [D-20](DECISIONS.md).
- **Migrasi 004** `AccountSecurity1798675200000`: `rk.password_resets`, `rk.oauth_transactions`, kolom `sessions.device_label/last_seen_at/reauth_at/via`, `identities.display_hint`, 16 fungsi, `auth_state` dan `auth_rotate` diganti. Hak runtime tetap EXECUTE saja.
- **Kontrak.** 10 operasi baru (141 jalur, 209 operasi), `Retry-After` dibatasi 1–3600, tipe diregenerasi. Koreksi: `Retry-After` sudah ada di OpenAPI sebelum Sprint 02.
- **UI.** `SocialButton`, `Divider`, `Notice`, `Panel`, `Badge`, `DataRow` di `@rk/ui`, `Modal` menerima `returnFocus`, `AccountMenu` dengan slot `items`.
- **Alat uji (D-19).** Playwright 1.66.1 sebagai devDependency, `pnpm e2e:browsers`, job `e2e` dan langkah `smoke:proxy` di workflow manual. `scripts/e2e.mjs` 21 langkah, menghapus hanya email miliknya per ID.
- **Tes baru.** `apps/api/tests/sprint03.mjs` (36, termasuk 4 tes konkurensi mode commit), `apps/api/tests/oidc.test.ts` (10), tes web untuk kode galat.
- **Aturan.** AGENTS.md: bagian "Data pengujian dan tindakan destruktif" dan "Autentikasi". Insiden Mailpit Sprint 02 dicatat di PROGRESS.

## 29 Desember 2026 · Sprint 02 · Finalisasi setelah tinjauan

**Sprint 02 selesai.** D-17 dan D-18 diterima. Sprint 03 belum dimulai.

- **Navigasi bersama.** `Sidebar`, `BottomNavigation`, `AccountMenu` dan `NavigationItem` pindah ke `@rk/ui`. Paket tidak mengimpor Next.js, tautan dirender lewat `renderLink` dari aplikasi. Tampilan tidak berubah (dibandingkan per piksel). [D-19](DECISIONS.md).
- **429.** API mengirim `Retry-After`. Antarmuka menampilkan lama tunggu. Galat web dipisah ke `apps/web/app/errors.ts` agar dapat diuji.
- **Error 500 saat "Coba lagi".** Diselidiki: bukan cacat produk, penyebabnya klik yang terjadi sebelum API siap pada pengujian. Skrip `pnpm smoke:proxy` ditambahkan sebagai regresi pemulihan proxy.
- **Konsol dan tata letak.** Peringatan preload CSS di halaman awal dihapus. Header autentikasi dan kolom isi tidak lagi meluap pada teks 200% di 360 px. Tombol tema sinkron antarinstance.
- **Tes baru.** `tests/web.test.mjs` (6 tes), tes 429 dengan `Retry-After` di `apps/api/tests/auth.mjs`, `scripts/proxy-recovery.mjs` (`pnpm smoke:proxy`) dan `scripts/e2e.mjs` (`pnpm e2e`, 12 langkah di Chrome, Firefox dan WebKit, tanpa dependensi baru di repo).
- **Verifikasi.** PostgreSQL 16.16, migrasi 003 pada database baru dan lama, axe-core 0 pelanggaran di 42 kombinasi, zoom dan reflow, dua profil browser. Lihat [Finalisasi Sprint 02](PROGRESS.md#finalisasi-sprint-02) untuk yang tidak dapat diuji.
- **Dokumen.** README memuat `smoke:proxy` dan `e2e`. Dokumen kontrak mencatat `Retry-After` tanpa mengubah OpenAPI. Lembar kontak lima halaman autentikasi ada di `docs/12-development/screenshots/`.

## 29 Desember 2026 · Sprint 02 · Email, onboarding dan ruang pribadi

- **API dan database.** [Migrasi 003](../../database/migrations/003-email-onboarding.sql) dan sepuluh operasi RK-01/02/04: daftar, kirim ulang, verifikasi OTP, masuk, refresh, keluar, `GET/PUT /me`, `GET /me/spaces`, `PUT /me/active-space`. Daftar membuat profil, akun, identitas, ruang pribadi dan keanggotaan dalam satu transaksi, dengan respons sama untuk email baru dan yang sudah terdaftar. Kontrak, contoh dan tipe bersama diperbarui (199 operasi unik).
- **Web.** Halaman awal, `/daftar`, `/verifikasi`, `/masuk`, `/mulai`, `/ruang`, `/saya` dan `/keluarga/[fid]` mengikuti sistem desain dan prototipe: kerangka dengan sidebar 248 px, sidebar tablet yang dapat ditutup dan tab bawah di ponsel, kartu keadaan kosong, tema terang dan gelap. Semua data berasal dari API, tanpa data contoh pada alur autentikasi. Halaman demo lama ada di `/demo`.
- **Sesi antartab.** Keluar dan masuk diteruskan ke tab lain. Tab baru mengambil CSRF dari tab lain ([D-17](DECISIONS.md)). Halaman masuk meneruskan pengguna yang sudah punya sesi.
- **Aksesibilitas.** Kesalahan per kolom dengan `aria-invalid` dan fokus ke kolom pertama, tautan lewati-ke-konten, fokus kembali setelah Escape, atribut `autocomplete`, OTP terfokus otomatis, tombol tema yang sinkron antarinstance.
- **Perbaikan.** Tipe `exclusive` di `session.ts` (typecheck web gagal sebelumnya), `globals.css` yang masih memuat gaya demo lama, favicon.
- **Dokumen.** README memuat panduan mencoba Sprint 02. [D-17 dan D-18](DECISIONS.md) dicatat sebagai usulan teknis.
- **Belum ada:** pemulihan sandi, daftar sesi dan keluar semua perangkat (Sprint 03), Google dan Apple, keluarga, QR, akun anak. [Bukti dan batas pengujian](PROGRESS.md#bukti-sprint-02).

## 29 Desember 2026 · Sprint 01 · Fondasi akses dan keputusan v1.1

- Mencatat [keputusan Product Owner](DECISIONS.md). K-01–06 dipertahankan, 12 D diterima penuh dan D-04/06/07/11 diterima sebagian. Menambahkan adendum tahap 04–07, 09 dan 10. Prototipe tahap 08 tetap referensi historis. Kontrak mesin v1.0 dan tipe hasil generator tetap identik.
- Menambahkan migrasi 002 untuk view demo terbatas dan perintah `pnpm db:runtime`. Migrasi 001 tidak diubah. API memeriksa hak login aplikasi dan target lokal. [Panduan peningkatan](../../README.md) menjelaskan cara mempertahankan volume serta konfigurasi lama.
- Menambahkan guard sesi, pemeriksaan ruang, anggota, wali, objek, tindakan dan cursor, konteks transaksi lokal, DTO contoh, kebijakan galat aman dan no-store. Verifikator tiruan hanya dimuat dalam pengujian. Tidak ada rute produk baru.
- Menambahkan tes NestJS, SQL dan peran PostgreSQL serta memperluas smoke dan workflow manual. [Hasil pengujian dan batas verifikasi](PROGRESS.md#bukti-sprint-01) mencakup migrasi baru dan peningkatan dari 001 pada PostgreSQL 16.16.

## 29 Desember 2026 · Tahap 12 · Audit ulang dan rencana Sprint 01

**Dokumentasi saja.** Kelima berkas sudah tersedia saat sesi dimulai. Riwayat 24 Desember dipertahankan. Starter tetap v0.1.0 dengan dua rute lokal. Belum ada implementasi produk atau perubahan persyaratan, dependensi, skema maupun kontrak.

- Memperbarui [laporan audit](PROGRESS.md) dengan batas autentikasi seluruh operasi, kesenjangan atribut anggota, pemetaan tabel dan temuan A06–A09 mengenai port proxy, anggaran per bulan, lampiran jurnal dan pencatat kas.
- Mencatat [hasil verifikasi](PROGRESS.md#verifikasi-29-desember-2026) pada salinan sementara. Instalasi, tipe hasil generator, tes, kompilasi, migrasi, seed, tes transaksi dan smoke lulus dengan port API yang konsisten. PostgreSQL 18.7 lokal dipakai karena daemon Docker tidak tersedia. Verifikasi ulang pada PostgreSQL 16 masih terbuka.
- Memperinci lima pekerjaan [Sprint 01](BACKLOG.md#sprint-01) dan memeriksa kembali 33 modul terhadap 197 operasi. [Roadmap](ROADMAP.md) menempatkan pengaturan usia RK-17 bersama pengujian kas RK-16 serta mengaitkan uji lampiran RK-09 dengan RK-15 dan RK-31.
- Menambahkan [urutan peninjauan](DECISIONS.md#urutan-peninjauan) dan D-16 tentang atribut anggota. Seluruh 16 keputusan terbuka tetap berstatus usulan.

## 24 Desember 2026 · Tahap 12 · Audit awal

**Dokumentasi saja.** Versi starter tetap 0.1.0. Sprint 01 belum dimulai.

- Menambahkan [PROGRESS](PROGRESS.md) berisi laporan audit tahap 01–11, kondisi aktual monorepo, risiko, bukti pemeriksaan dan serah terima.
- Menambahkan [ROADMAP](ROADMAP.md) untuk tiga fase web, usulan Sprint 01 dan arah evaluasi mobile.
- Menambahkan [BACKLOG](BACKLOG.md) dengan lima pekerjaan fondasi dan kriteria penerimaan 33 modul yang dipetakan ke 197 operasi OpenAPI.
- Menambahkan [DECISIONS](DECISIONS.md) untuk membedakan batas yang berlaku dan 15 hal yang masih memerlukan keputusan.
- Mencatat hasil baru secara terpisah dari [verifikasi tahap 11](../../VERIFIKASI.md). Tes starter, validator kontrak, pemeriksaan SQLite dan konfigurasi Compose lulus. Instalasi penuh terkendala kapasitas disk. Rincian termasuk pemeriksaan yang tertunda tersedia pada [verifikasi sesi audit](PROGRESS.md#verifikasi-sesi-audit).

Tidak ada perubahan kode aplikasi, dependensi proyek, lockfile, skema, migrasi, data, berkas tahap sebelumnya atau kontrak API. Tidak ada fitur bisnis yang diaktifkan.
