# RumahKita · Progres dan laporan audit

## Sprint 07 · Agenda dan Kalender

Product Owner menerima Sprint 06 berdasarkan implementasi dan pengujian lokal. Sprint 07 dimulai dari migrasi 018 dan OpenAPI 1.10.0. Checkpoint A mengerjakan RK-10–12 dan uji perpindahan ruang RK-04. D-44 dan D-45 tetap berlaku.

**Checkpoint A lulus.** Migrasi 019–020 diterapkan di `rk07_agenda_integration_dev`. Tes HTTP Agenda lulus 6 hasil termasuk isolasi ruang, revisi serentak, DST, pengecualian, pencabutan akses, peran runtime dan deduplikasi pengingat. OpenAPI 1.11.0 lulus validasi. Berkas utama `agenda.controller.ts` dan migrasi 019–020. **Checkpoint B** sudah terintegrasi pada `/agenda` dan `/notifikasi`; verifikasi browser dan tangkapan layar berjalan. Konfigurasi uji ada di `/tmp/rk07.gZ6UQFYq/env`.

## Sprint 06 · Pemulihan sesi · 30 Desember 2026

**Checkpoint A diterima dalam scope lokal akun mandiri. Checkpoint B–F lulus lokal dan siap ditinjau Product Owner.** Log historis `all14` memuat 28/28 regresi di setiap mesin Chromium, Firefox dan WebKit. Saat resume, migrasi 015–018 menambahkan draf terenkripsi, mood privat, sharing dengan verifikasi fingerprint D-46 dan refleksi mock lokal. Migrasi terakhir **018**. OpenAPI 1.10.0 memuat 158 jalur, 238 operasi dan 90 aktif. Resume menambah 21 operasi draf, penerima dan audience, diary bersama, mood serta consent dan hasil refleksi. [Daftar rute, kriteria, bukti, tangkapan layar dan berkas](SPRINT-06.md).

Verifikasi akhir lulus 42 tes dasar, typecheck, build, smoke, pemulihan proxy, generator dan validator kontrak. PostgreSQL 16.16 lulus 110 pada rollback dan 55 pada commit. Enam khusus commit dan tiga khusus rollback dijalankan pada mode masing-masing. Diary, sharing, mood, refleksi dan Vault lulus di Chromium, Firefox serta WebKit. Axe nol temuan pada 42 kombinasi yang diperiksa. Regresi anak 15/15. Regresi umum 28/28 tiap browser dengan pengulangan khusus Firefox setelah peringatan pemuatan skrip. Pembatasan perangkat, XSS, metadata dan salinan penerima tercatat di [threat model](THREAT-MODEL-DIARY-VAULT.md).

Pengujian resume memakai basis fiktif `rk06_resume_integration_dev` pada klaster PostgreSQL uji port 55596. Konfigurasi sesi ada di `/tmp/rk06-resume.bFBR7Q8j/env`. Web 3200, API 3206, Mailpit 12006/19006. PostgreSQL dan binari Mailpit serta Playwright dipakai kembali dari sesi sebelumnya. Suite rollback dan commit dijalankan berurutan. D-44 dan D-45 tetap berlaku. Product Owner menerima Sprint 06 dan mengotorisasi Sprint 07.

## Sprint 06 · Security closure Checkpoint A

**A1 dan A2 diterima Product Owner. Security gate Checkpoint A lulus lokal untuk akun mandiri.** Profile Only tanpa login dan enrollment Managed Account Deferred. Uji penolakan akses tidak membuktikan adanya enrollment anak. [Keputusan](DECISIONS.md) · [ADR](ADR-001-DIARY-VAULT.md) · [Ancaman](THREAT-MODEL-DIARY-VAULT.md).

Migrasi 013 mengganti jalur 012 dengan challenge sekali pakai dan verifikasi ECDSA P-256. Rute POST /me/vault, /create, /open, /check serta DELETE /me/vault dipertahankan. Uji HTTP menggunakan fixture terpisah dari aplikasi produk. Enkripsi di klien, penyimpanan ciphertext PostgreSQL, pembacaan terikat sesi dan dekripsi pemilik lulus. Penolakan terbukti untuk sesi login tanpa bukti, refresh, replay, challenge kedaluwarsa, penggantian pembungkus tanpa tanda tangan sah, kunci lain, pemindahan ke profil, ID, revisi atau versi lain dan manipulasi ciphertext. Login recovery mencabut sesi dan tetap membutuhkan rahasia Vault. Reset PIN menghasilkan sesi anak tanpa akses Vault. Fungsi lama tidak mengembalikan isi.

Log PostgreSQL sesi A2 mencatat 40P01. Registrasi memegang identities dan meminta RowExclusiveLock pada members. Tes children-db.mjs memegang members dan memasang trigger rk05_fail_pin dengan ShareRowExclusiveLock pada identities. Katalog memetakan 16428 ke identities dan 16483 ke members. Penyebabnya konflik DDL pengujian lintas proses di basis bersama. Tes rollback memakai --test-concurrency=1. Jalankan suite commit setelah suite rollback selesai atau di basis berbeda. Uji dua registrasi nyata serentak tanpa trigger lulus. Tidak ada bukti siklus antardua registrasi produk.

Enam kasus khusus commit dilewati dalam rollback karena memerlukan koneksi terpisah. Uji commit membuktikan dua reset, callback, penautan, refresh, aktivasi anak serta login dan reset PIN paralel. Tiga kasus konversi khusus rollback sengaja dilewati saat commit agar D-44 tetap aktif. Hasil ini relevan untuk isolasi sesi, revokasi dan perlindungan akun kelolaan.

Regresi A lulus 14 tes akar, 28 API, typecheck, build, smoke, proxy, regenerasi kontrak dan validator. Database 109 lulus, enam dilewati dalam rollback dan enam lulus dalam commit. Uji HTTP commit dan rollback berhasil. Web Crypto dan Argon2id di Chromium, Firefox dan WebKit lulus. Penanda fiktif tidak ditemukan di log lokal, permintaan, respons dan penyimpanan yang diperiksa. Kesimpulan terbatas pada jalur yang diuji. Checkpoint B dimulai setelah gate A untuk akun mandiri lulus.

## Sprint 06 · Checkpoint B · Personal Diary

**Implementasi lokal untuk akun mandiri.** Migrasi 014 dan halaman /diary. Penulis membuat Vault dengan verifikasi ulang, membuka dengan frasa, menyimpan, mengunci, membuka kembali, mencari, menyunting dan menghapus. Tanggal dan isi dienkripsi di klien. Skrip browser menguji alur pada 360, 768 dan 1440 piksel di Chromium, Firefox dan WebKit. Penanda tulisan fiktif dan frasa tidak ditemukan dalam permintaan, log lokal atau penyimpanan web yang diperiksa.

- GET dan POST /me/diaries, GET, PUT dan DELETE /me/diaries/{entryId} di bawah /api/v1. Setiap operasi meminta challenge baru dan tanda tangan terikat tindakan serta muatan. Tidak ada akses dengan sesi login saja. Database memeriksa cakupan penulis, versi kunci, akses aktif dan revisi. Pemilik lain mendapat 404. Konflik revisi menghasilkan 409.
- [HTTP dan fixture](../../apps/api/tests/vault-integration.mjs) lulus dalam transaksi nyata dan rollback. [Browser Vault](../../scripts/vault-e2e.mjs) dan [browser Diary](../../scripts/diary-e2e.mjs) lulus di tiga mesin. [Migrasi 013](../../database/migrations/013-vault-signatures.sql) dan [014](../../database/migrations/014-personal-diary.sql) diterapkan pada basis fiktif terisolasi. Role aplikasi hanya mendapat akses fungsi terdaftar. Pengujian PostgreSQL 16.16 memakai pemilik migrasi superuser dan role runtime terbatas.
- OpenAPI 1.9.0, 155 jalur, 229 operasi, 69 aktif, 205 skema dan 2.098 contoh. JSON, YAML, Explorer dan tipe konsisten. pnpm test 42 lulus. Typecheck, build, smoke, smoke:proxy, contracts dan validator lulus. db:test 109 hasil lulus, enam khusus commit dilewati. Uji enam kasus commit lulus pada migrasi 013. Pada percobaan commit, satu tes penolakan pembuatan dengan DTO tidak lengkap menghasilkan 400. Setelah penggunaan DTO valid, uji penolakan 403 lulus dalam rollback pada 013 dan 014.
- Pengujian lokal memakai kembali Playwright dan dependensi sebelumnya. @noble/hashes 2.0.1 ditambahkan terpisah dan diperiksa terhadap integritas lockfile. Kapasitas tersedia sekitar 1,6 GiB. Klaster uji dan Mailpit khusus sesi tanpa data nyata.
- Risiko tersisa. Pemegang sesi yang juga bisa melakukan verifikasi ulang dapat mendaftarkan Vault pertama untuk akun mandiri kosong. Rekaman A2 lama tanpa public key tidak bisa dipakai otomatis. Kunci yang sudah disalin, frasa lemah, XSS, perangkat atau distribusi klien yang dikuasai tetap berisiko. Kode pemulihan baru membatalkan pembungkus sebelumnya. Penghapusan lunak mempertahankan ciphertext. Daftar dimuat sekaligus, pencarian lokal. Teks belum disimpan hilang saat kunci. Draf terenkripsi, sharing, mood, AI dan audit keamanan produksi menunggu pekerjaan berikutnya. Sprint 07 belum dimulai.

Regresi akun anak dan wali lulus 15 langkah di tiga mesin. Setelah reset PIN, permintaan Vault dan daftar diary ditolak 403. Tes Firefox sempat memulai navigasi sebelum pengalihan selesai. Perbaikan menunggu ruang aktif yang sah dan memakai menu Ganti PIN. Firefox serta WebKit lulus dengan perubahan ini.

## Riwayat A2 sebelum perubahan arsitektur


### Sprint 06 · Checkpoint A2 · HTTP Diary Vault

**A1 diterima Product Owner. A2 terintegrasi dan diuji lokal untuk akun mandiri. Checkpoint A belum lulus secara menyeluruh.** Enrollment akun kelolaan tetap diblokir. Tidak ada rute baca atau tulis diary, mood atau refleksi aktif. Checkpoint B dan Sprint 07 belum dimulai.

Bukti A1 tetap berlaku bagi PoC. Pengujian regresi menyertakan tes tersebut melalui pnpm test. A2 memakai primitif bersama di [vault-crypto.ts](../../apps/api/src/vault-crypto.ts), [controller](../../apps/api/src/vault.controller.ts), SessionGuard dan dua fungsi terbatas di [migrasi 012](../../database/migrations/012-vault-gate.sql). Migrasi 001–011 dipertahankan. Database memeriksa sesi, penutupan akun dan status managed. Identitas sesi, profil dan akun berasal dari lookup server. Login aplikasi tidak mendapat hak tabel atau EXECUTE langsung pada pembaca lama maupun helper 011.

### Rute aktif

Semua jalur diawali `/api/v1`. Lihat [protokol, pembatasan dan keputusan transport](ADR-001-DIARY-VAULT.md) dan [ancaman](THREAT-MODEL-DIARY-VAULT.md). Rancangan controller A1 menggunakan POST untuk status meski komentarnya menyebut GET. Kontrak mesin sebelumnya belum memuat Vault. POST dipertahankan untuk menerbitkan tantangan sekali pakai.

| Operasi | Hasil |
|---|---|
| POST /me/vault | Keberadaan Vault, versi dan tantangan sesi. Tanpa isi dan kunci simetris. |
| POST /me/vault/create | Pembuatan sekali setelah verifikasi ulang. Dua permintaan serentak menghasilkan 201 dan 409. |
| POST /me/vault/open | Pembukaan, penggantian frasa atau pemulihan dengan kunci pemilik. Saat rewrap, semua sesi Vault dicabut. |
| POST /me/vault/check | Bukti baru wajib untuk memverifikasi pembungkus sesi. Hasil tidak dapat digunakan sebagai izin baca. |
| DELETE /me/vault | Kunci sesi pemanggil. |

### Security gate

| Skenario | Hasil dan batas |
|---|---|
| Wali memakai sesi sendiri | **Lulus lokal.** Identitas profil anak yang disisipkan ditolak 400. Wali tidak memperoleh isi lewat pembaca database. |
| Reset PIN dan login anak, termasuk penggantian PIN berikutnya | **Lulus untuk penolakan.** Login bisa terjadi. HTTP Vault ditolak 403 dan pembaca lama mengembalikan nol baris bagi akun kelolaan. Tes dengan fixture Vault terdahulu membuktikan pembungkus lama tetap sama dan sesi Vault dibersihkan setelah reset. |
| Enrollment awal akun kelolaan | **Blocked.** Wali dapat mengetahui PIN baru. Tidak ada bukti kepemilikan independen dari wali. Pembuatan, pembukaan dan konversi D-44 tetap ditutup. |
| Access token dan refresh token | **Lulus lokal untuk Vault yang sudah dibuat.** Token valid dan sesi setelah refresh tidak cukup untuk check tanpa VK yang benar. Tidak ada klaim perlindungan terhadap pencurian VK bersama sesi aktif. |
| Vault pengganti dan balapan pembuatan | **Lulus lokal.** Verifikasi ulang wajib, satu pemenang, tidak ada reset administratif. |
| Sesi pengguna lain, ciphertext berubah, substitusi AAD, replay | **Lulus pada sesi.** Penggunaan kembali amplop, tautan sesi yang salah, perubahan byte serta salinan pembungkus ke akun lain ditolak. AAD pada objek entri masih dibuktikan di tes primitif saja. |
| Lock, auto-lock dan logout | **Lulus lokal.** DELETE, manipulasi waktu kedaluwarsa di fixture, logout dan pencabutan saat reset login diuji. Pembungkus yang kedaluwarsa tidak diterima. |
| Rahasia keliru, penggantian dan recovery | **Lulus lokal.** Rahasia salah ditolak, batas laju 429, versi pembungkus naik dua kali, frasa lama ditolak dan recovery dengan kunci pemilik berhasil. Reset akun login mencabut akses. Rotasi DEK dan penerbitan ulang kunci pemulihan belum tersedia. |
| Log, respons, cache dan penyimpanan | **Terbatas.** Tidak ditemukan penanda frasa fiktif di URL, badan permintaan, respons, konsol dan log API, web, PostgreSQL serta Mailpit yang diuji. Respons no-store. Tes memeriksa frasa dan VK di penyimpanan web, cookie yang dapat dibaca skrip, URL Cache Storage serta daftar basis IndexedDB. Tidak mencakup seluruh isi cache, heap, dump, ekstensi atau cadangan. |
| Fungsi lama | **Lulus lokal.** Hak aplikasi ditolak. Bahkan untuk pemeriksaan pemilik skema, read_journal meniadakan content dan mood dan read_reflection menghasilkan NULL. Uji hak pada skema tetap berjalan. |
| Isi diary aplikasi dan perangkat | **Belum terbukti.** Rute konten tetap 404. Belum ada antarmuka Vault produk. E2E menggunakan Web Crypto melalui browser ke API sebenarnya. Server menangani rahasia sesaat di RAM sesuai pola ADR. Penguncian atau pencabutan tidak menghapus salinan di perangkat. Tidak ada klaim produksi. |

### Verifikasi dan lingkungan

- Lingkungan lokal menunjukkan 30 Desember 2026, sementara dokumen persetujuan D-40 bertanggal 2 Januari 2027. Urutan checkpoint mengikuti arahan Product Owner. Ruang disk tersedia sekitar 1,7 GiB. Node 24.20.0, PostgreSQL 16 pada port 55596, basis rka2_integration_dev baru, Mailpit khusus 11996/18996, API 3196 dan web 3000. Dependensi dan peramban yang tersedia dipakai kembali. Tanpa instalasi ulang, data nyata atau penghapusan inbox.
- `pnpm test` lulus 14 tes akar dan 28 API. `pnpm typecheck`, `pnpm build`, `pnpm smoke`, `pnpm smoke:proxy`, `pnpm contracts`, validator OpenAPI dan validator SQLite lulus. JSON, YAML, Explorer dan tipe diselaraskan. Kontrak v1.7.0 berisi 155 jalur, 229 operasi, 64 bertanda aktif, 200 skema dan 2.097 contoh.
- `pnpm db:test` lulus SQL dan 109 dari 115 hasil Node, enam tes lama khusus commit dilewati. Tes lama diperbarui untuk memeriksa nama pengguna unik yang benar dan membatasi operasi baru hanya pada lima rute Vault. [Tes PIN tambahan](../../apps/api/tests/sprint05.mjs) lulus 18 dengan dua kasus commit dilewati. [Tes HTTP Vault](../../apps/api/tests/vault-integration.mjs) lulus dalam rollback dan commit. Satu percobaan mode commit bersamaan dengan suite rollback mengalami deadlock saat registrasi. Pengulangan terpisah lulus. Jalankan `RK_TEST_COMMIT=1 node --test apps/api/tests/vault-integration.mjs` secara terpisah hanya di basis khusus run berakhiran _integration_dev.
- [E2E Vault](../../scripts/vault-e2e.mjs) lulus di Chromium, Firefox dan WebKit. Gunakan MAILPIT_URL milik sesi dan RK_VAULT_TEST_LOGS berisi jalur log lokal dipisahkan tanda titik dua untuk pemeriksaan penanda. [E2E anak](../../scripts/child-e2e.mjs) lulus 15 langkah pada tiga mesin termasuk penolakan Vault setelah login hasil reset PIN serta setelah penggantian PIN. Regresi browser diarahkan ke alur terdampak. CI, produksi, HTTPS dan audit independen belum dijalankan.

**Keputusan dan tindak lanjut.** Product Owner perlu menentukan bukti enrollment independen yang tidak dapat dibuat wali dan meninjau penyesuaian transport terhadap ADR. Bila pemrosesan sesaat di server juga harus dilarang, desain memerlukan pengelolaan kunci penuh di klien. Tetap blokir konten selama gate terbuka. Tinjau pengikatan bukti terhadap objek dan revisi, penghapusan kunci di klien, rotasi recovery, mitigasi DoS Argon2 sinkron dan penanganan tantangan multiproses. Jangan aktifkan akun kelolaan berdasarkan PIN atau verifikasi ulang login saja.

## Sprint 05 · Penutupan keamanan selesai · 2 Januari 2027

**ACCEPTED oleh Product Owner · Scope yang diperbarui.** [Laporan](SPRINT-05.md#penutupan-keamanan--2-januari-2027). Migrasi terakhir **010**. **59 dari 224 operasi aktif.** Wali deklaratif (D-39), pembatasan di bawah 18 tahun (D-43), gerbang konversi tertutup (D-44), ADR dan threat model Diary Vault, PoC 8/8. Regresi: mode commit Sprint 03+04+05 63 lulus 0 gagal, SQL dan `tests/*.mjs` 108 lulus 0 gagal, E2E 84/84, E2E anak 5/5 di tiga peramban, axe 0 pelanggaran, tes hak 8/8.

**Syarat penerimaan:** Perlindungan diary setelah reset PIN **belum terpenuhi** sampai Diary Vault terimplementasi dan teruji sebagai gate pertama Sprint 06. Konversi tetap tertutup (`conversion_enabled=false`). Jangan mengaktifkan hanya karena pengujian mekanisme berhasil. Persetujuan desain bukan bukti keamanan produksi. Klaim profil, konversi akun dan pemulihan anak dewasa tetap di backlog (Deferred), bukan Implemented dan bukan Tested.

**Berikutnya:** Sprint 06 dimulai dengan Checkpoint A (Diary Vault sebagai acceptance gate wajib). Perintah lanjut: `. /tmp/rk04.j4UCTdSC/env05`, `pg_ctl -D /tmp/rk04.j4UCTdSC/db start`.

## Penutupan keamanan Sprint 05 · 2 Januari 2027

**Implemented dan Tested sesuai scope yang diperbarui. Menunggu keputusan penerimaan Product Owner (tidak ditandai Accepted oleh agen).** [Laporan](SPRINT-05.md#penutupan-keamanan--2-januari-2027). Migrasi terakhir **010**. **59 dari 224 operasi aktif.** Wali deklaratif (D-39), pembatasan di bawah 18 tahun (D-43), gerbang konversi tertutup (D-44), ADR dan threat model Diary Vault, PoC 8/8. Regresi: mode commit Sprint 03+04+05 63 lulus 0 gagal, SQL dan `tests/*.mjs` 108 lulus 0 gagal, E2E 84/84, E2E anak 5/5 di tiga peramban, axe 0 pelanggaran, tes hak 8/8.

**Batas yang dicatat jujur:** wali yang mereset PIN tetap dapat masuk sebagai anak. Diary tidak aktif dan perlindungan produksi menunggu Diary Vault (gate pertama Sprint 06). Konversi ditutup. GitHub Actions belum dijalankan. **Berikutnya:** keputusan Product Owner atas penerimaan Sprint 05. Perintah lanjut: `. /tmp/rk04.j4UCTdSC/env05`, `pg_ctl -D /tmp/rk04.j4UCTdSC/db start`.

## Finalisasi Sprint 05 · 1 Januari 2027

**Partially Accepted. Implementasi finalisasi selesai dan diuji (checkpoint A–E), belum Accepted.** [Laporan](SPRINT-05.md#finalisasi--1-januari-2027). Migrasi terakhir **009**. **62 dari 224 operasi aktif**. Wali dua pihak (D-34), kategori usia D-37 dan konversi akun kelolaan ke mandiri (D-36) aktif. Regresi: commit Sprint 03+04+05 64/64, tes berurutan 100 lulus 0 gagal, E2E 84/84, E2E anak tiga peramban, axe 0 pelanggaran, tes hak 7/7 di tiga basis.

**Blocker untuk Accepted:** (1) wali yang mereset PIN dapat masuk sebagai anak sehingga **perlindungan diary setelah reset belum terpenuhi**, menunggu D-40 sebelum Sprint 06, (2) keluarga satu pengelola tidak dapat memiliki wali sah (D-39), (3) klaim profil tanpa login, OAuth konversi dan pemulihan anak dewasa tidak diaktifkan (D-41, D-42). **Berikutnya:** keputusan Product Owner atas D-39 sampai D-42. Perintah lanjut: `. /tmp/rk04.j4UCTdSC/env05`, `pg_ctl -D /tmp/rk04.j4UCTdSC/db start`.

## Sprint 05 · 30 Desember 2026

**Implemented dan Tested · siap untuk tinjauan Product Owner.** Lima checkpoint (A–E) selesai. [Laporan Sprint 05](SPRINT-05.md) memuat kriteria S05-01–13 (S05-13 sengaja tidak diaktifkan), 11 endpoint baru (**59 dari 221 operasi aktif**), migrasi 008, matriks izin, status modul, utang teknis dan panduan. **2 dari 33 modul** memenuhi seluruh kriteria (RK-03, RK-05), tidak berubah.

| Bukti | Hasil lokal |
|---|---|
| Hak fungsi 007 dan 008 | `privileges.mjs` 7/7 di basis baru dan basis peningkatan, kontrol negatif menggagalkan tes |
| Database anak | `children-db.mjs` 16/16 sebagai role aplikasi |
| API | `sprint05.mjs` 11 lulus (rollback), 13/13 mode commit |
| Regresi | `pnpm test` 14 + 20, typecheck, build, SQL dan `tests/*.mjs` 87 lulus 0 gagal 6 dilewati, commit Sprint 03+04+05 59/59, smoke, smoke:proxy, E2E 84/84 |
| Peramban | `child-e2e.mjs` 5/5 di Chromium, Firefox, WebKit. axe 0 pelanggaran. 20 tangkapan layar |

**Menunggu keputusan Product Owner:** D-36 (konversi ke mandiri dan klaim), D-37 (batas usia tampilan), penegasan D-34 dan D-35. **Tidak diuji:** penyedia resmi, perangkat fisik, pembaca layar, produksi, GitHub Actions, pemilik migrasi non-superuser. Resource sesi tercatat di laporan Sprint 05. Tidak ada tindakan destruktif. Sprint 06 tidak dimulai.

## Sprint 04 · 30 Desember 2026

**Accepted oleh Product Owner (30 Desember 2026).** [Laporan Sprint 04](SPRINT-04.md) memuat 13 kriteria S04-01–13 (S04-13 adalah regresi Sprint 01–03), daftar endpoint, status RK-01–33, matriks izin, panduan uji dan [40 tangkapan layar](SPRINT-04.md#tangkapan-layar). Sebanyak **48 dari 215 operasi** produk aktif. **2 dari 33 modul** memenuhi kriteria fungsional yang dibuktikan, RK-03 dan RK-05. RK-04 masih menunggu uji kas dan agenda. RK-06 belum mencakup wali.

| Bukti | Hasil lokal |
|---|---|
| Implementasi | Keluarga inti dan besar, banyak ruang, pindah ruang, QR bersama, status dan keputusan, peran, audit, transfer, keluar, arsip, pemulihan, draf privat dan penutupan akun. |
| Migrasi 005–007 | PostgreSQL 16.16, basis baru dan peningkatan dari 004 dengan akun aktif, pengulangan kosong, sesi lama dapat dirotasi. Login aplikasi terpisah. |
| Regresi | 14 tes akar dan 19 API lulus. Typecheck, build, smoke, pemulihan proxy, regenerasi tipe, validator kontrak dan uji SQLite lulus. |
| Integrasi | Skrip SQL lulus. Mode rollback 53 lulus dan 4 dilewati. Mode commit Sprint 03–04 pada basis terisolasi 46/46 termasuk konkurensi. |
| Peramban | Chromium, Firefox dan WebKit 28/28 masing-masing. Pengulangan penuh setelah memperbaiki pembacaan QR Firefox. Pengujian terpisah 120/120 gambar, kamera sintetis, draf gagal simpan dan penutupan setelah transfer lulus. |
| Aksesibilitas | Tidak ada pelanggaran axe di 120 kombinasi Chromium. Tema terang dan gelap, keyboard, 360/768/1440, reflow 320 dan emulasi zoom serta teks 200%. |

**Checkpoint pemulihan (30 Desember 2026, setelah batas kredit).** Dokumen, 40 tangkapan layar (semua ada) dan tautan relatif di README, SPRINT-04, PROGRESS, BACKLOG, ROADMAP, CHANGELOG dan DECISIONS diperiksa. Tidak ada tautan rusak. OpenAPI memuat tepat 24 operasi `x-sprint: 04` (total 215, aktif 48). Keamanan fungsi 007 diperiksa di katalog PostgreSQL ([rincian](SPRINT-04.md#pemeriksaan-keamanan-fungsi-migrasi-007-pemulihan-30-desember-2026)). Tidak ada kode yang berubah setelah pengujian terakhir, jadi tidak ada pengujian yang diulang. Tidak ada S04-13 di dokumen. Folder kerja tanpa Git, jadi `git diff` tidak tersedia. Tidak ada tindakan destruktif.

**Accepted.** Sprint 03 diterima secara fungsional. D-17 digantikan D-20. D-19–21, D-23 dan D-25–33 diterima, D-22 dan D-24 diterima sebagian. [Keputusan](DECISIONS.md).

**Deferred dan Blocked.** Retensi permanen, review OIDC serta penggunaan ulang refresh menunggu tahap terkait. Belum ada kredensial resmi, kamera fisik, pembaca layar, uji zoom asli, email keluar, produksi atau hasil GitHub Actions. Pemulihan konteks melalui Playwright storageState menyimulasikan restart browser. Pengujian memakai klaster dan Mailpit khusus sesi di port terpisah. Tidak ada insiden destruktif.

**Langkah berikutnya.** Sprint 05 dimulai setelah persetujuan. Lihat [SPRINT-05](SPRINT-05.md).

## Finalisasi Sprint 03

**Sprint 03 diterima secara fungsional.** Pengujian lokal dicatat 29 Desember 2026. Uji Google dan Apple dengan kredensial resmi ditunda ke integrasi atau staging dan wajib sebelum produksi. Persetujuan final fungsional pada 30 Desember 2026. D-22 dan D-24 diterima sebagian. Lihat DECISIONS. Hal yang tidak dapat diuji tercantum di bawah dan tidak diklaim lulus.

**Fitur.**

| Butir | Hasil |
|---|---|
| Lupa dan reset kata sandi | `/lupa-sandi` dan `/reset`. Jawaban sama untuk alamat terdaftar dan tidak. Token 32 bita di fragmen URL, hanya hash yang disimpan, 30 menit, sekali pakai, permintaan baru membatalkan yang lama, jeda 60 detik, 5 per jam per akun. Reset mencabut semua sesi dan tidak mengubah profil atau ruang ([D-21](DECISIONS.md#d-21--pemulihan-kata-sandi--accepted)). |
| Google dan Apple | Tombol di `/masuk` dan `/daftar`, halaman `/oauth/callback`. State, nonce, PKCE S256 (Google), `form_post` (Apple), cookie pengikat peramban, verifikasi `id_token` RS256 lengkap. Penyedia uji lokal dengan persona kegagalan. Mode nyata dipisah lewat `RK_OAUTH_MODE` dan **belum diuji dengan kredensial resmi** ([D-22](DECISIONS.md#d-22--oauth-google-dan-apple--partially-accepted)). |
| Penautan akun | Tidak ada penggabungan otomatis berdasarkan email (409 `OAUTH_LINK_REQUIRED`). Hubungkan dan putuskan dari `/akun` setelah verifikasi ulang. Metode masuk terakhir tidak dapat diputus. Tidak ada profil atau ruang ganda. |
| Sesi perangkat | `/akun` menampilkan perangkat dengan penanda "Perangkat ini", label kasar tanpa IP. Keluarkan satu perangkat, perangkat lain atau semua perangkat ([D-24](DECISIONS.md#d-24--daftar-perangkat-dan-penggunaan-ulang-refresh-token--partially-accepted)). |
| Verifikasi ulang | 5 menit per sesi, lewat kata sandi atau penyedia yang terhubung. Wajib untuk hubungkan, putuskan, cabut perangkat lain dan keluar dari semua perangkat ([D-23](DECISIONS.md#d-23--verifikasi-ulang--accepted)). |
| Sesi bertahan (batas D-17) | Diselidiki: D-17 butuh tab lain yang terbuka karena nilai CSRF hanya ada di `sessionStorage`. Kini server memasang cookie `rk_csrf` yang dapat dibaca skrip, sementara header tetap dicocokkan dengan hash sesi di server dan origin tetap diperiksa. Sesi bertahan setelah semua tab ditutup dan setelah simulasi restart dengan Playwright `storageState`. Mekanisme serah terima D-17 dihapus ([D-20](DECISIONS.md#d-20--cookie-csrf-yang-dapat-dibaca-skrip-menggantikan-serah-terima-d-17--accepted-dengan-penyesuaian)). |
| Komponen | `@rk/ui` menambah `SocialButton`, `Divider`, `Notice`, `Panel`, `Badge`, `DataRow`, slot `items` pada `AccountMenu` dan `ref` pada `Input`. Menu akun memuat "Pengaturan akun". |
| D-19 | Playwright 1.66.1 sebagai devDependency, `pnpm e2e:browsers`, job `e2e` (matriks tiga browser) dan `smoke:proxy` di `.github/workflows/verify.yml`. **Koreksi:** `Retry-After` ternyata sudah terdokumentasi di OpenAPI sejak sebelum Sprint 02. Pernyataan sebaliknya di laporan Sprint 02 keliru. Kini ditambah batas 1–3600. |

**Endpoint aktif: 24 dari 209 operasi kontrak.** Sprint 02 (10): `POST /auth/register`, `/auth/resend`, `/auth/verify`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET` dan `PUT /me`, `GET /me/spaces`, `PUT /me/active-space`. Sprint 03 (14): `POST /auth/recovery`, `/auth/reset`, `/auth/oauth/start`, `/auth/oauth`, `/auth/oauth/apple/callback`, `/me/reauth`, `/me/oauth/start`, `/me/oauth`, `GET /me/identities`, `DELETE /me/identities/{identityId}`, `GET /me/sessions`, `DELETE /me/sessions/{sessionId}`, `POST /me/sessions/logout-others`, `/me/sessions/logout-all`. Rincian dan kode galat di [kontrak](../10/README.md#adendum-v12--sprint-03--29-desember-2026). Bootstrap `/health` dan `/demo/guides` tetap.

**Migrasi 004** (`AccountSecurity1798675200000`): tabel `rk.password_resets` dan `rk.oauth_transactions`, kolom sesi dan identitas baru, 16 fungsi, `auth_state` dan `auth_rotate` diganti. Login aplikasi hanya mendapat EXECUTE pada fungsi terdaftar, tanpa hak tabel. Migrasi 001–003 tidak diubah, `synchronize: false` tetap. Rincian di [ERD](../09/README.md).

**Verifikasi akhir (build final, PostgreSQL 16.16, Node 24.20.0, pnpm 11.25.0).**

| Perintah | Hasil |
|---|---|
| `pnpm test` | Lulus. 14 tes akar (7 starter, 7 web) dan 18 tes API (8 akses, 10 OIDC: PKCE RFC 7636, masa berlaku, issuer/audience/azp, nonce, tanda tangan, none/HS256, token cacat, client secret Apple, cache JWKS). |
| `pnpm typecheck`, `pnpm build` | Lulus. 14 rute web, termasuk `/akun`, `/lupa-sandi`, `/reset`, `/oauth/callback`. |
| `pnpm db:test` | Lulus. Skrip SQL dan 47 tes node: 43 lulus, 4 dilewati karena butuh mode commit. Termasuk regresi Sprint 02 dan 32 tes Sprint 03. |
| Tes Sprint 03 mode commit (`RK_TEST_COMMIT=1`, `rumahkita_integration_dev`) | Lulus 36/36, termasuk 4 tes konkurensi: dua reset serentak dengan token sama, dua callback serentak dengan state sama, dua akun menautkan identitas penyedia yang sama, dua perangkat me-refresh dengan cookie sama. Masing-masing tepat satu berhasil, tanpa 500. Tiga run berturut-turut lulus selama pengembangan. |
| `pnpm smoke` | Lulus di API 3001 dan 3101. |
| `pnpm smoke:proxy` | Lulus. |
| `pnpm contracts` | Identik per bita. |
| `docs/10/validate.py` | Lulus. 141 jalur, 209 operasi, 175 skema, 1.924 contoh. `hasil.txt` diperbarui. |
| `database/tests/check.py` | Lulus. |
| `pnpm e2e` | Lulus 21/21 langkah di Chrome (sistem, 125.0.6422.78), Firefox 162.0.1 dan WebKit 27.2 lewat Playwright 1.66.1. |

Cakupan tes Sprint 03 di `apps/api/tests/sprint03.mjs`: jawaban recovery tidak membedakan alamat, akun belum terverifikasi, token hanya hash, reset mencabut sesi tanpa mengubah data, token dipakai ulang/kedaluwarsa/tidak dikenal, batas laju, cookie CSRF, daftar sesi dan isolasi antarpengguna, verifikasi ulang (salah, 5 menit, per sesi), cabut satu/lainnya/semua, penggunaan ulang refresh token dan batas absolut, URL otorisasi tanpa rahasia, Google dan Apple tanpa akun ganda, email bentrok tanpa penggabungan, pengikatan peramban/pemutaran ulang/kedaluwarsa/state tertukar, pembatalan, tujuh serangan `id_token`, email belum terverifikasi, mode real tanpa dan dengan kredensial uji (tanpa koneksi keluar), penautan dan pemutusan, akun yang hanya memakai penyedia.

**Langkah E2E (setiap browser).** Daftar dan OTP, onboarding, muat ulang, tab baru lewat cookie, lewati-ke-konten, sesi bertahan setelah semua tab ditutup dan setelah simulasi restart dengan Playwright `storageState`, keluar menyebar antartab, masuk kembali, konsol bersih, lupa kata sandi dengan jawaban sama, reset dari tautan email (token sekali pakai, semua perangkat keluar), Google dan Apple lewat penyedia uji, pembatalan tanpa sesi, email bentrok tidak digabung, `/akun` (verifikasi ulang, hubungkan Google, keluarkan perangkat lain), keluar dari semua perangkat lalu masuk Google ke akun yang sama, fallback tanpa `BroadcastChannel` dan `navigator.locks`, dua profil browser, 429, tanpa gulir mendatar di 360/768/1440.

**Migrasi 004 (PostgreSQL 16.16).**

| Skenario | Hasil |
|---|---|
| Database baru | 001–004 diterapkan berurutan. Pengulangan tidak menerapkan apa pun. Penyediaan role berhasil. 51 tabel di skema rk. |
| Database 003 berisi data (satu akun terverifikasi dan satu sesi aktif) | Hanya 004 diterapkan, pengulangan kosong. Profil, akun, identitas, ruang, anggota dan sesi tetap satu. Sesi lama dapat di-refresh dengan cookie dan CSRF lamanya, tampil sebagai "Perangkat tidak dikenal" dengan masa berlaku absolut tidak bergeser. Masuk dengan kata sandi lama berhasil. |
| `rumahkita_dev` | Diperbarui dari 003 ke 004 selama pengembangan. Data tetap. |

**Aksesibilitas dan responsif.**

| Pemeriksaan | Hasil |
|---|---|
| axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A dan AA, best-practice, kontras) | **0 pelanggaran, tanpa gulir mendatar** pada 54 kombinasi: masuk, daftar, lupa kata sandi, terkirim, reset, tautan tidak berlaku, callback dibatalkan, `/akun` dan dialog verifikasi ulang × 360/768/1440 × terang/gelap. Ditambah 27 kombinasi zoom 200% (720×450 skala 2), teks 200% di 360 px dan reflow 320 px. |
| Temuan yang diperbaiki | Alamat email panjang meluap di layar "Periksa emailmu" pada 360 px (kini `overflow-wrap`). Tombol "Hubungkan Google/Apple" meluap pada teks 200% (kini turun baris). Firefox melaporkan galat halaman yang sebenarnya sudah ditangani saat refresh tanpa sesi di dalam callback `navigator.locks` (kini callback tidak pernah menolak dan halaman publik tanpa cookie tidak meminta refresh). Setelah Escape pada dialog verifikasi ulang, fokus jatuh ke `body` karena tombol pembuka sedang sibuk saat dialog dibuka (kini `Modal` di `@rk/ui` menerima `returnFocus` dan `/akun` mencatat tombol pemicu). |
| Tangkapan layar | Lembar kontak delapan keadaan baru (tiga lebar, dua tema) di [screenshots](screenshots/) dengan awalan `sprint03-`. Semua dilihat langsung. |
| Keyboard (Chrome dan Firefox) | Dialog verifikasi ulang: fokus awal di dalam dialog. Tab dan Shift+Tab hanya berpindah di antara kontrol dialog dan UI browser (perilaku `showModal`, konten halaman inert), tidak pernah ke konten di belakang. Escape menutup dan mengembalikan fokus ke tombol pembuka. Enter mengirim, kata sandi salah menampilkan galat yang terhubung lewat `aria-describedby` dan fokus tetap di kolom kata sandi. Di `/lupa-sandi` alamat tidak sah memindahkan fokus ke kolom email. |

**Tidak dapat diuji, tidak diklaim lulus.**
- **Google dan Apple nyata:** tidak ada kredensial resmi, dan Apple membutuhkan domain HTTPS publik. Hanya penyedia uji dan pembentukan URL mode nyata yang diuji. Kredensial tidak dibuat atau ditebak.
- **GitHub Actions:** job `e2e` dan langkah `smoke:proxy` ditambahkan dan sintaks YAML diperiksa, tetapi workflow belum pernah dijalankan.
- **Pengelola kata sandi, pembaca layar, perangkat fisik, Safari dan Chrome di iOS/Android, zoom asli peramban:** tidak tersedia. Zoom diganti emulasi, aksesibilitas diperiksa lewat pohon aksesibilitas dan axe.
- **Email nyata:** hanya Mailpit lokal.
- **Produksi, beban dan audit keamanan independen**, termasuk cookie `__Host-` di HTTPS.

**Batas yang diketahui.**
- Baris `rk.password_resets` tidak dibersihkan otomatis (dipakai menghitung batas per jam). Pekerjaan retensi menyusul bersama pekerjaan latar.
- Pembatas laju dalam memori per proses API, ditambah batas per akun di database untuk recovery.
- Akun yang dibuat sebelum migrasi 003 melewati onboarding sekali (dari Sprint 02).

**Lingkungan uji Sprint 03 dan aturan data.** Klaster PostgreSQL 16.16 sementara (port 55432) dengan database `rumahkita_dev`, `rumahkita_integration_dev`, `rumahkita_fresh04_dev` dan `rumahkita_legacy04_dev`, serta Mailpit 1.35.1 milik sesi di port 11025/18025. Mailpit pengguna di 1025/8025 tidak dipakai. Alamat uji unik per run, penghapusan email per ID dan hanya untuk email milik run. Tidak ada tindakan destruktif tak sengaja pada Sprint 03.

**Insiden Sprint 02 (dicatat sesuai aturan baru AGENTS.md).** Pada finalisasi Sprint 02, setelah penghapusan email uji per ID gagal, perintah penghapusan massal ke API Mailpit dijalankan sebagai cadangan dan **seluruh inbox Mailpit lokal pengguna (port 8025) terhapus**, termasuk email yang bukan dari pengujian. Penyebab: cadangan hapus-semua dan pemakaian inbox milik pengguna untuk pengujian otomatis. Pencegahan: aturan "Data pengujian dan tindakan destruktif" di AGENTS.md, Mailpit terpisah untuk pengujian, dan `scripts/e2e.mjs` yang hanya menghapus per ID email yang semua penerimanya alamat run itu, lalu berhenti bila ada kegagalan.

## Finalisasi Sprint 02

**Status: Sprint 02 selesai** pada 29 Desember 2026, setelah tinjauan Product Owner (D-17 dan D-18 diterima). Semua kriteria wajib terpenuhi. Hal yang tidak dapat diuji di lingkungan ini tercantum di bawah dan tidak diklaim lulus. *Koreksi Sprint 03: `Retry-After` sudah terdokumentasi di OpenAPI, dan batas serah terima D-17 diatasi oleh D-20.*

**Pekerjaan.**

| Butir | Hasil |
|---|---|
| Navigasi bersama | `Sidebar`, `BottomNavigation`, `AccountMenu` dan `NavigationItem` kini di `@rk/ui`. Paket tidak mengimpor Next.js. Tautan dirender lewat `renderLink` dari `apps/web/app/shell.tsx`, tempat router, sesi dan daftar ruang tetap berada. CSS navigasi dipindah ke `tokens.css`. Tes `tests/web.test.mjs` menjaga paket tidak pernah mengimpor `next`. |
| Tampilan tidak berubah | Perbandingan per piksel (Pillow) dengan baseline sebelum refaktor. Build final: **1440 dan 360 px identik**, dan 768 px identik dengan hasil refaktor, hanya berbeda dari baseline pada cincin fokus avatar (urutan Escape saat baseline diambil). Sidebar tablet terbuka identik. Menu akun terbuka (1440 dan 360) hanya berbeda 44 piksel antialiasing di batas simpul teks "Zona waktu" pada pengambilan sebelum dua perbaikan CSS terakhir. Fokus awal sidebar dikembalikan ke pemilih ruang setelah sempat berpindah ke tombol Tutup. |
| Error 500 saat "Coba lagi" | **Bukan cacat produk.** Reproduksi dengan API asli menunjukkan proxy Next.js dan API pulih pada permintaan pertama setelah API hidup (0,9 detik pada polling 300 ms), dan satu klik memulihkan halaman dengan sesi utuh. Pada pengujian pertama saya, perintah menyalakan API dan klik "Coba lagi" berada dalam satu blok panggilan paralel, sehingga klik terjadi sebelum API siap dan proxy wajar mengembalikan 500. Refresh serentak 12 permintaan menghasilkan satu 200 dan sisanya 401, tanpa 500. Skrip `pnpm smoke:proxy` dipertahankan sebagai tes regresi pemulihan proxy. |
| HTTP 429 | API mengirim `Retry-After` (detik, 1–3600) pada 429, termasuk batas hash kata sandi. Antarmuka menampilkan "Terlalu banyak percobaan. Coba lagi dalam 30 detik" atau menit, dan pesan umum bila header tidak ada atau tidak sah. Layar "Ruangmu belum dapat dibuka" ikut memakai pesan ini. |
| Peringatan konsol | Peringatan preload CSS di halaman awal hilang (`prefetch={false}` pada tautan `/demo`). Konsol bersih di `/`, `/demo`, `/masuk`, `/daftar` dan `/verifikasi` di Chrome, Firefox dan WebKit, serta pada seluruh alur E2E. Tidak ada galat hydration di build produksi. Mode pengembangan Next.js tidak dijalankan. |
| Gulir mendatar | Header halaman autentikasi kini dapat turun baris, dan kolom isi serta tab bawah memakai `minmax(0,1fr)`, sehingga teks 200% di 360 px tidak lagi meluap. |
| Tema | Tombol tema di sidebar dan menu akun kini sinkron satu sama lain. |

**Verifikasi akhir (build final).**

| Perintah | Hasil |
|---|---|
| `pnpm test` | Lulus. 13 tes akar (7 starter dan 6 web) dan 8 tes API. |
| `pnpm typecheck`, `pnpm build` | Lulus. Sembilan rute web. |
| `pnpm db:test` di **PostgreSQL 16.16** | Lulus. Dua skrip SQL dan 11 hasil tes node (1 induk Sprint 02 dengan 8 subtes, termasuk tes baru 429 dengan `Retry-After`, dan 2 tes role runtime). Binari PG 16.16 dari paket npm `embedded-postgres`, karena daemon Docker tidak berjalan. |
| `pnpm smoke` | Lulus di API 3001 dan 3101. |
| `pnpm smoke:proxy` | Lulus. |
| `pnpm contracts` | Identik per bita. |
| `python3 docs/10/validate.py` | Lulus. 131 jalur, 199 operasi unik, 165 skema, 1.836 contoh. |
| `python3 database/tests/check.py` | Lulus. |
| `node scripts/e2e.mjs` | Lulus 12 dari 12 langkah di Chrome (versi dilaporkan Playwright 125.0.6422.78), Firefox 162.0 dan WebKit 27.2. |

**Migrasi 003 (PostgreSQL 16.16).**

| Skenario | Hasil |
|---|---|
| Database baru | 001, 002 dan 003 diterapkan berurutan. Pengulangan tidak menerapkan apa pun. |
| Database yang sudah ada (001 dan 002 dengan satu akun terverifikasi) | Hanya 003 diterapkan. Profil, akun, identitas, ruang dan anggota tetap satu. `onboarding_completed_at` kosong, jadi akun lama melewati onboarding sekali. Pengulangan tidak menerapkan apa pun. Penyediaan role dan seed berhasil. `db:test` lulus 11/11. Akun lama dapat masuk, mendapat `onboardingCompleted=false`, menyelesaikan onboarding dan memiliki satu ruang pribadi. |

**Lintas browser dan jendela.** Alur E2E yang sama di Chrome, Firefox dan WebKit: daftar, OTP, onboarding, muat ulang, tab baru (serah terima CSRF), keluar menyebar ke tab lain, masuk kembali, 429, tanpa gulir mendatar di 360, 768 dan 1440 px. Fallback aman diuji dengan `BroadcastChannel` dan `navigator.locks` dihapus: satu tab tetap bekerja, tab kedua diminta masuk, tanpa galat. Dua profil browser terpisah (dua sesi satu akun) dimuat ulang bergantian tiga putaran tanpa saling mengeluarkan. Sebelumnya lima tab dibuka serempak di Chrome. Catatan: WebKit di macOS tidak memasukkan tautan ke urutan Tab secara bawaan, jadi tautan lewati-ke-konten diuji dengan fokus langsung di sana.

**Aksesibilitas dan responsif.**

| Pemeriksaan | Hasil |
|---|---|
| axe-core (WCAG 2.0/2.1/2.2 A dan AA serta best-practice, termasuk kontras) | **0 pelanggaran** pada 42 kombinasi: lima halaman autentikasi (masuk, daftar, verifikasi, onboarding, ruang) × 360, 768, 1440 px × terang dan gelap (30), ditambah zoom, reflow dan teks 200% (12). |
| Zoom 200% | Dua emulasi di Chrome: viewport 720×450 pada skala 2 (setara zoom 200% pada layar 1440), dan teks 200% (`font-size` akar) di 360 px. Tanpa gulir mendatar dan tanpa pelanggaran axe. |
| Reflow 320 px | Masuk, daftar, onboarding dan beranda tanpa gulir mendatar. |
| Tangkapan layar | Lembar kontak lima halaman autentikasi (tiga lebar, dua tema) ada di [screenshots](screenshots/). Semua dilihat langsung. |
| Keyboard | Urutan Tab logis, tautan lewati-ke-konten, Escape pada sidebar dan menu akun mengembalikan fokus, Enter mengirim formulir. |

**Tidak dapat diuji, tidak diklaim lulus.**
- **Pengelola kata sandi:** tidak ada ekstensi atau pengelola yang terpasang. Hanya struktur yang diperiksa: formulir `method="post"`, kolom email `autocomplete="username"` sebelum sandi, `current-password` dan `new-password`, tanpa `autocomplete="off"`.
- **Pembaca layar** (VoiceOver, NVDA) dan perangkat fisik: tidak tersedia. Yang diperiksa adalah pohon aksesibilitas (label, peran, `aria-*`) dan axe.
- **Zoom 200% asli** peramban: diganti emulasi di atas.
- **Mode pengembangan Next.js** (peringatan hydration versi dev), Safari dan Chrome sungguhan di iOS dan Android.
- **Produksi, beban dan audit keamanan independen:** dijadwalkan pada tahap terkait. Mailpit hanya menampung email lokal, belum ada pengiriman email nyata.
- **GitHub Actions** tidak dipicu. Workflow manual belum memuat `smoke:proxy` dan `e2e`.

**Batas yang diketahui.**
- Serah terima CSRF (D-17) membutuhkan setidaknya satu tab lain yang masih terbuka. Bila tidak ada, tab baru meminta masuk.
- Akun yang dibuat sebelum migrasi 003 melewati onboarding sekali.
- `pnpm e2e` dan `pnpm smoke:proxy` butuh tumpukan lokal yang berjalan. `e2e` juga butuh Playwright yang ditunjuk lewat `PLAYWRIGHT_MODULE` (repo tidak bergantung padanya).

## Bukti Sprint 02

Pengujian memakai klaster PostgreSQL 18.7 sementara (database `rumahkita_dev`, role aplikasi terpisah dari pemilik migrasi), Mailpit lokal, Chromium lewat Playwright dan data fiktif. Tanpa `.env` di repo, konfigurasi lewat variabel lingkungan. Klaster dan berkas sementara dihapus setelahnya. Database dan volume pengguna tidak disentuh.

**Status saat tinjauan pertama (sebelum finalisasi).** Satu butir roadmap masih sebagian dan diselesaikan di [finalisasi](#finalisasi-sprint-02). Operasi produk aktif: **10 dari 199** operasi unik di kontrak (197 awal ditambah `POST /auth/verify` dan `POST /auth/resend`). Dua GET bootstrap (`health`, `demo/guides`) tidak dihitung. Modul yang memenuhi seluruh kriteria penerimaan: **0 dari 33**. RK-01, RK-02 dan RK-04 sebagian berjalan, sisanya di Sprint 03–05.

| Pemeriksaan | Hasil |
|---|---|
| `pnpm test` | Lulus. 7 tes konfigurasi dan 8 tes API (Sprint 01). |
| `pnpm typecheck`, `pnpm build` | Lulus untuk lima paket. Web membangun 9 rute. |
| `pnpm db:test` | Lulus. Dua skrip SQL dengan rollback dan 10 hasil tes node: 1 induk Sprint 02 dengan 7 subtes (rollback saat OTP gagal, DTO dan duplikat, OTP salah atau kedaluwarsa, profil belum selesai, dua pengguna dua keluarga dan pemulihan ruang terakhir, cookie CSRF double refresh batas absolut logout, batas percobaan dan pengiriman) serta 2 tes role runtime. |
| `pnpm smoke` | Lulus di port API bawaan 3001 dan alternatif 3101 (web dibangun ulang untuk tiap port). `GET /api/v1/me` tanpa sesi memberi 401 dan `/api/v1/guides` 404. |
| `python3 docs/10/validate.py` | Lulus di venv sementara: 131 jalur, 199 operasi unik, 165 skema, 1.836 contoh, JSON sama dengan YAML. |
| `pnpm contracts` | Hasil identik per bita dengan berkas yang ada. |
| `python3 database/tests/check.py` | Lulus (SQLite, subset relasi). |

**Peramban (Chromium, data fiktif).**

| Skenario | Hasil |
|---|---|
| Daftar, kode OTP dari Mailpit, onboarding, `/ruang`, beranda | Lulus. Kolom kosong menampilkan kesalahan per kolom dan fokus pindah ke kolom pertama. Kode salah dan kode lama setelah kirim ulang ditolak. Kirim ulang menampilkan status sukses. |
| Keluar dan masuk kembali | Lulus. Kata sandi salah menampilkan pesan. `/saya` setelah keluar mengarah ke `/masuk` dan CSRF tab dibersihkan. Pengguna yang sudah punya sesi diteruskan dari `/masuk`. |
| Persistensi setelah muat ulang | Lulus. Sesi bertahan, cookie refresh tidak terbaca JavaScript. |
| Beberapa tab | Lulus. Tab baru langsung masuk lewat serah terima CSRF ([D-17](DECISIONS.md)). Reload bergantian dan lima tab yang dibuka serempak tetap masuk. Keluar di satu tab membawa semua tab ke `/masuk`. Masuk di tab lain membuat tab publik mengambil sesi itu. |
| Ruang terakhir | Lulus. Ruang keluarga fiktif (dibuat lewat SQL) dipilih lewat pemilih, dipulihkan setelah muat ulang. Setelah `left_at` diisi, muat ulang dan tautan lama jatuh ke ruang pribadi, tanpa nama keluarga di halaman atau daftar ruang. |
| Onboarding tertunda | Lulus. `/saya` sebelum profil lengkap mengarah ke `/mulai`. |
| Keadaan memuat, kosong, galat, sukses | Kosong: kartu agenda, mood dan jurnal. Galat: API dimatikan, halaman menampilkan "Ruangmu belum dapat dibuka" dengan Coba lagi, sesi tidak dibuang. Sukses: kirim ulang kode. Memuat: teks "Menyiapkan ruangmu…" ada di HTML awal, tidak diambil sebagai tangkapan layar. |
| Responsif | 1440 px: halaman awal, onboarding dan beranda (sidebar 248 px, konten maksimal 1120 px). 768 px: beranda, sidebar dapat ditutup, hero tanpa tumpang tindih. 360 px: halaman awal, beranda (tab bawah, tanpa gulir mendatar), daftar, verifikasi, onboarding dan ruang. Diperiksa lewat tangkapan layar. |
| Terang dan gelap | Terang: halaman awal, onboarding 1440, beranda di tiga lebar. Gelap: beranda 1440 dan 360, daftar, verifikasi, onboarding dan ruang di 360. Label tombol tema sinkron di semua instance. |
| Keyboard dan formulir | Urutan Tab logis, tautan lewati-ke-konten memindahkan fokus ke konten, Escape menutup sidebar dan menu akun lalu mengembalikan fokus, Enter mengirim formulir, kolom OTP terfokus otomatis. Atribut `autocomplete` benar (`nickname`, `username`, `new-password`, `current-password`, `one-time-code`). |

Tangkapan layar ada di [screenshots](screenshots/): `awal-desktop-1440.png`, `awal-mobile-360.png`, `beranda-desktop-1440.png`, `beranda-tablet-768.png`, `beranda-mobile-360.png`.

**Belum diuji.**
- Pengelola kata sandi nyata (hanya atribut `autocomplete` yang diperiksa), pembaca layar, zoom 200%, Firefox dan Safari, perangkat fisik.
- Halaman masuk, daftar, verifikasi dan onboarding di 768 px, halaman masuk di 360 dan 1440 lewat tangkapan layar, halaman awal di mode gelap. Pesan batas laju (429) di antarmuka, hanya diuji di API.
- Balapan refresh sungguhan di dua jendela peramban terpisah. Yang diuji adalah beberapa tab dalam satu konteks, serta double refresh di level API.
- Tes otomatis komponen web, karena belum ada harness. PostgreSQL 16, Compose, GitHub Actions, email nyata, beban, audit keamanan.

**Catatan yang ditemukan.**
- Setelah API dimatikan lalu dinyalakan lagi, percobaan "Coba lagi" pertama gagal dengan 500 dari proxy Next.js dan percobaan kedua berhasil. Terjadi di lingkungan pengembangan lokal, penyebab dugaan koneksi proxy yang basi.
- Peramban uji menyimpan berkas lama. Gunakan alamat dengan parameter baru bila tampilan tidak berubah setelah build.
- Navigasi aplikasi (sidebar, tab bawah) masih di `apps/web/app/shell.tsx` karena bergantung pada router Next.js. Komponen formulir, avatar dan keadaan kosong sudah di `@rk/ui`.
- Peringatan konsol "preload CSS tidak dipakai" di halaman awal berasal dari prefetch rute `/demo`. Tidak memengaruhi fungsi.

## Sprint 01 · 29 Desember 2026

**Sprint 01 dan Sprint 02 selesai.** Sepuluh operasi RK-01/02/04 aktif (10/199). Belum ada modul yang memenuhi seluruh kriteria penerimaan (0/33), karena sisa RK-01, RK-02 dan RK-04 dikerjakan di Sprint 03–05. Sprint 03 belum dimulai dan menunggu persetujuan Product Owner. Bukti: [Finalisasi Sprint 02](#finalisasi-sprint-02) dan [Bukti Sprint 02](#bukti-sprint-02). Bagian Sprint 01 di bawah tetap berlaku sebagai riwayatnya.

[Keputusan Product Owner v1.1](DECISIONS.md) memuat 12 keputusan Accepted dan 4 Partially Accepted. D-04, D-06, D-07 dan D-11 memiliki rincian Deferred. Adendum [PRD](../04-RumahKita-PRD-v1.0.md), [aturan bisnis](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md), [sitemap](../06-RumahKita-Sitemap-dan-Alur-v1.0.md), [desain](../07/RumahKita-Design-System-v1.0.md), [skema](../09/README.md) dan [kontrak](../10/README.md) membedakan kebutuhan baru dari riwayat v1.0.

### Bukti Sprint 01

| Pekerjaan | Hasil yang diperiksa |
|---|---|
| S01-01 · Lingkungan | Node 24.20.0, pnpm 11.25.0 melalui Corepack, instalasi frozen lockfile dan PostgreSQL 16.16 lokal. Database baru menerapkan 001 dan 002. Database dengan 001 hanya menerapkan 002. Pengulangan migrasi kosong, jumlah tabel `rk` tetap 48. Dua seed mempertahankan ID dan waktu pembuatan tiga artikel. |
| S01-02 · Database | [Migrasi 002](../../database/migrations/002-demo-guides.sql) membatasi view ke tiga artikel demo yang sudah terbit dan belum dihapus. [Login aplikasi](../../apps/api/src/runtime-role.ts) terpisah. [Tes runtime](../../apps/api/tests/runtime.mjs) membuktikan penolakan akses tabel sumber, jurnal, refleksi, fungsi baca privat dan pembuatan tabel. Pemilik migrasi ditolak sebagai runtime. Pada PID koneksi sama, profil dan ruang kembali kosong setelah commit dan rollback. |
| S01-03 · Isolasi | [Guard](../../apps/api/src/access.guard.ts) menolak permintaan terlindungi jika verifikator tidak tersedia. [Kebijakan](../../apps/api/src/access.ts) memeriksa sesi, keanggotaan, ruang, objek dan tindakan. [Uji NestJS](../../apps/api/tests/access.test.ts) mencakup 401, 403, 404 tanpa metadata, dua keluarga, pergantian peran, tautan lama, cursor dan wali. [Uji SQL](../../database/tests/space-access.sql) memakai ID anggota sama pada dua keluarga dan membuktikan grant terputus saat keluar serta tidak pulih saat bergabung kembali. |
| S01-04 · HTTP | [Pola DTO dan galat](../../apps/api/src/http.ts) memotong spasi nama, menolak tipe dan properti asing serta membatasi panjang 1–100. Uji memeriksa `no-store`, bentuk galat aman, cookie + CSRF + origin dan respons 204. [Alur sesi](BACKLOG.md#rancangan-sesi-web) menjadi rujukan implementasi berikutnya. |
| S01-05 · Regresi | `pnpm test` lulus 15/15 (7 konfigurasi dan 8 API). `pnpm typecheck` dan `pnpm build` lulus. Kedua jalur PostgreSQL lulus `pnpm db:test` (dua skrip SQL dengan rollback dan dua tes runtime) serta `pnpm smoke` pada port bawaan dan alternatif. Rute produk `/me` dan `/guides` di bawah `/api/v1` tetap 404 langsung dan melalui proxy. Gunakan API_PORT yang sama ketika membangun dan menjalankan web. |

**Kontrak dan CI.** Validator OpenAPI lulus untuk 1.816 contoh termasuk galat berulang, JSON/YAML setara, dan hasil `pnpm contracts` identik per bita. Pemeriksaan SQLite dan konfigurasi Compose lulus. [Workflow manual](../../.github/workflows/verify.yml) kini memeriksa kedua validator dan perubahan tipe. Riwayat Git tidak tersedia di direktori kerja. GitHub Actions belum dijalankan dan pengujian lokal memakai PostgreSQL langsung, tanpa Docker. UI tidak diubah. Belum diuji pada peramban, perangkat fisik atau layanan eksternal. Klaster pengujian dihentikan. Database dan volume pengguna tidak disentuh.

### Serah terima ke Sprint 02

1. Ikuti [README](../../README.md) untuk menambahkan kredensial runtime lokal dan menerapkan 002 sebelum menjalankan demo lama. Pastikan kapasitas disk cukup. Verifikasi sesi ini menggunakan konfigurasi uji sementara.
2. Mulai dari RK-01/02/04 pada [roadmap](ROADMAP.md). Selaraskan operasi registrasi, verifikasi email, kirim ulang, onboarding dan ruang terakhir dengan D-01/02. Perbarui JSON, YAML, contoh, validator dan tipe bersama bila kontrak berubah.
3. Tambahkan migrasi sesudah 002 dan izin paling kecil yang diperlukan operasi baru. Login runtime kini hanya dapat membaca proyeksi demo di skema rk. Sesuaikan pemeriksaan hak dan tes penolakan untuk setiap izin baru. Implementasikan verifikator nyata dan pemuatan status terbaru dari server sebelum membuka rute produk.
4. Pertahankan rincian Deferred sesuai waktu peninjauannya. A07–A09 harus diuji lagi saat kas dan media diterapkan. Perubahan kebijakan belum mengubah tabel produk lama.

## Arsip audit sebelum Sprint 01 · 29 Desember 2026

Bagian berikut menyimpan kondisi dan pertanyaan saat audit. Untuk tindak lanjut, gunakan status terbaru di atas.

**Starter dapat dibangun dan diuji dengan data fiktif.** Saat ini **0 dari 33 modul memenuhi kriteria rilis** dan **0 dari 197 operasi produk terpasang di NestJS**. Hanya dua rute lokal yang aktif. Risiko paling mendesak adalah penggunaan kredensial migrasi oleh API dan belum adanya pemeriksaan sesi serta izin objek. Uji transaksi sebagai pemilik skema belum membuktikan isolasi pengguna.

| Cakupan | Modul | Operasi yang direncanakan | Status |
|---|---:|---:|---|
| P0 · Pengalaman awal | 14 | 77 | Belum diimplementasikan |
| P1 · Keuangan dan aktivitas bersama | 11 | 86 | Belum diimplementasikan |
| P2 · Riwayat dan saran | 8 | 34 | Belum diimplementasikan |

**Lanjut dari sini.** Tinjau [rencana Sprint 01](ROADMAP.md#sprint-01) dan [keputusan sebelum P0](DECISIONS.md#urutan-peninjauan). Saat pekerjaan pengembangan disetujui, mulai dari [S01-01](BACKLOG.md#sprint-01) di PostgreSQL 16. Lihat [hasil uji terbaru](#verifikasi-29-desember-2026) dan [riwayat](CHANGELOG.md). Perubahan sesi ini terbatas pada lima berkas tahap 12.

## Kondisi aktual

| Area | Bukti dan batas cakupan |
|---|---|
| Acuan | [01–03](../01-03-Konsep.md) berupa rekonstruksi dalam satu berkas. [PRD](../04-RumahKita-PRD-v1.0.md), [matriks akses](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md) dan [sitemap](../06-RumahKita-Sitemap-dan-Alur-v1.0.md) masing-masing memuat RK-01 sampai RK-33. Detail berstatus draf tetap perlu dibedakan dari instruksi pemilik. |
| Monorepo | [Manifest akar](../../package.json) v0.1.0, dua aplikasi dan tiga paket di [workspace](../../pnpm-workspace.yaml). Spesifikasi dependensi langsung dan pengembangan keenam manifest termasuk akar cocok dengan [lockfile](../../pnpm-lock.yaml). Versi terkunci mencakup Next.js 16.5.3, React dan React DOM 19.3.1, NestJS Core 11.2.15, TypeORM 0.3.31, pg 8.23.1, TypeScript 5.9.3 dan openapi-typescript 7.13.0. Capacitor belum terpasang, sesuai urutan web dahulu. |
| Web | App Router hanya menyediakan [halaman demo](../../apps/web/app/page.tsx) di `/`. Pilihan kegiatan hilang saat halaman dimuat ulang. Ada penanganan muat, kosong, gagal, coba ulang dan pembatalan permintaan. [Proxy](../../apps/web/next.config.mjs) hanya meneruskan `health` dan `demo/guides`. Belum ada halaman masuk, pemilih ruang atau penanganan sesi. |
| UI | [Brand dan Card](../../packages/ui/index.tsx), [11 token warna dua tema](../../packages/ui/tokens.css), logo dan font lokal Lora serta DM Sans tersedia. [CSS demo](../../apps/web/app/globals.css) masih memakai ukuran piksel dan sebagian warna langsung. Formulir, dialog, navigasi, kontrol pembaca, status akses dan mode lansia belum menjadi komponen bersama. |
| API | [main.ts](../../apps/api/src/main.ts) mengaktifkan `ValidationPipe` dengan transformasi, daftar properti yang diterima dan penolakan properti asing. Mode produksi ditolak. [StarterController](../../apps/api/src/app.module.ts) hanya melayani `GET /api/v1/health` dan `GET /api/v1/demo/guides`. Demo memfilter tiga ID dari [seed](../../database/seeds/dev.sql). RK-13 memerlukan autentikasi, topik, paginasi dan editor tersendiri. |
| Data | [database.ts](../../apps/api/src/database.ts) mendaftarkan satu migrasi, `synchronize: false`, `migrationsRun: false` dan satu entity [Article](../../apps/api/src/article.entity.ts). Skema bawaan koneksi adalah `public` untuk riwayat migrasi, entity menunjuk `rk.articles`. [Compose](../../docker/compose.yaml) hanya menyediakan PostgreSQL 16 di loopback dengan volume persisten. |
| Desain data | [Migrasi 001](../../database/migrations/001-initial.sql) berisi 48 tabel, 116 FK, 62 indeks eksplisit, 3 view, 8 fungsi dan 6 trigger. Sebanyak 37 tabel memakai PK `(space_id, id)`. Kolom, batasan dan indeks di [Kamus](../09/Kamus.md) cocok dengan DDL termasuk FK tambahan sesi. [Atlas](../09/Atlas.html) dan kelima SVG mencakup 48 nama tabel. Diagram merangkum relasi, gunakan DDL untuk FK lintas kelompok. |
| Kontrak | [OpenAPI 3.1](../10/openapi.json) berisi 129 pola rute, 197 operasi unik dan 161 skema. Ada 68 GET, 56 POST, 41 PUT dan 32 DELETE. Seluruh operasi memiliki `x-access` dan `x-tables`. Gabungannya mencakup 48 tabel. Salinan di [Explorer](../10/Explorer.html) cocok dengan JSON. [Tipe bersama](../../packages/contracts/api.generated.ts) identik per bita dengan hasil baru `pnpm contracts`. |

## Temuan dan dampak

Prioritas menunjukkan kapan risiko perlu ditangani. Temuan pada kontrak dan skema menggambarkan risiko implementasi mendatang. Belum ada bukti kebocoran data pada layanan produk.

### Sebelum menghubungkan operasi produk

| Temuan | Dampak dan tindak lanjut |
|---|---|
| **A01 · Lingkungan** | Direktori kerja tidak memuat metadata Git, `.env` atau instalasi dependensi saat audit dimulai. Riwayat dan selisih terhadap commit tidak dapat dinilai. Instalasi dan build berhasil di salinan sementara. Kapasitas disk terbatas dan daemon Docker tidak dapat dihubungi. Ulangi verifikasi pada PostgreSQL 16 di S01-01. |
| **A02 · Batas akses database** | Koneksi aplikasi dan migrasi memakai variabel pengguna yang sama. DDL mencabut hak `PUBLIC`, tetapi belum menyediakan role aplikasi terpisah atau kebijakan RLS lengkap. Penjagaan nama `_dev` berlaku pada seed dan tes, belum pada perintah migrate. Verifikasi target sebelum migrasi. Uji hak minimum dan isolasi konteks pada koneksi yang dipakai ulang di S01-02. |
| **A03 · Identitas dan izin** | Belum ada pemeriksaan sesi, status akun, anggota aktif, pemilik, wali dan tindakan per objek. FK gabungan menjaga relasi data. Indeks Owner aktif hanya menjamin paling banyak satu Owner. Belum ada jaminan selalu ada Owner atau hanya pemilik yang masuk ruang pribadi. Uji transaksi pembuatan, perpindahan dan pencabutan, termasuk ID objek sama di dua ruang. Lihat S01-03 dan RK-01–06. |
| **A04 · Kontrak saat aplikasi berjalan** | [Tipe bersama](../../packages/contracts/index.d.ts) belum menyediakan DTO NestJS dengan validasi per operasi, pemetaan respons dan format galat produk. Contohnya, tipe `postAuthRefresh` tidak meminta header meski OpenAPI mewajibkan cookie dan CSRF lewat `security`. Tipe `Reflection` membolehkan `text?` tanpa memeriksa status. Validasi juga perilaku HTTP di S01-04. |
| **A05 · Verifikasi otomatis** | [Enam tes](../../tests/starter.test.mjs) memeriksa konfigurasi, jumlah dan sebagian isi berkas. Uji proxy mengharuskan persis dua rute. [Workflow](../../.github/workflows/verify.yml) berjalan manual, membuat ulang tipe tanpa membandingkan hasil dan belum menjalankan validator Python. [Smoke](../../scripts/smoke.mjs) hanya memeriksa demo. Saat menambah rute, perbarui daftar yang diizinkan dan pastikan rute lain tetap tertutup. Lihat S01-05. |
| **A06 · Port proxy** | Saat web dibangun dengan port bawaan 3001 lalu dijalankan melalui `next start` dengan port API lain, API langsung merespons tetapi proxy tetap mencoba 3001. Tujuan dari [next.config.mjs](../../apps/web/next.config.mjs) tersimpan di `.next/routes-manifest.json`. Membangun ulang dengan port yang sama seperti saat menjalankan API memulihkan koneksi. Catat di S01-01 dan uji di S01-05. Temuan ini khusus hasil build. |

### Batas kontrak yang perlu diuji di Sprint 01

| Aspek | Bukti | Implikasi untuk tes |
|---|---|---|
| Sesi | [Skema keamanan](../10/openapi.yaml#L11510) membagi operasi menjadi 188 dengan Bearer, 7 tanpa skema keamanan dan 2 dengan cookie **serta** CSRF. | Tentukan kebijakan per metode dan rute. Pemulihan dan OAuth tetap perlu bukti masing-masing. [Refresh dan logout](../10/openapi.yaml#L348) harus gagal jika salah satu syarat hilang. |
| Data untuk otorisasi | Pada seluruh 197 operasi, isi `x-tables` sama dengan daftar pada tag modul. Contohnya, [buat profil anak](../10/openapi.yaml#L641) hanya menyebut `profiles` dan `accounts`, sementara hasilnya `Member` dan pelakunya harus memiliki peran ruang. | Telusuri FK dan `x-access` untuk menetapkan hak minimum. Saat registrasi, `accounts.profile_id` wajib walau [daftar tabel operasi](../10/openapi.yaml#L79) tidak memuat `profiles`. |
| Tindakan per anggota | [Daftar anggota](../10/openapi.yaml#L1003) terbuka untuk anggota aktif. [Member](../10/openapi.yaml#L11649) mewajibkan `role` dan `child`. Matriks RK-06 membedakan izin sendiri dan peran yang dilihat pengelola. | Sepakati atribut publik per pelaku sebelum mengembalikan daftar. Jangan menyamakan `profileId` dengan `members.id`. Lihat D-16. |
| Bukti HTTP | [Panduan API](../10/README.md) mensyaratkan `Cache-Control: no-store` untuk respons personal dan transaksi. Header tersebut belum dinyatakan dalam respons OpenAPI. | Periksa header aktual, bentuk galat dan ketiadaan metadata pada jalur berhasil maupun ditolak. Uji izin di server secara terpisah dari validator skema. |

### Sebelum rilis masing-masing modul

| Lingkup | Selisih yang perlu diselesaikan |
|---|---|
| RK-01–04 | `PostAuthRegisterDto` mewajibkan `displayName`, sedangkan prototipe memintanya setelah daftar. `Session` belum memberi status kelengkapan profil atau ruang terakhir. `GET /me/spaces` memberi daftar ruang tanpa penanda ruang terakhir. Tahap 06 menyebut pengaturan sesi. API menyediakan refresh dan logout perangkat ini, belum ada daftar atau pencabutan sesi perangkat lain. Pastikan cakupannya di D-01 dan D-02. |
| RK-02, 05–07 | Matriks dan sitemap menyebut wali untuk profil kelolaan. `POST /spaces/{spaceId}/children` menyebut Owner atau Admin dengan verifikasi wali terpisah. Contoh pratinjau QR memakai `personal` meski `invites` hanya menerima `core` atau `extended`. `JoinRequest` hanya memuat ID permintaan, ruang dan status. Perlu cara mengenali pemohon secara terbatas. `Member` belum menunjukkan identitas anggota sendiri atau izin efektif. |
| RK-08, 09, 14 | PRD memerlukan pencarian. Daftar diary pribadi hanya menyaring rentang waktu di samping paginasi dan urutan. Delapan skema menerima revisi 0, sedangkan `journals.revision` mulai 1 dan harus positif. Trigger revisi bekerja pada perubahan jurnal, perubahan `journal_grants` saja tidak memicunya. Pastikan penggantian pembaca atomik dan konflik revisi terdeteksi. |
| Privasi jurnal | `bytea` hanya tipe penyimpanan. Perlindungan isi, pengelolaan kunci, persetujuan, antrean dan pembersihan turunan belum tersedia. `read_journal` mengizinkan penulis tanpa syarat ruang serta memeriksa ruang untuk pembaca lewat grant. Rute keluarga tetap harus membuktikan adanya pembagian di ruang tujuan. `read_reflection` memeriksa penulis dan revisi tetapi tidak membaca `consents`. Uji pencabutan saat proses berlangsung. |
| RK-10–13, 21, 23 | Belum ada penjadwal, aturan pengecualian pengulangan, penyimpanan draf lintas ruang atau jendela pembuatan `task_runs`. `Notification` tidak menyebut tujuan dan penandaan dibaca mengembalikan 204. Preferensi hanya memiliki PUT. Tentukan cara memuat pilihan serta membuka sumber setelah validasi ulang. Editor panduan belum dimodelkan. |
| RK-15, 20, 22, 27–31 | Unggahan membawa `purpose`, sedangkan `assets` belum menyimpannya. Perlu cara membuktikan klasifikasi dan mencegah penggunaan ulang media privat. Uji tipe induk, pembaca, waktu buka dan izin langsung Drive. Rute Darurat pribadi perlu dipadankan dengan `recipients` yang terikat anggota satu ruang. `DocumentInput` belum memuat kategori dan `RecipeInput` belum memuat cerita keluarga. |
| RK-16–19 | Sembilan POST mewajibkan `Idempotency-Key`, termasuk pembuatan dompet dan pemindaian struk. Keunikan `transfers.request_key` per ruang belum mencakup hasil sebelum transfer atau perbandingan muatan. Untuk BR-11, [input jajan](../10/openapi.yaml#L13522) hanya berisi nominal dan catatan, [Summary](../10/openapi.yaml#L13191) hanya memuat tiga total. Sumber kategori dan agregasinya belum jelas. `Receipt` belum memuat tanggal dan kategori usulan, DTO konfirmasi belum membawa koreksi tanggal dan item. Konkurensi belum terbukti. |
| RK-24–26, 32–33 | Batas waktu, suara pertama dan siklus leluhur perlu pemeriksaan layanan. Rekap perlu menghitung ulang sumber sah. `suggestions.event_id` wajib dan terhubung ke peserta agenda. Saran pengeluaran, pengasuhan dan liburan belum tercakup penuh. |

### Temuan lintas modul yang dapat direproduksi

- **A07 · Anggaran bulanan, RK-16.** [PUT anggaran](../10/openapi.yaml#L5455) mewajibkan tanggal pertama bulan. Contoh masukan dan keluaran menggunakan 24 Desember. [Indeks unik](../../database/migrations/001-initial.sql#L583) membedakan tanggal lengkap. Dalam satu transaksi uji, dua baris untuk satu ruang dan kategori dengan tanggal 1 dan 24 Desember 2026 sama-sama diterima. Setelah rollback jumlah baris kembali nol. Sebelum sprint 10, sepakati penolakan atau normalisasi tanggal, lalu uji satu anggaran per bulan. Lihat D-13.
- **A08 · Lampiran lintas ruang, RK-09/15/31.** [SharedDiary](../10/openapi.yaml#L12430) memberi ID aset. [Rute konten](../10/openapi.yaml#L4710) menerima ruang pembaca dan ID aset, sedangkan [aset dan lampiran jurnal](../../database/migrations/001-initial.sql#L407) disimpan di ruang pribadi penulis. Dua ruang pribadi berbeda dapat memiliki ID aset sama. Tentukan cara merujuk lampiran secara unik melalui entri dan izin aktif. Uji dua penulis yang berbagi ke keluarga sama, lalu cabut satu izin. Lihat D-11.
- **A09 · Peran anak dan pencatat, RK-06/16/17.** [Batasan anggota](../../database/migrations/001-initial.sql#L64) melarang kombinasi `child` dan `cashier`. BR-10 mengusulkan penunjukan anggota dewasa dengan hak baca. Anak yang telah dewasa dapat tetap menjadi anak dalam keluarga asal. Bedakan kelayakan menjadi pencatat dari perubahan ambang baca. Lihat D-12.

### Acuan UI dan instruksi lama

- [Panduan desain](../07/RumahKita-Design-System-v1.0.md) dan [contoh HTML](../07/RumahKita-Design-System-v1.0.html) memuat identitas, komponen dan status layar. [Prototipe](../08/RumahKita-Prototipe-v1.0.html) menyimulasikan masuk, profil, ruang, QR, agenda, mood, jurnal dan refleksi dalam memori. Arsip berisi 30 PNG, sepuluh keadaan pada tiga lebar. Contoh login 360, beranda pribadi 768 dan diary 1440 ditinjau secara visual.
- Pada pemeriksaan ulang, layar daftar 360, pemilih ruang 768 dan diary 1440 memperlihatkan urutan isian dan pilihan pembaca. Prototipe membatasi contoh tanggal lahir ke 24 Desember 2026 dan menangani perpindahan dengan draf jurnal. Alur draf agenda A ke B, penolakan kamera dan percobaan ulang AI perlu uji tersendiri.
- Tahap 06–07 mengusulkan panel tablet yang dapat ditutup. Prototipe memakai tab bawah hingga 880 px. Pada desktop, sidebar dan lebar konten prototipe 244/1140 px, panduan 248/1120 px. Prototipe memilih satu pembaca tertentu, sedangkan `Audience.selected` mendukung banyak pembaca. Lihat [D-05](DECISIONS.md). Simulasi persetujuan QR dan contoh refleksi tidak menetapkan kewenangan produksi.
- [Tahap 09](../09/README.md) masih merujuk `01_schema.sql` dan jalur tes lama. Ikuti [README akar](../../README.md) dan migrasi TypeORM. Jangan menjalankan DDL awal dua kali. Keterangan server belum tersedia di [tahap 10](../10/README.md) berlaku untuk operasi produk. [Verifikasi tahap 11](../../VERIFIKASI.md) mencatat pengujian PostgreSQL lokal yang lebih baru dari catatan SQLite tahap 09.

## Verifikasi 29 Desember 2026

Pengujian menggunakan Node 24.20.0, pnpm 11.25.0 melalui Corepack dan salinan sementara proyek. Docker Compose v5.7.1 tersedia, tetapi daemon tidak dapat dihubungi. Pengujian integrasi memakai PostgreSQL **18.7** lokal yang tersedia, klaster baru, database khusus `_dev` dan data fiktif. Semua layanan uji telah dihentikan. Tidak ada perubahan pada data pengguna, volume, kode aplikasi, lockfile, migrasi, kontrak atau tipe di direktori kerja.

| Pemeriksaan | Hasil dan batas bukti |
|---|---|
| Cakupan dokumen | **Lulus.** RK-01–33 muncul di PRD, matriks, sitemap dan tag API. Nama serta definisi di Kamus sesuai dengan migrasi 001. Lima ERD memuat 48 tabel. Arsip layar terbaca dengan 10 PNG per lebar. |
| Konsistensi tahap 12 | **Lulus.** Pemeriksaan lokal atas lima dokumen mencocokkan nama dan jumlah operasi tiap RK, pemetaan 18 sprint, lima pekerjaan Sprint 01, A01–A09, D-01–16, U-01–11, format tabel serta tujuan tautan. Pemeriksaan ini dilakukan saat audit dan belum menjadi bagian CI. |
| `pnpm install --frozen-lockfile` | **Lulus.** Spesifikasi dependensi keenam manifest cocok. Unduhan pertama melewati batas waktu. Pengulangan dengan cache sementara dan `--fetch-timeout=240000` berhasil. |
| `pnpm test`, `pnpm contracts`, `pnpm typecheck`, `pnpm build` | **Lulus.** 6/6 tes, perbandingan hasil generator dengan `cmp` identik, empat pemeriksaan TypeScript serta kompilasi API dan web berhasil. |
| `python3 docs/10/validate.py` dan `python3 database/tests/check.py` | **Lulus.** JSON dan YAML setara, 1.816 contoh termasuk galat berulang lolos. Uji SQLite hanya mencakup sebagian relasi dan view. Validator dijalankan dengan FastAPI, PyYAML dan jsonschema beserta dukungan format di lingkungan sementara. |
| `docker compose --env-file .env.example -f docker/compose.yaml config --quiet` | **Lulus** untuk konfigurasi. Container PostgreSQL 16 belum dijalankan pada sesi ini. |
| `pnpm db:migrate` dan `pnpm db:seed` masing-masing dua kali | **Lulus di PostgreSQL 18.7.** Migrasi pertama menambah satu entri, eksekusi kedua tidak menerapkan apa pun. Terbentuk 48 tabel di `rk`. Tiga artikel mempertahankan ID dan waktu pembuatan. |
| `pnpm db:test` dan pemeriksaan A07 | **Tes bawaan lulus.** Transaksi dibatalkan dan tabel profil kembali kosong. [Skrip](../../database/tests/postgres.sql) memakai pemilik skema, satu keluarga dan perubahan ambang usia. Belum mencakup ulang tahun, dua keluarga, dua transaksi bersamaan atau role aplikasi. Uji tambahan A07 menunjukkan perlunya validasi bulan. |
| `pnpm smoke` dan pemeriksaan rute | **Lulus setelah build ulang** dengan `API_PORT` yang sesuai (A06). Halaman utama, health, tiga panduan, API dan proxy terhubung. `GET /api/v1/me` dan `GET /api/v1/guides` menghasilkan 404 baik langsung maupun lewat web. Ini sesuai dengan rute yang belum terpasang. |

**Belum diuji pada sesi ini.** PostgreSQL 16 dan Compose perlu diuji ulang di S01-01. Tidak ada perubahan UI, sehingga pemeriksaan visual terbatas pada referensi. Belum ada uji peramban langsung, pembaca layar, perangkat fisik, beban, audit keamanan independen atau produksi. Workflow GitHub tidak dipicu. Tidak ada koneksi AI atau Drive nyata.

## Verifikasi sesi audit

**Arsip 24 Desember 2026.** Hasil instalasi, kompilasi dan pengujian pada bagian ini merupakan riwayat sesi pertama. Gunakan tabel 29 Desember untuk status terkini.

Node 24.20.0 sesuai rentang proyek. pnpm 11.25.0 dijalankan sementara melalui Corepack. Percobaan instalasi dan kompilasi menggunakan salinan sementara untuk mengisolasi artefak. Tidak ada reset, koneksi ke data keluarga, AI atau Drive.

| Pemeriksaan | Hasil sesi ini |
|---|---|
| Dokumen tahap 12 | **Lulus** untuk nama dan jumlah operasi per modul terhadap tag OpenAPI, total per fase, rujukan lima pekerjaan Sprint 01, cakupan U-01–11, format tabel dan tujuan tautan lokal. |
| `pnpm test` | **Lulus 6/6** setelah percobaan awal terganggu ruang disk. |
| `python3 database/tests/check.py` | **Lulus** untuk subset relasi dan view SQLite dalam memori. |
| `python3 docs/10/validate.py` | **Lulus** di lingkungan Python sementara dengan FastAPI, PyYAML dan jsonschema beserta dukungan format. JSON dan YAML setara, 1.816 contoh JSON termasuk galat berulang lolos. |
| `docker compose --env-file .env.example -f docker/compose.yaml config --quiet` | **Lulus** untuk konfigurasi. Docker Compose v5.7.1 tersedia. Daemon tidak dapat dihubungi. Tidak menjalankan container. |
| `pnpm install --frozen-lockfile` | **Terhenti** dengan `ENOSPC`. Lockfile diterima sebelum penautan dependensi gagal. |
| `pnpm typecheck` dan `pnpm build` | **Terhambat**. Percobaan ulang tidak menemukan `tsc` karena instalasi belum lengkap. Kebenaran kompilasi belum dapat dinilai. |
| `pnpm contracts` | Tidak dijalankan. Kontrak tidak diubah dan generator lokal belum tersedia. Pemeriksaan statis di atas terbatas pada nama. |
| `pnpm db:test` dan `pnpm smoke` | Tidak dijalankan. Tidak ada perubahan DB, database uji terkonfigurasi atau dua aplikasi aktif. Build belum tersedia. [Tes PostgreSQL](../../database/tests/postgres.sql) ditinjau secara statis. |
| Antarmuka dan CI | Tidak ada perubahan UI. Belum menguji aplikasi di peramban, perangkat fisik atau pembaca layar. GitHub Actions tidak dipicu. Belum ada pengujian produksi, beban atau audit keamanan independen. |

Hasil tahap 11 tetap menjadi riwayat terpisah. Saat itu instalasi, tipe, build, migrasi, seed, tes PostgreSQL dan smoke dilaporkan lulus pada Node 24.24.0 dan PostgreSQL 16.16 lokal tanpa Docker.

## Serah terima

1. Periksa kembali [AGENTS.md](../../AGENTS.md), status direktori kerja, kapasitas disk dan lingkungan. Baca juga [instruksi web](../../apps/web/AGENTS.md) dan panduan Next.js terpasang sebelum menulis kode web.
2. Gunakan [backlog](BACKLOG.md) untuk menandai pekerjaan yang benar-benar dimulai. Catat persetujuan dan alasannya di [DECISIONS](DECISIONS.md). Jangan menyimpulkan persetujuan dari contoh desain.
3. Pada akhir sesi, perbarui tanggal, status, modul atau operasi yang terbukti aktif, bukti tes, hambatan dan langkah pertama berikutnya di sini. Tambahkan entri perubahan aktual ke [CHANGELOG](CHANGELOG.md). Sesuaikan [roadmap](ROADMAP.md) bila urutan berubah.
