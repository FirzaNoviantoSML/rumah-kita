# RumahKita · Sprint 06

**Verifikasi lokal selesai · 30 Desember 2026.** Checkpoint A diterima Product Owner untuk akun mandiri sesuai D-45. Checkpoint B–F lulus dalam cakupan lokal laporan ini. Penerimaan Sprint 06 tetap menjadi keputusan Product Owner.

## Pemulihan

Sebelum batas kredit, A1/A2 dan penutupan keamanan mengganti pengolahan kunci sesaat di server dengan enkripsi browser dan bukti tanda tangan. Migrasi 014 menyediakan CRUD diary, pencarian lokal, revisi isi dan halaman `/diary`. Log `/tmp/rka2.9FFcUWdZ/all14` mencatat 28 langkah di setiap browser sampai selesai. Log `sizes14`, `db14`, `child-final-firefox` dan `child-final-webkit` mencatat hasil diary, PostgreSQL serta regresi anak. Waktu ubah navigasi Jurnal mendahului build dan log regresi itu. Workspace tidak memiliki metadata Git.

Sesudah resume, migrasi 015–018 menambahkan draf terenkripsi, mood privat, pemilihan pembaca dan pembungkusan kunci, serta consent berversi dan refleksi mock. Kontrak, tes hak minimum, HTTP, E2E serta panduan diperbarui. D-46 mencatat keputusan Product Owner untuk mengonfirmasi fingerprint penerima di luar aplikasi. D-44 dan D-45 terus menutup konversi serta enrollment akun kelolaan.

## Kriteria per checkpoint

| Checkpoint | Kriteria dan status |
|---|---|
| A · Diary Vault | **Lulus lokal, diterima sesuai D-45.** Argon2id dan Web Crypto di tiga browser. Server menerima pembungkus dan bukti ECDSA. PostgreSQL mengonsumsi challenge sekali pakai, terikat sesi, tujuan, versi dan waktu. Tanda tangan mencakup tindakan serta objek. Replay, refresh tanpa bukti, challenge kedaluwarsa, pemindahan ciphertext antarprofil atau objek, versi dan revisi lain ditolak atau gagal diautentikasi saat dekripsi. Reset PIN dan pemulihan akun tidak membuka Vault. Fungsi lama tidak memberikan isi. |
| B · Personal Diary | **Lulus lokal.** CRUD privat dengan 404 antarpemilik, 409 untuk revisi lama, enkripsi sebelum jaringan dan pencarian di RAM. Draf dienkripsi, memakai revisi UUID dan terikat ruang asal. Auto-save, pemulihan draf setelah lock dan reload, penghapusan, revokasi sesi, tampilan muat, kosong dan galat, dua tema serta lebar 360, 768 dan 1440 piksel diuji. |
| C · Sharing | **Lulus lokal.** Pilih beberapa anggota atau snapshot keluarga, dengan kunci penerima per profil, fingerprint D-46 dan kunci publikasi per entri. Revisi akses terpisah. HTTP menguji rotasi penerima, anggota baru dan keanggotaan baru setelah bergabung kembali. Ketiga browser menolak fingerprint keliru, membuka diary melalui kunci penerima yang sah, lalu membuang tampilan setelah pembagian dicabut. Pembaca aktif masih bisa menyimpan salinan. |
| D · Mood | **Lulus lokal untuk scope privat.** CRUD dan kalender, nilai dan catatan terenkripsi, satu ID pseudonim per hari dan hubungan dengan tanggal diary. Akun kelolaan, wali dan keluarga tidak mendapat akses otomatis. Tidak ada diagnosis dan gamifikasi. |
| E · Refleksi AI | **Lulus lokal dengan mock.** Refleksi asinkron di browser setelah simpan berhasil, hanya untuk penulis mandiri dewasa dengan consent versi aktif. Kegagalan mock tidak menggagalkan penyimpanan. Satu lease per revisi. Hasil lama dibuang saat revisi berubah, entri dihapus atau consent dicabut. Audience tidak menjadwalkan refleksi. Tidak ada rekomendasi keluarga, chatbot atau aksi otomatis. Integrasi penyedia nyata dan persetujuan anak masih Deferred menurut D-07. |
| F · Pengujian akhir | **Lulus lokal.** Tes dasar, tipe, build, PostgreSQL, smoke, pemulihan proxy, kontrak, keamanan HTTP, regresi, E2E Diary dan aksesibilitas lulus. Firefox lulus pada pengulangan terpisah dengan build yang sama. Lihat [pengujian](#pengujian). |

## Keamanan dan manajemen kunci

- Vault menyimpan public key ECDSA P-256, salt dan bundel terenkripsi. Frasa serta DEK diproses di browser. Kunci penandatangan dan DEK non-ekstraktabel saat Vault terbuka. Kunci pemulihan disimpan pengguna. Rewrap membatalkan sesi Vault tanpa mengganti DEK. Draf, mood, pembagian dan refleksi memakai domain AAD terpisah.
- Otorisasi konten membutuhkan Bearer, bukti Vault baru, sesi aktif dan objek yang sah. Access token curian tidak membuka Vault yang sudah terdaftar. Role runtime memakai fungsi dengan hak minimum. Proses NestJS memverifikasi tanda tangan. Basis data memeriksa cakupan dan mengonsumsi challenge. Takeover dengan sesi serta verifikasi ulang dapat mendaftarkan Vault pertama untuk akun kosong. Rekaman historis A2 tanpa public key tetap tertutup.
- Sharing mengenkripsi salinan isi dan tanggal dengan kunci publikasi acak. Tiap penerima mendapat amplop tersendiri melalui ECDH ephemeral dan HKDF. Server mencocokkan ruang, keanggotaan, revisi isi serta versi dan public key penerima. Periksa fingerprint melalui saluran lain. Grant keluarga menunjuk ID anggota pada saat publikasi. Bergabung ulang memakai ID baru. Saat isi berubah, versi publikasi lama ditutup sampai penulis menerbitkan revisi baru. Pembaca yang terbuka diperiksa ulang tiap 15 detik. Pencabutan menghentikan akses berikutnya. Plaintext, screenshot atau kunci yang sudah tersalin tetap dapat dipakai penerima.
- Mood menyimpan tanggal, nilai dan catatan dalam ciphertext. Server masih dapat melihat jumlah, ukuran, pola operasi dan kesamaan ID tanggal pseudonim dalam satu Vault. Penghapusan mood meniadakan ciphertext dan mempertahankan revisi.
- Consent refleksi `mock-local-v1` menyalakan pemrosesan lokal untuk akun mandiri dewasa. Tidak ada pengiriman teks ke penyedia. Tidak ada pekerja yang memegang kunci atau plaintext. Server mencatat ID, status, lease dan ciphertext. Hasil terikat revisi, consent serta percobaan. Pencabutan meniadakan hasil yang tersimpan.
- Perangkat terkompromi, XSS dan distribusi JavaScript berbahaya dapat mengakses isi atau kunci saat Vault terbuka. Penguncian membersihkan tampilan dan state React. Heap, ekstensi, salinan, screenshot dan cadangan berada di luar jaminan pengujian lokal. [ADR-001](ADR-001-DIARY-VAULT.md) · [threat model](THREAT-MODEL-DIARY-VAULT.md).

## Kontrak dan migrasi

Migrasi terakhir **018**. Migrasi 001–014 dipertahankan. PostgreSQL 16.16, TypeORM `synchronize:false`, login runtime terpisah. OpenAPI **1.10.0**, 158 jalur, **90 dari 238 operasi aktif**, 225 skema, 2.181 contoh. Lima rute Vault dan lima operasi diary privat sudah tersedia sebelum resume. Resume menambah 21 operasi. Rute berikut memakai awalan `/api/v1`.

| Checkpoint | Operasi Sprint 06 | Migrasi |
|---|---|---|
| A | POST `/me/vault`, `/me/vault/create`, `/me/vault/open`, `/me/vault/check`. DELETE `/me/vault` | [011](../../database/migrations/011-diary-vault.sql), [012](../../database/migrations/012-vault-gate.sql), [013](../../database/migrations/013-vault-signatures.sql) |
| B | GET dan POST `/me/diaries`. GET, PUT, DELETE `/me/diaries/{entryId}`. GET, PUT, DELETE `/me/diary-drafts/{spaceId}` | [014](../../database/migrations/014-personal-diary.sql), [015](../../database/migrations/015-encrypted-diary-drafts.sql) |
| C | GET dan PUT `/me/diary-recipient-key`, `/me/diaries/{entryId}/audience`. GET `/spaces/{spaceId}/diary-recipients`, `/spaces/{spaceId}/shared/diaries`, `/spaces/{spaceId}/shared/diaries/{entryId}` | [017](../../database/migrations/017-diary-sharing.sql) |
| D | GET dan POST `/me/moods`. GET, PUT, DELETE `/me/moods/{entryId}` | [016](../../database/migrations/016-private-mood.sql) |
| E | GET, PUT, DELETE `/me/consents/reflection`. GET dan PUT `/me/diaries/{entryId}/reflection`. POST `/me/diaries/{entryId}/reflection/retry` | [018](../../database/migrations/018-local-diary-reflection.sql) |

[JSON](../10/openapi.json) · [YAML](../10/openapi.yaml) · [Explorer](../10/Explorer.html) · [tipe bersama](../../packages/contracts/api.generated.ts).

## Status 33 modul

Angka menunjukkan operasi aktif dibanding total operasi per tag. Penerimaan modul sebelumnya tetap mengikuti laporan sprint masing-masing.

| Modul | API aktif | Status |
|---|---:|---|
| RK-01 · Autentikasi | 23/25 | Email, penyedia mock, sesi dan PIN. Konversi D-44 ditutup. |
| RK-02 · Profil | 9/11 | Onboarding dan profil anak. Klaim profil Deferred. |
| RK-03 · Keluarga | 10/10 | Implemented dan Tested. Sprint 04 diterima. |
| RK-04 · Pindah ruang | 4/4 | Pemilih ruang dan draf asal. Integrasi agenda menunggu Sprint 07. |
| RK-05 · Undangan QR | 7/7 | Implemented dan Tested. Sprint 04 diterima. |
| RK-06 · Hak akses | 6/6 | Peran dan wali tersedia. Izin modul lain mengikuti sprint terkait. |
| RK-07 · Beranda adaptif | 0/1 | Belum aktif sebagai modul produk. |
| RK-08 · Daily Mood | 5/8 | CRUD dan kalender privat. Sharing mood belum aktif. |
| RK-09 · Diary | 20/20 | Vault, diary privat, draf dan sharing akun mandiri. Lampiran dan suara mengikuti sprint lanjutan. |
| RK-10 · Kalender | 0/6 | Belum aktif sebagai modul produk. |
| RK-11 · Hari spesial | 0/5 | Belum aktif sebagai modul produk. |
| RK-12 · Notifikasi | 0/4 | Belum aktif sebagai modul produk. |
| RK-13 · Panduan | 0/5 | Belum aktif sebagai modul produk. |
| RK-14 · Refleksi AI | 6/6 | Refleksi mock lokal akun mandiri dewasa. Penyedia nyata Deferred. |
| RK-15 · Google Drive | 0/10 | Belum aktif sebagai modul produk. |
| RK-16 · Keuangan | 0/16 | Belum aktif sebagai modul produk. |
| RK-17 · Uang jajan | 0/6 | Belum aktif sebagai modul produk. |
| RK-18 · Tabungan | 0/6 | Belum aktif sebagai modul produk. |
| RK-19 · Scan struk | 0/4 | Belum aktif sebagai modul produk. |
| RK-20 · Kenangan | 0/9 | Belum aktif sebagai modul produk. |
| RK-21 · Liburan | 0/10 | Belum aktif sebagai modul produk. |
| RK-22 · Darurat | 0/6 | Belum aktif sebagai modul produk. |
| RK-23 · Tugas | 0/7 | Belum aktif sebagai modul produk. |
| RK-24 · Belanja | 0/6 | Belum aktif sebagai modul produk. |
| RK-25 · Voting | 0/6 | Belum aktif sebagai modul produk. |
| RK-26 · Silsilah | 0/3 | Belum aktif sebagai modul produk. |
| RK-27 · Kesehatan | 0/6 | Belum aktif sebagai modul produk. |
| RK-28 · Dokumen | 0/6 | Belum aktif sebagai modul produk. |
| RK-29 · Resep | 0/7 | Belum aktif sebagai modul produk. |
| RK-30 · Kapsul waktu | 0/5 | Belum aktif sebagai modul produk. |
| RK-31 · Rekaman suara | 0/3 | Belum aktif sebagai modul produk. |
| RK-32 · Rekap keluarga | 0/2 | Belum aktif sebagai modul produk. |
| RK-33 · Saran lanjutan | 0/2 | Belum aktif sebagai modul produk. |

## Pengujian

| Pemeriksaan | Hasil lokal |
|---|---|
| `pnpm test` | 14 akar dan 28 API lulus. |
| `pnpm typecheck`, `pnpm build`, `pnpm smoke`, `pnpm smoke:proxy` | Lulus. Build terbaru memakai port proxy 3206 sesuai layanan uji. |
| `pnpm contracts`, validator OpenAPI dan SQLite | Lulus. JSON dan YAML setara. Explorer dan tipe diregenerasi. |
| `pnpm db:test` | SQL lulus. 110 hasil Node lulus, enam khusus commit dilewati. Tiga tes OAuth awal memakai origin port 3200 dengan ekspektasi tetap port 3000. Pengulangan memakai origin yang cocok, dan tidak ada tes gagal. |
| HTTP dan keamanan database mode commit | 55 lulus. Tiga konversi khusus rollback sengaja dilewati di mode commit. Enam kasus konkurensi khusus commit lulus. Konflik draf, expiry, kunci penerima yang diganti, snapshot keluarga, muatan 100 amplop, rejoin, consent dicabut dan hasil refleksi terlambat diuji. |
| Browser regresi dan Vault | Regresi umum 28/28 di Chromium, Firefox dan WebKit. Firefox pada run gabungan build akhir sempat mencatat dua peringatan pemuatan skrip dan berhenti sesudah delapan langkah. Ulang Firefox saja pada build yang sama menyelesaikan 28/28. Vault HTTP dan Web Crypto lulus di ketiga mesin. |
| Diary, mood, sharing, refleksi dan axe | Lulus pada Chromium, Firefox dan WebKit, 14 keadaan per browser. Axe WCAG 2.0/2.1 A/AA menghasilkan nol temuan pada keadaan yang diperiksa. Perbaikan label kalender diverifikasi ulang. |
| Anak dan wali | 15/15 langkah lulus pada build akhir, lima langkah per browser. Uji setelah reset PIN mencakup penolakan Vault dan daftar diary. |

Log resume ada di `/tmp/rk06-resume.bFBR7Q8j/`. Bukti akhir tersimpan dalam `db-verified.log`, `commit-verified.log`, `regression-verified.log`, `regression-firefox-retry.log`, `diary-verified-*.log`, `vault-verified.log` dan `child-verified.log`. Tes rollback yang memasang DDL dijalankan berurutan dan diselesaikan sebelum suite commit. Browser memakai database lain. Pemilik migrasi superuser, login runtime terbatas.

**Cakupan yang belum diuji.** Produksi, HTTPS, GitHub Actions, pemilik migrasi non-superuser, audit independen, perangkat fisik, pembaca layar, kapasitas produksi dan penyedia nyata. Pengujian lokal tidak memberi persetujuan produksi.

## Utang teknis dan keputusan

- D-46 telah diputuskan. Verifikasi fingerprint saat penerbitan mengandalkan konfirmasi penulis. Aplikasi mengulang konfirmasi karena fingerprint yang dipercaya tidak dipersistenkan. Kebijakan ketika versi isi berubah selama dibagikan menutup versi lama sampai penulis menerbitkan ulang.
- Batas 100 penerima per publikasi. Daftar entri, mood dan diary bersama belum memakai paginasi. Penanganan volume besar, retensi draf lama pada ruang yang tidak dibuka, pembersihan ciphertext diary yang dihapus dan cadangan perlu kebijakan tersendiri.
- Perubahan yang masih menunggu autosave dapat hilang saat tab langsung ditutup atau akses dicabut. Membuka aplikasi di tab berbeda dapat memerlukan rekonsiliasi draf atau revisi.
- Enrollment Managed Account, klaim profil, konversi D-44, penyedia AI dan persetujuan anak tetap di backlog. Aktivasi penyedia nyata memerlukan keputusan retensi dan batas pengungkapan data sesuai D-07 dan D-40.

## Tangkapan layar

Artefak fiktif di [direktori tangkapan layar](screenshots/). Layar kunci [360 terang](screenshots/sprint06-vault-360-light.jpg) · [768 terang](screenshots/sprint06-vault-768-light.jpg) · [1440 gelap](screenshots/sprint06-vault-1440-dark.jpg).

- Diary [kosong](screenshots/sprint06-kosong-360-dark.jpg) · [editor](screenshots/sprint06-editor-360-light.jpg) · [daftar 360](screenshots/sprint06-diary-360-dark.jpg) · [daftar 768](screenshots/sprint06-diary-768-light.jpg) · [daftar 1440](screenshots/sprint06-diary-1440-dark.jpg) · [galat](screenshots/sprint06-galat-360-light.jpg).
- Sharing [pembaca](screenshots/sprint06-pembaca-768-light.jpg) · [kunci penerima](screenshots/sprint06-penerima-768-dark.jpg).
- Mood [360 terang](screenshots/sprint06-mood-360-light.jpg) · [1440 gelap](screenshots/sprint06-mood-1440-dark.jpg). [Refleksi](screenshots/sprint06-refleksi-768-dark.jpg).

## Menjalankan dan melanjutkan lokal

Gunakan basis `*_dev`, login migrasi terpisah dari role runtime dan Mailpit khusus. Untuk lingkungan baru, ikuti [README akar](../../README.md). Untuk lingkungan fiktif Sprint 06 gunakan `source /tmp/rk06-resume.bFBR7Q8j/env`. Database integrasi `rk06_resume_integration_dev` dipakai untuk SQL, rollback dan commit. Basis `rk06_resume_browser_dev` dipakai untuk API 3206, web 3200, Mailpit SMTP 12006 dan HTTP 19006. Keduanya dibuat saat resume pada klaster uji Sprint 06 di port 55596. Folder bukti sebelum resume `/tmp/rka2.9FFcUWdZ/` memakai database fiktif terpisah.

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm db:migrate
pnpm db:runtime
pnpm db:seed
WEB_ORIGIN=http://127.0.0.1:3000 pnpm db:test
# Jalankan setelah rollback selesai, hanya pada database khusus _integration_dev.
WEB_ORIGIN=http://127.0.0.1:3000 RK_TEST_COMMIT=1 node --test --test-concurrency=1 apps/api/tests/sprint03.mjs apps/api/tests/sprint05.mjs apps/api/tests/vault-integration.mjs
pnpm contracts
python3 docs/10/validate.py
```

Untuk peramban, nyalakan API, web dan Mailpit sesi khusus dengan `WEB_URL` serta `MAILPIT_URL` yang cocok. Jalankan `node scripts/vault-e2e.mjs`, `node scripts/diary-e2e.mjs all`, `pnpm e2e all` serta `RK_E2E_PSQL=1 node scripts/child-e2e.mjs`. `RK_AXE_SOURCE` menunjuk berkas axe-core lokal. `RK_DIARY_SCREENSHOTS` opsional, menunjuk folder artefak. Jalankan `pnpm smoke:proxy` saat port API sedang kosong.

Selama resource sesi masih tersedia, `/bin/zsh /tmp/rk06-resume.bFBR7Q8j/verify-final` menjalankan verifikasi lengkap. Untuk regresi Firefox saja gunakan `/bin/zsh /tmp/rk06-resume.bFBR7Q8j/browser-stack firefox-regression`. Stack browser yang dimulai skrip berhenti saat run selesai. Klaster PostgreSQL uji dan database fiktif tetap tersedia untuk pemeriksaan.

## Berkas saat resume

- Migrasi baru `015-encrypted-diary-drafts.sql`, `016-private-mood.sql`, `017-diary-sharing.sql` dan `018-local-diary-reflection.sql`.
- API baru `mood.controller.ts`, `diary-sharing.controller.ts` dan `diary-reflection.controller.ts`. Perubahan `diary.controller.ts`, `vault.controller.ts`, `app.module.ts`, `database.ts`, `http.ts` dan `runtime-role.ts`.
- Web baru `diary-draft.ts`, `vault-request.ts`, `mood.tsx`, `sharing.tsx` dan `reflection.tsx` di `apps/web/app/diary/`. Perubahan `page.tsx` di direktori itu, `draft.ts`, `vault-client.ts`, `globals.css` serta `next.config.mjs`.
- Verifikasi memperbarui `tests/starter.test.mjs`, `database.test.ts`, `privileges.mjs`, `vault-integration.mjs`, `sprint05.mjs`, `scripts/diary-e2e.mjs`, `vault-e2e.mjs`, `child-e2e.mjs` dan `smoke.mjs`.
- Dokumen memperbarui README akar, Kamus data, README API, kontrak JSON/YAML/Explorer, tipe hasil generator, PROGRESS, BACKLOG, ROADMAP, CHANGELOG, DECISIONS, ADR dan threat model. Laporan ini dan tangkapan layar Sprint 06 dibuat saat resume.

Kapasitas disk tercatat sekitar 1,6 GiB saat mulai, 470 MiB ketika browser aktif dan 564 MiB setelah stack uji berhenti. Dependensi, binari Playwright, PostgreSQL dan Mailpit yang tersedia dipakai kembali. Tidak ada penghapusan inbox pengguna, database, volume atau berkas pengguna. Sprint 07 menunggu persetujuan Product Owner.
