# RumahKita · Sprint 05 · Akun anak dan wali

**2 Januari 2027 · Penutupan keamanan diimplementasikan dan diuji. Menunggu keputusan penerimaan Product Owner. Tidak ditandai Accepted oleh agen.** Cakupan RK-01, RK-02 dan RK-06 untuk anak (D-04). Dokumen ini diperbarui di setiap checkpoint. Sprint 06 tidak dimulai sebelum Product Owner menyetujui laporan akhir. Scope diperbarui secara resmi oleh Product Owner (2 Januari 2027): klaim profil tanpa login, konversi OAuth dan pemulihan dewasa pindah ke backlog account lifecycle (Deferred). Lihat [penutupan keamanan](#penutupan-keamanan--2-januari-2027).

| Checkpoint | Isi | Status |
|---|---|---|
| A · Analisis dan database | Scope, keputusan D-34–38, migrasi 008, tes hak fungsi migrasi 007 dan 008, tes integrasi database | **Selesai** |
| B · Backend dan API | Layanan anak, wali, login PIN, kontrak OpenAPI, tipe, tes API | **Selesai** |
| C · Frontend | Halaman dan dialog, login anak, PIN, wali, izin efektif | **Selesai** |
| D · Integrasi dan regresi | Konkurensi, E2E tiga peramban, keamanan, regresi Sprint 01–04 | **Selesai** |
| E · Verifikasi akhir | Acceptance criteria, tangkapan layar, dokumen, laporan | **Selesai** |

## Kriteria penerimaan

| Kode | Pemeriksaan | Status |
|---|---|---|
| S05-01 | Profil tanpa login oleh Owner atau Admin. ID profil unik, tanpa akun dan sesi. Tanggal lahir opsional dan tidak dikarang. | ✓ |
| S05-02 | Wali sesuai D-34 dan D-39: pengajuan, wali deklaratif (keluarga satu pengelola), wali terverifikasi internal (dua pihak, dijaga constraint), dicabut. Owner dan Admin tidak menyetujui pengajuannya sendiri. Peran keluarga tidak memberi hak wali. Pengakuan bukan bukti hukum. | ✓ |
| S05-03 | Akun kelolaan: hanya wali sah, keluarga inti, anak belum dewasa dengan tanggal lahir. PIN hash scrypt, atomik, tanpa duplikasi. | ✓ |
| S05-04 | Masuk PIN dengan kunci lima kegagalan, pembatas laju dan pesan sama. | ✓. Pembatas laju terdistribusi menjadi utang teknis |
| S05-05 | Reset PIN hanya oleh wali (internal atau deklaratif), sesi anak berakhir, PIN lama tidak berlaku, wali tidak mendapat sesi, wewenang berakhir pada 18 tahun. **Batas keamanan:** wali yang menentukan PIN dapat masuk sebagai anak. Privasi diary setelah reset **tidak diklaim**. Diary tidak aktif sebagai fitur dan desain Vault (D-40) wajib diimplementasikan sebagai gate pertama Sprint 06. | ✓ dengan batas yang didokumentasikan |
| S05-06 | Konversi profil tanpa login ke akun kelolaan dan kembali mempertahankan profil, ruang pribadi, keanggotaan dan jurnal. | ✓ |
| S05-07 | Usia dari tanggal lahir dengan kategori D-37 (12/13, 17/18, 59/60 teruji), tanggal lahir tidak diketahui tanpa izin dari asumsi usia. | ✓ |
| S05-08 | Izin efektif dari server. Owner atau Admin bukan wali, wali keluarga lain, anggota biasa dan akun kelolaan ditolak. Pencabutan berlaku pada permintaan berikutnya. | ✓ |
| S05-09 | Akses diary lewat peran dan status wali tertutup. Tidak ada rute, operasi atau fungsi diary yang dapat dipanggil sesi login (teruji). Pengambilalihan lewat kredensial dicakup threat model dan PoC D-40, belum implementasi produksi. | ✓ sesuai scope. Perlindungan produksi menunggu Sprint 06 |
| S05-10 | Antarmuka sesuai Design System, tiga lebar, dua tema, aksesibel, tanpa tombol aktif untuk fitur yang belum ada. | ✓ (Chromium, Firefox, WebKit) |
| S05-11 | OpenAPI JSON dan YAML sinkron, tipe diregenerasi, rate limit. | ✓ (v1.5.0) |
| S05-12 | Tes hak fungsi migrasi 007–010 otomatis. Regresi Sprint 01–04. | ✓ |
| S05-13 | Scope baru: akun kelolaan ke mandiri melalui email dan kata sandi **diblokir** (D-44) karena kredensial hasil reset wali tidak membuktikan identitas anak. Mekanisme tetap ada dan teruji dengan gerbang dibuka sementara. Klaim profil tanpa login, konversi OAuth dan pemulihan dewasa **Deferred** ke account lifecycle, bukan Implemented dan bukan Tested. | Scope diubah. Konversi tidak aktif |
| S05-14 | Pembatasan di bawah 18 tahun (D-43): tidak membuat keluarga, tidak menjadi Owner atau Admin, tanggal lahir tidak diketahui tidak mendapat izin dewasa. Backend dan trigger. | ✓ |
| S05-15 | Threat model dan ADR Diary Vault, proof of concept dengan data fiktif, tes pengambilalihan lewat reset PIN, tanpa diary aktif. | ✓ (desain dan PoC, bukan implementasi produksi) |

## Checkpoint A

Migrasi terakhir: **008** (`008-child-accounts.sql`, terdaftar di `apps/api/src/database.ts`). 001–007 tidak diubah.

| Pemeriksaan | Hasil |
|---|---|
| Basis baru `rk05_integration_dev` | 001–008 diterapkan, role aplikasi disediakan |
| Peningkatan `rk05_upgrade_dev` (salinan basis legacy 004 → 007 dengan akun dan sesi fiktif aktif) | Hanya 008 diterapkan. Sesi lama tetap sah di `auth_state` |
| `apps/api/tests/privileges.mjs` | 7/7 lulus di kedua basis. Kontrol negatif: setelah GRANT EXECUTE pada `require_family_owner` ke role aplikasi, tes gagal, lalu lulus lagi setelah dicabut |
| `apps/api/tests/children-db.mjs` | 16/16 lulus (transaksi dibatalkan, fungsi dipanggil sebagai role aplikasi) |
| Regresi `auth.mjs`, `runtime.mjs`, `sprint03.mjs`, `sprint04.mjs` (mode rollback) | 53 lulus, 4 dilewati (konkurensi butuh mode commit), 0 gagal. Sama dengan baseline Sprint 04 |

Perubahan database: kolom PIN pada `identities`, `verified_by` pada `guardians`, constraint peran anak, `sessions.via='pin'`, 7 fungsi baru yang dapat dipanggil aplikasi dan 11 fungsi bantu tanpa EXECUTE. `family_action` dibungkus (lihat D-38).

Batas yang diketahui: pemilik migrasi pada klaster uji adalah superuser. Uji dengan pemilik bukan superuser dan verifikasi least privilege mendekati produksi tetap di [BACKLOG](BACKLOG.md).

## Checkpoint B

**Endpoint baru atau diaktifkan: 11, sehingga 59 dari 221 operasi aktif** (sebelumnya 48 dari 215). Kontrak v1.4.0 menambah 6 operasi dan mengubah dua bentuk kontrak awal (lihat D-34). Awalan `/api/v1`.

| Metode | Jalur | Fungsi | Kontrak |
|---|---|---|---|
| POST | `/spaces/{spaceId}/children` | Buat profil anak tanpa login | Diaktifkan, `bornOn` kini opsional |
| GET | `/spaces/{spaceId}/children` | Daftar anak menurut hak pelihat | Baru |
| GET | `/spaces/{spaceId}/children/{childId}` | Detail dan izin efektif | Baru |
| PUT | `/spaces/{spaceId}/children/{childId}` | Ubah nama, tampilan, tanggal lahir (wali) | Baru |
| POST | `/spaces/{spaceId}/children/{childId}/account` | Aktifkan akun kelolaan | Diaktifkan, `proof` dibuang |
| DELETE | `/spaces/{spaceId}/children/{childId}/account` | Nonaktifkan login anak | Baru |
| PUT | `/spaces/{spaceId}/children/{childId}/account/pin` | Atur ulang PIN | Baru |
| PUT | `/spaces/{spaceId}/children/{childId}/guardians/{memberId}` | Verifikasi wali | Diaktifkan, `proof` diganti `confirmed` |
| DELETE | `/spaces/{spaceId}/children/{childId}/guardians/{memberId}` | Akhiri status wali | Diaktifkan |
| POST | `/auth/child` | Masuk dengan username dan PIN | Diaktifkan |
| PUT | `/me/pin` | Ganti PIN sendiri | Baru |

`POST .../claim` tetap hanya di kontrak dan tidak diaktifkan (D-36). Akun kelolaan juga menambah `accountKind` dan `pinChangeRequired` pada `GET /me`. DTO pengelolaan (`ChildProfile`) memuat bidang wali hanya untuk pelihat yang berhak. Tidak ada DTO publik untuk anak karena anggota biasa tidak boleh mengetahui profil anak (D-16 dan D-34).

| Pemeriksaan | Hasil |
|---|---|
| `apps/api/tests/sprint05.mjs` mode rollback | 11 lulus, 2 dilewati (konkurensi) |
| `RK_TEST_COMMIT=1` pada `rk05_integration_dev` | 13/13 lulus, termasuk dua wali mengaktifkan anak sama serentak (201 dan 409, satu akun, satu ruang pribadi, satu profil), dua penonaktifan serentak (204 dan 404), tiga login PIN serentak, dua reset PIN serentak |
| `pnpm test` | 14 tes akar dan 20 API lulus |
| `pnpm typecheck` | Lulus |
| Kontrak | `docs/10/validate.py` lulus (148 jalur, 221 operasi, 192 skema, 2.035 contoh). Tipe diregenerasi dengan `openapi-typescript`. Explorer disinkronkan |

## Checkpoint C

Halaman baru: `/masuk/anak` (login username dan PIN), `/akun/pin` (ganti PIN, wajib saat PIN sementara), `/keluarga/{id}/anak` (daftar dan tambah profil anak) dan `/keluarga/{id}/anak/{childId}` (profil, wali, login anak, izin efektif). Tab **Anak** ada di navigasi keluarga dan disembunyikan untuk akun kelolaan. Menu akun anak menampilkan "Ganti PIN". `destination()` mengarahkan anak ke `/akun/pin` selama `pinChangeRequired`. Bagian "Akun mandiri" hanya berupa keterangan tanpa tombol (D-36). Verifikasi ulang memakai `useAction` yang sudah ada. Berkas baru: `children.tsx`, `child-login.tsx`, `child-pin.tsx` di `apps/web/app`. Skrip `scripts/child-e2e.mjs`.

| Pemeriksaan | Hasil |
|---|---|
| `scripts/child-e2e.mjs` | 5 langkah lulus di Chromium, Firefox dan WebKit: buat profil, wali (dialog verifikasi ulang tampil, ditutup Escape), PIN lemah ditolak dengan fokus pindah, aktivasi, login PIN salah dan benar, wajib ganti PIN, anak tidak melihat tab Anak, reset PIN oleh wali mengakhiri sesi anak (pengalihan ke `/masuk`), nonaktifkan login. Konsol bersih. Firefox melaporkan "Loading failed for the script" saat halaman sengaja ditinggalkan, jadi pola itu dikecualikan |
| Aksesibilitas (axe-core 4.14.1, Chromium) | 0 pelanggaran pada 5 layar × 6 ukuran (360, 768, 1440, reflow 320, zoom 200% emulasi, teks 200%) × 2 tema. Satu pelanggaran `listitem` ditemukan dan diperbaiki |
| Responsif | Tanpa gulir mendatar di 360, 768 dan 1440 di ketiga mesin |
| Tangkapan layar | 20 berkas `sprint05-*.jpg` di [screenshots](screenshots/): anak-kosong, anak-daftar, anak-detail, masuk-anak, pin-anak. Semua data fiktif |
| `pnpm typecheck`, `pnpm --filter @rk/web build` | Lulus. 26 rute termasuk empat rute baru |

Batas: verifikasi ulang di E2E disiapkan lewat pembaruan `reauth_at` di basis uji karena akun penyedia uji tidak punya kata sandi. Kata sandi sendiri sudah diuji di tes API. Tidak diuji dengan pembaca layar atau zoom asli browser.

## Checkpoint D · Integrasi dan regresi

Semua dijalankan di klaster dan Mailpit milik sesi (basis `rk05_integration_dev`, PostgreSQL 16.16, Node 24.20.0). Alamat uji unik per run, email dihapus per ID (6 email milik run).

| Pengujian | Hasil |
|---|---|
| `pnpm test` | 14 tes akar dan 20 API lulus |
| `pnpm typecheck` | Lulus. `pnpm --filter @rk/web build` lulus, `apps/api` dibangun dengan `tsc` |
| `node dist/database.js test` (skrip SQL) dan `node --test tests/*.mjs` mode rollback | 87 lulus, 0 gagal, 6 dilewati (4 konkurensi Sprint 03 dan 2 Sprint 05 yang butuh commit) |
| `RK_TEST_COMMIT=1` Sprint 03 + 04 + 05 | **59/59** lulus (36 + 10 + 13) |
| `pnpm smoke` | Lulus (setelah `db:seed` pada basis uji baru) |
| `pnpm smoke:proxy` | Lulus |
| `node scripts/e2e.mjs all` (akun dan keluarga, regresi Sprint 02–04) | **84/84** langkah, termasuk axe pada Chromium |
| `node scripts/child-e2e.mjs` | 5/5 langkah di masing-masing dari tiga peramban |
| `docs/10/validate.py` | Lulus. Tipe diregenerasi identik. Explorer sinkron dengan JSON. `database/tests/check.py` lulus |
| Peningkatan dari basis lama | `rk05_upgrade_dev` (legacy 004 → 007 → 008): sesi lama masih sah, tes hak 7/7 |
| Rahasia di log | PIN uji tidak ditemukan di log API, web, PostgreSQL maupun Mailpit |

Cakupan keamanan yang dibuktikan otomatis: Owner bukan wali dan Admin bukan wali ditolak mengelola akun anak (DB dan API); wali keluarga lain dan anggota biasa mendapat 404 (tanpa metadata); reset PIN oleh pihak tidak berwenang; lockout lima kegagalan (walau PIN benar), pembatas laju per username dan alamat dengan `Retry-After`; pesan gagal login identik; PIN lemah ditolak; hash scrypt tersimpan tanpa PIN; konkurensi (dua wali mengaktifkan serentak, dua penonaktifan, tiga login dan dua reset serentak) tanpa 500; rollback aktivasi dengan trigger yang sengaja gagal; ID anggota baru tidak mewarisi wali setelah dikeluarkan; usia 18 tahun sehari sebelum, tepat dan sesudah; tanggal lahir tidak diketahui; diary privat tidak terbaca wali, Owner dan Admin lewat `read_journal`; isolasi dua keluarga; sesi lama dan peran aplikasi tetap valid (migrasi 008).

## Checkpoint E · Hasil akhir

### Status modul (RK-01–33)

Kontrak v1.4.0: **221 operasi, 59 aktif** (sebelumnya 48 dari 215). Sprint 05 menambah 11.

| Modul | Aktif / kontrak | Status dan batas |
|---|---:|---|
| RK-01 · Autentikasi | 23 / 23 | Sebagian. Login PIN anak dan ganti PIN teruji. Google dan Apple resmi, email keluar dan akun mandiri hasil konversi belum |
| RK-02 · Profil | 9 / 10 | Sebagian. Profil anak, akun kelolaan dan kembali ke tanpa login aktif. Klaim dan konversi ke mandiri **tidak aktif** (D-36) |
| RK-03 · Keluarga | 10 / 10 | Implemented dan Tested (Sprint 04, diterima). Regresi Sprint 05 lulus |
| RK-04 · Pindah ruang | 4 / 4 | Sebagian. U-04 perlu kas dan agenda |
| RK-05 · Undangan QR | 7 / 7 | Implemented dan Tested (Sprint 04, diterima) |
| RK-06 · Hak akses | 6 / 6 | Sebagian. Wali dan U-01 teruji (diary di PostgreSQL). U-09 butuh uang jajan (RK-17) |
| RK-07–RK-33 | 0 | Belum aktif, tidak berubah |

**2 dari 33 modul memenuhi seluruh kriteria penerimaan berdasarkan bukti: RK-03 dan RK-05.** Sprint 05 tidak menambah jumlah ini karena RK-01, RK-02 dan RK-06 masih memiliki kriteria yang bergantung pada keputusan D-36, pengujian eksternal atau modul lain.

### Perubahan Permission Matrix

Ditambahkan di [aturan dan hak akses](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md#adendum-sprint-05--30-desember-2026) sesuai implementasi.

### Keputusan teknis baru

D-34 (verifikasi wali operasional), D-35 (akun kelolaan dan PIN, termasuk penolakan PIN lemah), D-38 (pembatasan akun kelolaan di server) diterapkan. D-36 dan D-37 menunggu Product Owner. Lihat [keputusan](DECISIONS.md#keputusan-teknis-sprint-05--30-desember-2026).

**Konflik dokumen yang dicatat.** (1) Kontrak awal melarang penunjukan wali oleh diri sendiri bagi Owner dan Admin, D-32 hanya menyebut Admin. Diterapkan D-32. (2) Kontrak awal memuat `proof` bebas pada verifikasi wali dan aktivasi. Diganti `confirmed` dan dihapus karena bentuk bukti belum ditentukan. (3) Kontrak awal mewajibkan `bornOn`. Dibuat opsional agar tanggal lahir tidak dikarang. (4) D-04 menulis "wali mengajukan profil, Owner atau Admin menyetujui" sedangkan kontrak membatasi pembuat ke Owner atau Admin. Diterapkan kontrak.

### Technical debt

- Tes migrasi dengan pemilik bukan superuser dan verifikasi least privilege mendekati produksi (tetap di BACKLOG).
- Lockout per username dapat dipakai untuk menunda login anak 15 menit (DoS terarah). Dibatasi pembatas laju alamat, wali dapat membuka kunci dengan reset PIN. Tinjau sebelum produksi.
- Pembatas laju dalam memori per proses. Pembatas terdistribusi diperlukan untuk multiproses.
- Riwayat (audit) peristiwa wali dan akun anak tersimpan di `audit_log` tetapi belum ditampilkan di layar Riwayat (BR-17).
- Anak dewasa dengan akun kelolaan yang lupa PIN belum punya jalur pemulihan (D-36).
- Draf formulir anak (S04-11) belum dipakai pada formulir baru ini. Daftar anak dan anggota diambil penuh di web.
- `sets_age` (D-12) dan batas usia tampilan (D-37) belum berfungsi.

### Pengujian yang belum dijalankan

Google atau Apple resmi, email keluar, HTTPS produksi (cookie `__Host-`), perangkat fisik dan browser ponsel asli, pembaca layar, zoom asli browser, pengelola kata sandi untuk PIN, audit keamanan independen, uji beban, migrasi dengan pemilik non-superuser, GitHub Actions (workflow `verify.yml` belum diperbarui untuk `child-e2e.mjs`). Verifikasi ulang di E2E anak disiapkan lewat pembaruan `reauth_at` di basis uji. Pembatasan PIN lemah memakai aturan yang disarankan, belum disetujui Product Owner.

### Panduan mencoba secara lokal

1. Terapkan migrasi dan role: `pnpm db:migrate`, lalu `pnpm db:runtime` (wajib setelah migrasi 008 karena `family_action` diganti), lalu `pnpm db:seed`.
2. Jalankan API dan web seperti Sprint 04 (`RK_OAUTH_MODE=mock`). Masuk dengan dua akun penyedia uji.
3. Di keluarga inti buka tab **Anak**, tambah profil, lalu di **Kelola** tunjuk wali (centang pengakuan, verifikasi ulang bila diminta).
4. Sebagai wali sah, aktifkan akun kelolaan dengan username dan PIN (6–12 angka, tidak berurutan atau berulang).
5. Di jendela lain buka `/masuk/anak`, masuk, lalu ganti PIN pada `/akun/pin`.
6. Coba atur ulang PIN dan nonaktifkan login dari halaman anak. Sesi anak berakhir pada permintaan berikutnya.
7. Pengujian: `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm db:test`, `RK_TEST_COMMIT=1 node --test --test-concurrency=1 apps/api/tests/sprint03.mjs apps/api/tests/sprint04.mjs apps/api/tests/sprint05.mjs` (basis `*_integration_dev`), `pnpm smoke`, `pnpm smoke:proxy`, `pnpm e2e all` dan `node scripts/child-e2e.mjs <chromium|firefox|webkit>`.

### Berkas dibuat atau diubah

Database: `database/migrations/008-child-accounts.sql`. API: `apps/api/src/children.controller.ts`, `app.module.ts`, `database.ts`, `runtime-role.ts`, `auth/sessions.ts`. Tes API: `tests/privileges.mjs`, `children-db.mjs`, `sprint05.mjs`, `children.test.ts`, `database.test.ts`. Web: `apps/web/app/children.tsx`, `child-login.tsx`, `child-pin.tsx`, `masuk/anak/page.tsx`, `akun/pin/page.tsx`, `keluarga/[fid]/anak/**`, `family.tsx`, `session.ts`, `shell.tsx`, `protected.tsx`, `credentials.tsx`, `akun/page.tsx`, `globals.css`, `next.config.mjs`. Skrip dan tes akar: `scripts/child-e2e.mjs`, `scripts/family-e2e.mjs`, `tests/starter.test.mjs`. Kontrak: `docs/10/openapi.json`, `openapi.yaml`, `Explorer.html`, `hasil.txt`, `packages/contracts/api.generated.ts`. Dokumen: SPRINT-04, SPRINT-05, PROGRESS, BACKLOG, ROADMAP, CHANGELOG, DECISIONS, README, `docs/05`, `docs/09`, `docs/10/README.md`. 20 tangkapan layar `sprint05-*.jpg` di `docs/12-development/screenshots/`.

### Resource pengujian

Folder `/tmp/rk04.j4UCTdSC` (milik sesi pengujian RumahKita), klaster PostgreSQL port 55484 (basis `rk04_*`, `rk05_integration_dev`, `rk05_upgrade_dev`), Mailpit 11084/18084, API 3001 dan web 3000 milik sesi. Tidak ada tindakan destruktif tak sengaja. Tidak ada inbox, database atau berkas pengguna yang disentuh.


## Finalisasi · 1 Januari 2027

Product Owner menerima implementasi dan pengujian Sprint 05, dengan status **Partially Accepted** (D-34 sampai D-37, adendum di [keputusan](DECISIONS.md#adendum-keputusan-product-owner--finalisasi-sprint-05)). Migrasi terakhir **009**. Checkpoint A (analisis) hingga E (dokumen) selesai.

### Mekanisme verifikasi wali (S05-02)

Tahap: pengakuan (`confirmed`, pernyataan operasional), pengajuan (`pending`), persetujuan (`verified`). Owner atau Admin dengan verifikasi ulang mengajukan, juga untuk dirinya. Persetujuan harus oleh Owner atau Admin lain yang bukan pengaju dan bukan calon wali, dan constraint `guardians_two_party` menolak sebaliknya walau fungsi dilewati. Pengajuan tidak memberi wewenang (aktivasi akun, reset PIN, tanggal lahir tetap ditolak). Dampak data: migrasi 009 mengembalikan baris yang disetujui calonnya sendiri ke status menunggu (21 dari 43 baris basis uji). Dampak API: `PUT .../guardians/{memberId}` memakai `step`. Frontend menampilkan status menunggu dan tombol Setujui hanya bila server menyatakan `canApprove`. **Keluarga dengan satu pengelola tidak dapat memperoleh wali sah** dan tidak ada jalan pintas. Usulan D-39 menunggu keputusan.

### Perlindungan diary setelah reset PIN (S05-05, S05-09)

Diuji dengan sesi anak, bukan hanya sesi wali. Hasil: wali, Owner dan Admin tidak membaca diary lewat peran (`read_journal` mengembalikan 0). Namun wali yang mereset PIN menentukan PIN baru dan dapat login lewat `POST /auth/child`, menghasilkan sesi profil anak, dan `read_journal` sebagai profil itu mengembalikan diary (tes `KETERBATASAN DIKETAHUI`, database dan API). **Kredensial saja tidak melindungi diary. Privasi ini tidak diklaim terpenuhi.** Teks antarmuka dan kontrak yang berkata sebaliknya sudah dihapus dan diganti peringatan. Usulan arsitektur D-40 (kunci diary terpisah dari kredensial login) menunggu persetujuan dan wajib diputuskan sebelum fitur diary Sprint 06. Tidak ada modul diary yang diimplementasikan.

### Klaim profil dan konversi akun (S05-13) · DIREVISI 2 Januari 2027

> **Direvisi.** Konversi yang diuraikan di bawah ditemukan dapat dipakai wali yang mereset PIN untuk mengambil alih akun anak, sehingga **diblokir** (D-44) dan tidak dihitung aktif. Uraian dipertahankan sebagai riwayat mekanisme.

Aktif: akun kelolaan menjadi mandiri. Anak yang masuk dengan PIN mengisi email, kata sandi 15–128 karakter dan PIN saat ini (verifikasi ulang). Kode 6 angka dikirim ke email. Usia 0–12 dan tanggal lahir tidak diketahui ditolak. 13–17: setelah kode benar menunggu persetujuan wali sah (verifikasi ulang). 18 ke atas: selesai setelah kode. Penyelesaian atomik: email menjadi identitas masuk, `managed=false`, identitas PIN dihapus, semua sesi dicabut, ID profil, ruang pribadi (satu), keanggotaan dan baris wali tetap, wali hanya melihat profil dan tidak dapat mengatur ulang kredensial. Email yang sudah terdaftar tidak digabung dan dijawab sama tanpa mengirim apa pun. Satu permintaan menunggu per akun (yang baru menggantikan). Email tertunda disimpan sebagai `pending:<email>` sehingga pendaftaran biasa tidak dapat mengubah profil atau kata sandinya. Konversi serentak dan kode sekali pakai diuji. Tidak diaktifkan: klaim profil tanpa login (D-41), OAuth untuk konversi, pemulihan anak dewasa (D-42), dan konversi otomatis karena ulang tahun tidak ada.

### Endpoint dan kontrak

Kontrak v1.5.0 (direvisi v1.6.0: konversi tidak dihitung aktif, **59 dari 224**). Baru: `POST /me/conversion`, `POST /me/conversion/verify`, `PUT /spaces/{spaceId}/children/{childId}/conversion`. Berubah: `PUT .../guardians/{memberId}` (`step`), `ChildGuardian`, `ageCategory`, `layout`, `GET /me` (`ageCategory`, `conversionStatus`). Migrasi baru: 009.

### Status modul

| Modul | Aktif / kontrak | Status |
|---|---:|---|
| RK-01 · Autentikasi | 25 / 25 | Sebagian. Penyedia resmi dan email keluar belum diuji, OAuth konversi Deferred |
| RK-02 · Profil | 10 / 11 | Sebagian. Klaim tanpa login tidak aktif (D-41) |
| RK-03 · Keluarga | 10 / 10 | Selesai (Sprint 04) |
| RK-04 · Pindah ruang | 4 / 4 | Sebagian (U-04 butuh kas dan agenda) |
| RK-05 · Undangan QR | 7 / 7 | Selesai (Sprint 04) |
| RK-06 · Hak akses | 6 / 6 | Sebagian. Wali satu pengelola (D-39), U-09 butuh RK-17 |
| RK-07–RK-33 | 0 | Belum aktif |

**2 dari 33 modul** memenuhi seluruh kriteria penerimaan (RK-03, RK-05).

### Pengujian finalisasi

| Pengujian | Hasil |
|---|---|
| `apps/api/tests/privileges.mjs` | 7/7 di basis baru (001–009), basis peningkatan dan basis berdata |
| `children-db.mjs` | 25/25 (wali dua pihak, constraint, konversi, rollback, batas usia, tampilan, tebak PIN, keterbatasan reset). Berulang tanpa gagal |
| `sprint05.mjs` | 15 lulus mode rollback, **18/18 mode commit** (termasuk konversi serentak dan kode sekali pakai) |
| Regresi SQL dan `tests/*.mjs` berurutan | 100 lulus, 0 gagal, 7 dilewati (konkurensi butuh mode commit) |
| Mode commit Sprint 03 + 04 + 05 | **64/64** |
| `pnpm test`, `pnpm typecheck` | 14 + 20 lulus, tanpa galat |
| `pnpm smoke`, `pnpm smoke:proxy` | Lulus |
| `node scripts/e2e.mjs all` | **84/84** |
| `node scripts/child-e2e.mjs` | 4 langkah di Chromium, Firefox dan WebKit: dua orang tua (Owner dan Admin), pengajuan dan persetujuan wali, aktivasi, PIN, reset, konversi dengan kode email dan persetujuan wali, masuk dengan email |
| axe-core | 0 pelanggaran, 7 layar × 6 ukuran × 2 tema. 28 tangkapan layar `sprint05-*.jpg` |
| Kontrak | `validate.py` lulus (151 jalur, 224 operasi, 196 skema, 2.065 contoh), tipe diregenerasi, Explorer sinkron |
| PIN dan kata sandi uji di log API, web, PostgreSQL, Mailpit | Tidak ditemukan |

Catatan pengujian: file tes yang memakai DDL (trigger gagal sengaja) menahan kunci tabel sampai transaksi berakhir, sehingga `db:test` kini dijalankan berurutan (`--test-concurrency=1`). Kredensial uji di E2E disiapkan lewat `reauth_at` di basis uji karena akun penyedia uji tidak punya kata sandi.

### Technical debt (tambahan)

- Pembatas laju terdistribusi sebelum produksi. Mitigasi penguncian akun terarah. Pengujian brute force berkelanjutan dan pengujian keamanan reset PIN yang lebih luas.
- Pembatasan usia untuk membuat keluarga bagi akun mandiri berusia di bawah 18 belum ada (perilaku sejak Sprint 04).
- Anak dewasa berakun kelolaan yang lupa PIN tanpa email: belum ada pemulihan (D-42).
- Riwayat peristiwa wali dan konversi tersimpan di `audit_log` tetapi belum tampil di layar Riwayat.
- Konversi lewat OAuth, GitHub Actions untuk `child-e2e.mjs`, migrasi dengan pemilik bukan superuser.

### Keputusan yang masih membutuhkan persetujuan

D-39 (verifikasi wali satu pengelola), D-40 (pemisahan kunci diary, wajib sebelum Sprint 06), D-41 (bukti kepemilikan klaim profil), D-42 (pemulihan anak dewasa), serta penegasan bahwa D-35 (penolakan PIN lemah) dan D-34 (aturan dua pihak sebagai tafsiran kebijakan) sesuai maksud Anda. Persyaratan hukum, persetujuan anak dan orang tua sebelum produksi tetap perlu ditinjau.

### Berkas tambahan (finalisasi)

`database/migrations/009-guardian-approval-conversion.sql`, `apps/api/src/children.controller.ts`, `database.ts`, `runtime-role.ts`, `apps/api/package.json`, tes `children-db.mjs`, `sprint05.mjs`, `privileges.mjs`, `database.test.ts`, `apps/web/app/children.tsx`, `child-pin.tsx`, `next.config.mjs`, `scripts/child-e2e.mjs`, `tests/starter.test.mjs`, kontrak `docs/10/*`, `packages/contracts/api.generated.ts`, dokumen `05`, `09`, `10/README`, `DECISIONS`, `SPRINT-05`, `PROGRESS`, `BACKLOG`, `ROADMAP`, `CHANGELOG`, `README`, 28 tangkapan layar.

### Resource dan disk

Folder `/tmp/rk04.j4UCTdSC` (milik sesi) dan klaster PostgreSQL 55484 dengan basis `rk04_*`, `rk05_integration_dev`, `rk05_upgrade_dev`, `rk05_fresh_dev` dihentikan setelah pengujian atau tetap utuh untuk dilanjutkan. Disk bebas 1,4 GiB sebelum dan sesudah. Tidak ada tindakan destruktif. Email uji dihapus per ID milik run.


## Penutupan keamanan · 2 Januari 2027

Keputusan Product Owner D-34 sampai D-44 diterapkan ([adendum](DECISIONS.md#adendum-keputusan-product-owner--penutupan-keamanan-sprint-05-2-januari-2027)). Migrasi terakhir **010** (`010-declarative-guardian-adult-managers.sql`), migrasi 001–009 tidak diubah. Checkpoint A (keputusan dan threat model), B (koreksi permission), C (PoC Vault dan antarmuka), D (tes) dan E (dokumen) selesai.

### Status keputusan

| Keputusan | Status |
|---|---|
| D-34, D-35 | Accepted. Utang teknis PIN dipertahankan |
| D-36 | Partially Accepted. Konversi diblokir (D-44). Google, Apple, klaim profil dan pemulihan dewasa Deferred |
| D-37, D-38 | Accepted, diimplementasikan |
| D-39 | Accepted dengan penyesuaian, diimplementasikan (wali deklaratif) |
| D-40 | Accepted sebagai kebijakan. ADR, threat model dan PoC tersedia. Implementasi = gate pertama Sprint 06 |
| D-41 | Deferred (account lifecycle), endpoint tidak aktif |
| D-42 | Partially Accepted. Wewenang reset wali berakhir pada 18 tahun (teruji). Pemulihan Deferred |
| D-43, D-44 | Accepted, diimplementasikan |

### Wali deklaratif (D-39)

Status wali kini: pengajuan, deklaratif, terverifikasi internal, dicabut. Deklarasi (`PUT .../guardians/{memberId}` dengan `step=declare` dan `responsibility=true`) hanya untuk Owner yang satu-satunya pengelola keluarga inti dan tidak pernah punya pengelola lain, untuk dirinya, dengan verifikasi ulang, pernyataan tanggung jawab, audit `guardian.declare` dan tanpa wali atau pengajuan lain untuk anak itu. Constraint `guardians_basis_shape` memastikan baris deklaratif hanya milik pencetusnya di keluarga inti dan tanpa penyetuju. Wewenang: profil, aktivasi dan reset PIN selama anak di bawah 18. Tidak ada: diary, Vault, klaim, konversi, persetujuan konversi dan kenaikan otomatis ke terverifikasi. Penghapusan atau penurunan pengelola lain **tidak** membuka jalur karena peran Owner atau Admin yang pernah ada dan jejak ganti peran atau alih Owner membuat keluarga itu tidak lagi memenuhi syarat (`rk.single_manager`). Tes: 3 tes database (deklarasi, bypass dengan mengeluarkan, menurunkan, keluarga besar, konflik) dan 1 tes API.

### Hasil tes pengambilalihan akun

- Wali mereset PIN dan masuk sebagai anak: sesi anak **terbentuk** (batas yang didokumentasikan, D-40).
- Dengan sesi itu, mengajukan konversi dengan email wali: `blocked` di database dan `403 CONVERSION_BLOCKED` di API. Verifikasi kode dan keputusan persetujuan wali: sama. Anak dewasa pun diblokir. Akun tetap kelolaan, satu profil, satu ruang pribadi.
- Wali deklaratif tidak dapat menyetujui konversi walau gerbang dibuka (tes dalam transaksi uji).
- Reset PIN anak yang sudah 18: ditolak. Bergabung kembali dengan ID baru tidak mewarisi wali.
- Diary: tidak ada rute (`/diary`, `/journals`, `/mood`, `/reflections`, `/me/vault` memberi 404), aplikasi tidak punya EXECUTE pada `read_journal`, `read_reflection` dan tidak ada operasi RK-08, 09 atau 14 yang aktif.

### Threat model, key management dan PoC (D-40)

Dokumen: [ADR-001](ADR-001-DIARY-VAULT.md) (hierarki kunci: rahasia Vault, Argon2id, DEK acak, AES-256-GCM dengan AAD terikat profil, entri dan versi, kunci pemulihan opsional milik pengguna, VK sesi di memori klien, pencabutan, kontrak keamanan Sprint 06) dan [threat model](THREAT-MODEL-DIARY-VAULT.md) (10 ancaman, batas yang tidak dijanjikan). PoC: `apps/api/src/vault-poc.ts` dan `apps/api/tests/vault-poc.test.ts`, 8/8 lulus, data fiktif dan hanya `node:crypto`. Membuktikan: entri tidak terbaca dengan PIN, token, sesi tanpa VK atau DEK tebakan, wali yang mereset PIN tidak membuka entri, catatan Vault tidak berubah oleh reset PIN, Vault baru tidak membuka entri lama dan pembuatan Vault ditolak bila sudah ada, kunci pemulihan terpisah dari pemulihan login, penggantian rahasia menaikkan versi pembungkus dan mempertahankan DEK, sesi Vault tertutup oleh kedaluwarsa, penguncian dan pencabutan akun, pekerja latar tidak memegang apa pun. **PoC bukan implementasi produksi dan bukan bukti keamanan produksi.**

Dampak AI Reflection: refleksi hanya dengan persetujuan, Vault terbuka dan VK sah. Pekerja latar tidak memegang DEK atau VK. Antrian hanya berisi ID. Jika Vault terkunci refleksi menunggu. Hasil refleksi dienkripsi dengan DEK yang sama. Diary dan data turunannya tidak menjadi sumber rekomendasi keluarga.

### Pembatasan di bawah 18 tahun (D-43)

Backend: `family_action` menolak `create` dan semua tindakan pengelola bagi pelaku belum dewasa atau tanggal lahir tidak diketahui, `role=admin` hanya untuk anggota dewasa, `child_action` dan `child_list` memerlukan pelaku dewasa dan trigger `members_adult_manager` menolak peran Owner atau Admin di keluarga untuk profil belum dewasa. Yang tetap: bergabung, melihat, draf, keluar, alih Owner dan tutup akun. **Dampak data lama:** diperiksa pada basis uji sesi, 67 pengelola aktif dan 0 yang belum dewasa, jadi tidak ada data yang berubah. Pada basis nyata, pengelola yang ternyata belum dewasa tidak diubah otomatis dan hanya kehilangan tindakan pengelola. Fixture dua skrip SQL (`postgres.sql`, `space-access.sql`) memakai Owner tanpa tanggal lahir dan dikoreksi karena melanggar aturan baru.

### Migrasi dan perubahan API

Migrasi 010: kolom `guardians.basis`, constraint `guardians_basis_shape`, fungsi `single_manager`, `guardian_level`, `conversion_enabled` (gerbang tertutup), `require_adult_manager` (trigger), penggantian `family_action`, `child_list`, `child_view`, `child_action`, `conversion_request` dan `conversion_verify`. Tidak ada tabel baru dan tidak ada fungsi baru yang dapat dipanggil aplikasi. Kontrak v1.6.0: `step=declare` dan `responsibility`, `ChildGuardian.status=declarative`, `ChildProfile.canDeclare`, tiga operasi konversi tetap ada tetapi tidak aktif dan menjawab `403 CONVERSION_BLOCKED`, serta dikeluarkan dari proxy dan antarmuka. **59 dari 224 operasi aktif.**

### Status modul

| Modul | Aktif / kontrak | Status |
|---|---:|---|
| RK-01 · Autentikasi | 23 / 25 | Sebagian. Konversi diblokir. Penyedia resmi dan email keluar belum diuji |
| RK-02 · Profil | 9 / 11 | Sebagian. Konversi dan klaim tidak aktif |
| RK-03 · Keluarga | 10 / 10 | Selesai (Sprint 04) |
| RK-04 · Pindah ruang | 4 / 4 | Sebagian |
| RK-05 · Undangan QR | 7 / 7 | Selesai (Sprint 04) |
| RK-06 · Hak akses | 6 / 6 | Sebagian (U-09 butuh RK-17, penyelesaian sengketa Deferred) |
| RK-07–RK-33 | 0 | Belum aktif |

**2 dari 33 modul** memenuhi seluruh kriteria penerimaan (RK-03, RK-05).

### Hasil pengujian

| Pengujian | Hasil |
|---|---|
| `privileges.mjs` | 8/8 di basis baru (001–010), basis peningkatan dan basis berdata. Termasuk diary tidak aktif dan fungsi baru tanpa EXECUTE |
| `children-db.mjs` | 29/29 (wali dua pihak, deklaratif, bypass, di bawah 18, konversi dengan gerbang dibuka sementara, rollback, batas usia 12/13, 17/18, 59/60, tampilan, tebak PIN, keterbatasan reset) |
| `sprint05.mjs` | 18 lulus mode rollback (2 konkurensi dilewati). Mode commit: konversi dilewati karena gerbang hanya dapat dibuka dalam transaksi yang dibatalkan |
| `vault-poc.test.ts` | 8/8 |
| `pnpm test`, `pnpm typecheck` | 14 + 28 lulus, tanpa galat |
| SQL (`db:test`) dan `tests/*.mjs` berurutan | 108 lulus, 0 gagal, 6 dilewati |
| Mode commit Sprint 03 + 04 + 05 | 63 lulus, 0 gagal, 3 dilewati (konversi) |
| `smoke`, `smoke:proxy`, E2E akun dan keluarga | Lulus, 84/84 |
| `child-e2e.mjs` | 5/5 di Chromium, Firefox dan WebKit (Admin mengajukan, Owner menyetujui, aktivasi, reset, konversi ditahan, wali deklaratif) |
| axe-core | 0 pelanggaran, 8 layar × 6 ukuran × 2 tema. 32 tangkapan layar |
| Kontrak | `validate.py` lulus (224 operasi, 2.065 contoh), tipe diregenerasi, Explorer sinkron |
| PIN dan kata sandi uji di log | Tidak ditemukan |
| GitHub Actions | `child-e2e.mjs` ditambahkan ke workflow. **Belum dijalankan, tidak diklaim lulus** |

### Technical debt dan backlog

Pembatas laju terdistribusi, mitigasi lockout terarah, pengujian brute force dan reset PIN berkelanjutan, riwayat wali di layar Riwayat, migrasi dengan pemilik non-superuser, konversi OAuth, klaim profil, pemulihan dewasa, pengujian layanan eksternal, tinjauan hukum dan persetujuan anak sebelum produksi, audit keamanan independen. Lihat [BACKLOG](BACKLOG.md). Tambahan: keputusan metadata `mood` dan `local_day` teks biasa sebelum fitur mood.

### Status penerimaan

**ACCEPTED oleh Product Owner · 2 Januari 2027.** Scope yang diperbarui, semua fitur akun anak yang aktif aman sesuai scope, risiko pengambilalihan melalui reset PIN dan konversi sudah ditangani (konversi diblokir, diary tidak aktif), threat model, ADR dan PoC D-40 tersedia dan hal yang di luar scope Deferred. 

**Syarat yang tercatat:**
- Perlindungan diary setelah reset PIN **belum terpenuhi** sampai Diary Vault terimplementasi dan teruji sebagai gate pertama Sprint 06.
- Konversi tetap tertutup (`conversion_enabled=false`). Jangan mengaktifkan hanya karena pengujian mekanisme berhasil.
- Persetujuan desain Diary Vault bukan bukti keamanan produksi.
- Jangan menghitung fitur yang diblokir atau ditunda sebagai fitur aktif.
- Klaim profil, konversi akun dan pemulihan akun dewasa tetap di backlog account lifecycle, bukan Implemented dan bukan Tested.

### Berkas (penutupan keamanan)

Baru: `database/migrations/010-declarative-guardian-adult-managers.sql`, `apps/api/src/vault-poc.ts`, `apps/api/tests/vault-poc.test.ts`, `docs/12-development/ADR-001-DIARY-VAULT.md`, `docs/12-development/THREAT-MODEL-DIARY-VAULT.md`. Diubah: `apps/api/src/children.controller.ts`, `database.ts`, `apps/api/tests/children-db.mjs`, `sprint05.mjs`, `privileges.mjs`, `database.test.ts`, `database/tests/postgres.sql`, `space-access.sql`, `apps/web/app/children.tsx`, `child-pin.tsx`, `child-login.tsx`, `next.config.mjs`, `scripts/child-e2e.mjs`, `.github/workflows/verify.yml`, `docs/10/openapi.json`, `openapi.yaml`, `Explorer.html`, `hasil.txt`, `packages/contracts/api.generated.ts`, dokumen `05`, `09`, `10/README`, `DECISIONS`, `SPRINT-05`, `PROGRESS`, `BACKLOG`, `ROADMAP`, `CHANGELOG`, `README` dan tangkapan layar `sprint05-*.jpg`.

### Resource dan disk

Folder `/tmp/rk04.j4UCTdSC` dan klaster PostgreSQL 55484 milik sesi pengujian, basis `rk05_*`. Disk bebas 1,4–1,9 GiB selama pekerjaan. Tidak ada tindakan destruktif. Email uji dihapus per ID. Satu kesalahan prosedur dicatat: catatan migrasi 010 di dua basis uji sesi dihapus sementara lalu dikembalikan setelah fungsi yang dikoreksi diterapkan ulang, dan berkas 010 diverifikasi pada basis baru (`rk05_fresh_dev` dari 009).
