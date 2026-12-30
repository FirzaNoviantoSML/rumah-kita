# RumahKita · Laporan Sprint 04

**30 Desember 2026 · Accepted oleh Product Owner.** Cakupan meliputi RK-03–06 dan penutupan akun RK-01. Implementasi dan pengujian lokal dipisahkan dari keputusan penerimaan produk. Sprint 05 dimulai setelah persetujuan ini ([Sprint 05](SPRINT-05.md)).

| Status | Hasil |
|---|---|
| Implemented | S04-01–12 tersedia secara lokal dan S04-13 (regresi) terbukti. Ada 10 halaman keluarga dan ruang, penutupan di akun, 24 operasi Sprint 04, migrasi 005–007 dan draf privat yang bisa dipakai modul berikutnya. |
| Tested | Tes unit, integrasi, transaksi nyata, browser, aksesibilitas otomatis, validasi kontrak dan pemeriksaan visual. Batas bukti dicantumkan di bawah. |
| Accepted | Product Owner menerima hasil fungsional Sprint 03. D-19, D-20 dengan penyesuaian, D-21, D-23 dan D-25–33 diterima. D-22 dan D-24 diterima sebagian. D-17 digantikan D-20. Product Owner menerima hasil implementasi, pengujian lokal, dokumentasi dan keputusan teknis Sprint 04 pada 30 Desember 2026. |
| Deferred | Uji integrasi Google dan Apple resmi, evaluasi pustaka OIDC, tinjauan keamanan OIDC dan reuse refresh, pengiriman email nyata serta aturan retensi akhir. Wali dan akun anak berada di luar sprint ini. |
| Blocked | Tidak tersedia kamera dan perangkat fisik, kredensial resmi atau domain Apple, pembaca layar, lingkungan produksi dan eksekusi GitHub Actions. Folder kerja tidak memiliki metadata Git. |

## Kriteria penerimaan

| Kode | Pemeriksaan dan hasil lokal |
|---|---|
| S04-01 | **✓** Keluarga inti dan besar, nama wajib 1–120 karakter setelah trim, lambang lokal dan zona waktu. Pembuatan Owner dan keluarga satu transaksi. Trigger uji memaksa kegagalan saat membuat anggota dan membuktikan tidak ada keluarga tersisa. Ruang pribadi tetap ada. |
| S04-02 | **✓** Nama, jenis, lambang, zona, daftar anggota aktif, peran dan izin efektif diri. Perubahan identitas oleh Owner atau Admin. Layar menampilkan proses muat, hasil kosong yang relevan, galat, konfirmasi dan hasil tindakan. |
| S04-03 | **✓** Daftar ruang dipaginasi, pilihan terakhir diperiksa ulang, tautan langsung memeriksa akses dan penolakan kembali ke ruang sah. Saat pindah, isi lama disembunyikan, respons lama diabaikan. Diuji dengan daftar anggota yang sengaja ditahan. Pencabutan mengembalikan pengguna ke ruang pribadi. |
| S04-04 | **✓** Owner/Admin menerbitkan QR bersama 24 jam. Ganti dan cabut menampilkan konsekuensi. Terbukti melalui gambar QR dan aliran video sintetis. Penolakan kamera dan kamera tidak tersedia disimulasikan. Pratinjau hanya nama dan jenis. |
| S04-05 | **✓** Pending, approved, rejected, cancelled dan expired. Status permintaan hanya untuk pemohon dan pengelola yang berhak. Uji kirim berulang, dua pemohon, tolak dan ajukan ulang, larangan keputusan sendiri, laju, QR lama dan balapan dua Admin. Saat menunggu, ruang pribadi tetap tersedia. |
| S04-06 | **✓** Daftar dan detail sesuai D-16. Anggota biasa hanya melihat ID anggota dan nama. Pengelola melihat peran. Kelayakan transfer hanya untuk Owner. Keluar, dikeluarkan dan kembali menggunakan ID baru tanpa memulihkan peran atau draf lama. |
| S04-07 | **✓** Tunjuk dan cabut Admin sebagai Owner, larangan D-32, isolasi per keluarga, audit terbatas dan penegakan pada permintaan berikutnya. Tidak ada pemberian akses privat atau wali dari peran keluarga. |
| S04-08 | **✓** Verifikasi ulang per sesi saat pengajuan, calon aktif dewasa, batas 24 jam, tolak, batal, kedaluwarsa, persetujuan penerima dan alih atomik. Dua pengajuan serta dua persetujuan serentak masing-masing menghasilkan satu keberhasilan. Mantan Owner menjadi Member. |
| S04-09 | **✓** Konfirmasi keluar, Member dan Admin boleh keluar, Owner aktif ditolak. Tautan lama ditolak, profil dan ruang pribadi tetap ada. Fungsi database read_journal masih mengembalikan entri fiktif hanya kepada penulis setelah keluar. UI diary belum aktif. |
| S04-10 | **✓** Owner terverifikasi ulang mengarsipkan setelah konfirmasi. QR, pending dan transfer berhenti, aktivitas ditolak, Owner dapat memulihkan. Tidak ada penghapusan permanen. |
| S04-11 | **✓** Simpan otomatis pada formulir baru dan pengaturan, batas 720 jam, isolasi per keanggotaan dan revisi. Dua kegagalan simpan yang disimulasikan mempertahankan isian. Sesudah percobaan berikutnya draf hanya pulih di asal. |
| S04-12 | **✓** Verifikasi ulang, tolak penutupan saat masih memiliki dua lalu satu keluarga, terima setelah seluruh transfer. Akun dinonaktifkan, profil ditandai closed, keanggotaan dan sesi berakhir. Diuji juga melalui browser dengan akun fiktif. |
| S04-13 | **✓** Regresi Sprint 01–03 (klarifikasi Product Owner: pengujian regresi, bukan fitur). Bukti yang sudah ada dan tidak terdampak perubahan source setelahnya: `pnpm test` 14 tes akar dan 19 API (akses, OIDC), skrip SQL `pnpm db:test` ditambah 53 tes Node lulus (4 tes konkurensi Sprint 03 hanya berjalan di mode commit), mode commit 46/46 (36 Sprint 03 dan 10 Sprint 04) pada basis terisolasi, E2E 84/84 langkah (21 langkah akun Sprint 02–03 per mesin pada Chromium, Firefox dan WebKit), `pnpm smoke` dan `pnpm smoke:proxy`, migrasi 004 ke 007 dengan akun dan sesi lama yang tetap berfungsi, validator kontrak. Tidak ada regresi yang belum diselesaikan. Dua temuan regresi selama sprint (trigger Owner di migrasi 007 dan label riwayat di migrasi 006) diperbaiki dan diuji ulang. Keterbatasan: lihat bagian [Batas](#batas-keputusan-dan-pekerjaan-tersisa), termasuk belum ada uji Google atau Apple resmi, perangkat fisik, pembaca layar dan GitHub Actions. |

## Operasi API

**48 dari 215 operasi produk aktif.** Sprint 02 menyumbang 10, Sprint 03 menambah 14 dan Sprint 04 menambah 24. Rute yang tercatat ketika NestJS mulai cocok satu per satu dengan penanda x-sprint. Bootstrap health, demo dan penyedia tiruan di luar hitungan. Awalan semua jalur di bawah adalah `/api/v1`. Enam operasi menambah kontrak. Delapan belas lainnya mengaktifkan rancangan yang sudah ada.

| Metode | Jalur | Fungsi | Kontrak |
|---|---|---|---|
| DELETE | `/me/account` | Tutup akun | Diaktifkan |
| POST | `/spaces` | Buat keluarga | Diaktifkan |
| GET | `/spaces/{spaceId}` | Detail ruang dan izin sendiri | Diaktifkan |
| PUT | `/spaces/{spaceId}` | Ubah keluarga | Diaktifkan |
| DELETE | `/spaces/{spaceId}` | Arsipkan keluarga | Diaktifkan |
| GET | `/spaces/{spaceId}/members` | Anggota aktif | Diaktifkan |
| DELETE | `/spaces/{spaceId}/members/{memberId}` | Keluarkan anggota | Diaktifkan |
| GET | `/spaces/{spaceId}/members/{memberId}` | Detail anggota | Baru |
| POST | `/spaces/{spaceId}/leave` | Keluar dari keluarga | Diaktifkan |
| POST | `/spaces/{spaceId}/invites` | Terbitkan QR satu ruang | Diaktifkan |
| DELETE | `/spaces/{spaceId}/invites/{inviteId}` | Cabut QR dan permintaan tertunda | Diaktifkan |
| POST | `/invites/preview` | Tinjau undangan | Diaktifkan |
| POST | `/join-requests` | Ajukan keanggotaan | Diaktifkan |
| GET | `/me/join-requests` | Lihat status permintaan sendiri | Diaktifkan |
| GET | `/spaces/{spaceId}/join-requests` | Daftar permintaan keluarga | Diaktifkan |
| PUT | `/spaces/{spaceId}/join-requests/{requestId}/decision` | Putuskan permintaan | Diaktifkan |
| PUT | `/spaces/{spaceId}/members/{memberId}/role` | Ubah peran | Diaktifkan |
| POST | `/spaces/{spaceId}/ownership` | Ajukan transfer Owner | Diaktifkan |
| GET | `/spaces/{spaceId}/audit` | Riwayat perubahan operasional | Diaktifkan |
| GET | `/me/archived-spaces` | Daftar arsip keluarga | Baru |
| POST | `/spaces/{spaceId}/restore` | Pulihkan keluarga | Baru |
| PUT | `/spaces/{spaceId}/ownership/{transferId}` | Jawab atau batalkan transfer | Baru |
| GET | `/spaces/{spaceId}/drafts/{draftKey}` | Baca draf | Baru |
| PUT | `/spaces/{spaceId}/drafts/{draftKey}` | Simpan draf | Baru |

Lihat [OpenAPI](../10/README.md), [contoh interaktif](../10/Explorer.html) dan [matriks izin aktual](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md). Hanya pengelola boleh membaca audit operasional. Owner tidak mewarisi diary, Drive, kas, dokumen pribadi maupun kesehatan. Admin hanya dapat mengeluarkan Member. Hak efektif diperoleh dari server. Pengalihan dan arsip membutuhkan verifikasi ulang per sesi, seperti penutupan akun.

## Cakupan modul

**2 dari 33 modul memenuhi kriteria fungsional lengkap yang dapat dibuktikan pada tingkat modul**, RK-03 dan RK-05. Untuk RK-03 kelangsungan akses diary dibuktikan langsung di PostgreSQL. Untuk RK-05 pemindaian positif memakai video sintetis dan gambar dari QR produk. Kesiapan perangkat fisik belum dibuktikan. RK-04 tetap sebagian karena U-04 memerlukan kas dan agenda yang belum aktif. Jumlah ini tidak menyatakan penerimaan formal Sprint 04.

| Modul | Aktif / kontrak | Status dan batas |
|---|---:|---|
| RK-01 · Autentikasi | 21 / 22 | Sebagian. Penutupan diuji, akun anak dan integrasi penyedia resmi tertunda. |
| RK-02 · Profil | 2 / 5 | Sebagian. Onboarding tersedia. Profil anak dan klaim belum aktif. |
| RK-03 · Keluarga | 10 / 10 | Implemented dan Tested. Keluar, akses, peran, transfer dan arsip teruji. |
| RK-04 · Pindah ruang | 4 / 4 | Sebagian. Pindah ruang dan draf teruji. U-04 perlu diulang dengan sumber kas dan agenda. |
| RK-05 · Undangan QR | 7 / 7 | Implemented dan Tested. QR, pengajuan dan keputusan teruji. |
| RK-06 · Hak akses | 4 / 6 | Sebagian. Peran keluarga teruji. Wali, U-01 dan U-09 perlu modul terkait. |
| RK-07 · Beranda adaptif | 0 / 1 | Belum aktif. Kartu kosong berlabel Segera. |
| RK-08 · Daily Mood | 0 / 8 | Belum aktif. |
| RK-09 · Diary | 0 / 8 | Belum aktif. |
| RK-10 · Kalender | 0 / 6 | Belum aktif. |
| RK-11 · Hari spesial | 0 / 5 | Belum aktif. |
| RK-12 · Notifikasi | 0 / 4 | Belum aktif. |
| RK-13 · Panduan | 0 / 5 | Belum aktif. Demo terpisah. |
| RK-14 · Refleksi AI | 0 / 4 | Belum aktif. |
| RK-15 · Google Drive | 0 / 10 | Belum aktif. |
| RK-16 · Keuangan | 0 / 16 | Belum aktif. |
| RK-17 · Uang jajan | 0 / 6 | Belum aktif. |
| RK-18 · Tabungan | 0 / 6 | Belum aktif. |
| RK-19 · Scan struk | 0 / 4 | Belum aktif. |
| RK-20 · Kenangan | 0 / 9 | Belum aktif. |
| RK-21 · Liburan | 0 / 10 | Belum aktif. |
| RK-22 · Darurat | 0 / 6 | Belum aktif. |
| RK-23 · Tugas | 0 / 7 | Belum aktif. |
| RK-24 · Belanja | 0 / 6 | Belum aktif. |
| RK-25 · Voting | 0 / 6 | Belum aktif. |
| RK-26 · Silsilah | 0 / 3 | Belum aktif. |
| RK-27 · Kesehatan | 0 / 6 | Belum aktif. |
| RK-28 · Dokumen | 0 / 6 | Belum aktif. |
| RK-29 · Resep | 0 / 7 | Belum aktif. |
| RK-30 · Kapsul waktu | 0 / 5 | Belum aktif. |
| RK-31 · Rekaman suara | 0 / 3 | Belum aktif. |
| RK-32 · Rekap keluarga | 0 / 2 | Belum aktif. |
| RK-33 · Saran lanjutan | 0 / 2 | Belum aktif. |

## Data dan hak akses

PostgreSQL 16.16 lokal, TypeORM dengan `synchronize: false`, migrasi manual dan login terpisah. [ERD](../09/README.md) dan [kamus](../09/Kamus.md) mencatat kolom, relasi serta batasan. Migrasi 001–004 tetap utuh.

| Migrasi | Dampak |
|---|---|
| [005](../../database/migrations/005-families.sql) | Tambah lambang, tabel transfer dan draf. Gunakan ulang spaces, members, invites, join_requests, audit_log dan indeks unik yang relevan. Tambah pembatas satu QR terbuka dan satu transfer tertunda per keluarga, izinkan ajukan ulang setelah penolakan dan periksa keberadaan Owner pada akhir transaksi. |
| [006](../../database/migrations/006-request-privacy.sql) | Batasi label keluarga pada riwayat permintaan. Pengguna yang ditolak atau sudah kehilangan akses tidak bisa mengikuti perubahan nama lewat riwayat. |
| [007](../../database/migrations/007-deferred-owner.sql) | Pemeriksaan Owner pada akhir transaksi berjalan dengan hak fungsi dan search_path tetap. Login aplikasi mendapat EXECUTE tambahan hanya untuk family_action dan family_list. Tidak ada hak baru untuk membaca tabel atau memanggil fungsi bantu. |

| Pelaku | Izin keluarga aktif | Batas |
|---|---|---|
| Owner | Kelola identitas, QR, permintaan, peran, anggota, audit, transfer dan arsip. Pulihkan arsip sendiri. | Tidak boleh keluar sebelum transfer. Alih dan arsip memerlukan verifikasi ulang 5 menit pada sesi yang sama. |
| Admin | Ubah identitas, kelola QR, tinjau permintaan, lihat peran dan audit, keluarkan Member atau keluar sendiri. | Tidak boleh mengubah peran, mengeluarkan Admin atau Owner, mengalihkan, mengarsipkan, menaikkan izin atau menjadikan diri wali. |
| Member | Lihat keluarga, izin sendiri, nama dan ID publik anggota, keluar sendiri. | Tanpa email, tanggal lahir, status kelolaan, peran orang lain, audit atau daftar permintaan. |
| Penerima transfer | Terima atau tolak permintaan yang ditujukan kepadanya. | Keanggotaan, usia minimal 18 tahun, status akun dan pengalih diperiksa lagi sebelum alih. |
| Pemohon | Pratinjau dari QR sah, ajukan dan pantau status sendiri. | Tanpa daftar anggota, keputusan sendiri atau akses keluarga selama menunggu. |
| Semua peran | Draf sendiri selama 30 hari sejak perubahan, hanya saat keanggotaan asal sah. | Akses pribadi tidak berpindah karena perubahan peran. Hak pengelola terbatas pada ruang terkait. |

Database menyimpan hash undangan. API membentuk ulang kode dari ID ruang dan undangan dengan kunci server khusus konteks QR bagi pengelola yang sah. Pratinjau mengirim kode di badan POST. Audit hanya mencatat tindakan operasional. ID ruang dan objek diperiksa bersama. Kursor halaman terikat ke sesi, ruang, operasi dan arah urutan.

## Verifikasi lokal

Lingkungan memakai Node 24.20.0, pnpm 11.25.0, Next.js 16.5.3 dan Playwright 1.66.1. Layanan lokal khusus sesi memakai PostgreSQL di 55484 dan Mailpit di 11084/18084. Pengujian memakai identitas fiktif unik. Email dibersihkan per ID setelah verifikasi penerima. Tidak ada tindakan destruktif yang tidak disengaja.

| Pengujian | Bukti |
|---|---|
| `pnpm test` | 14/14 tes akar dan 19/19 API. Termasuk fondasi, akses, OIDC dan penolakan mode mock di produksi. |
| `pnpm typecheck`, `pnpm build` | Lulus. API dan web dibangun, 22 entri rute Next termasuk halaman bawaan tidak ditemukan. |
| `pnpm db:test` | Skrip SQL lulus. Dari 57 hasil Node, 53 lulus dan empat uji konkurensi Sprint 03 dilewati dalam mode rollback. |
| `RK_TEST_COMMIT=1` | 46/46 lulus pada rk04_integration_dev, termasuk keempat kasus di atas. 36 hasil Sprint 03 dan 10 Sprint 04 termasuk tes induk. |
| `pnpm smoke`, `pnpm smoke:proxy` | Lulus. Web 3000, API 3001, proxy, batas rute dan tiga panduan. Proxy pulih pada permintaan pertama setelah upstream hidup. |
| `pnpm contracts` | Hasil regenerasi sama per bita. Salinan Explorer diperiksa terhadap JSON. |
| `python3 docs/10/validate.py` | JSON dan YAML setara, 33 modul, 145 jalur, 215 operasi unik, 186 skema dan 1.980 contoh termasuk respons gagal yang berulang. |
| `python3 database/tests/check.py` | Lulus untuk subset SQLite di memori. Perilaku transaksi dan izin diuji terpisah di PostgreSQL. |
| Workflow | .github/workflows/verify.yml sudah ada. Job e2e tiga peramban memakai Mailpit lokal job secara eksplisit. Sintaks diperiksa. Eksekusi GitHub Actions belum diuji. |

**Integrasi dan migrasi.** Pada rk04_final_dev kosong, 001–007 membentuk 53 tabel di rk. Pada rk04_previous_dev dengan 004, akun, profil dan sesi fiktif aktif, hanya 005–007 diterapkan. Hasil auth_me tetap sama dan role aplikasi berhasil merotasi sesi lama lewat auth_rotate. Pengulangan di kedua basis tidak menerapkan migrasi tambahan. Trigger gagal yang sengaja dipasang dalam transaksi uji membuktikan rollback pembuatan keluarga. Batas Owner diuji juga dengan memaksa pemeriksaan constraint sebelum commit.

[Integrasi Sprint 04](../../apps/api/tests/sprint04.mjs) mencakup dua keluarga inti, dua keluarga besar, anggota lintas ruang, pemohon tanpa keluarga, dua Admin, perubahan peran, izin positif dan negatif, duplikasi, penolakan dan pengajuan kembali, kedaluwarsa, pencabutan, arsip, pemulihan, penutupan akun dan batas laju. Setelah keluar dan masuk kembali, ID anggota berubah. Draf lama tidak dapat dibuka. Tes diary memakai data fiktif di database. Tidak ada implementasi agenda, kas atau diary baru.

| Perlombaan transaksi nyata | Hasil HTTP |
|---|---|
| Dua Admin menyetujui permintaan sama | 200 dan 409, satu keanggotaan |
| Dua pengajuan transfer di keluarga sama | 200 dan 409, satu pengajuan tertunda |
| Dua penerimaan transfer sama | 200 dan 404, satu Owner baru |

Regresi Sprint 03 mencakup reset, callback OAuth, penautan identitas dan refresh serentak. Di browser, cookie sesi tetap bisa dipakai setelah semua tab ditutup. Pemulihan memakai konteks Playwright baru dari `storageState`. Salinan cookie sebelum logout tetap ditolak setelah sesi dicabut. Pengujian ini tidak membuktikan perilaku proses browser yang dimatikan, pemulihan profil oleh sistem operasi atau perangkat fisik. Beberapa tab juga diuji tanpa Web Locks dan BroadcastChannel.

### Pemeriksaan keamanan fungsi migrasi 007 (pemulihan, 30 Desember 2026)

Dibaca langsung dari katalog PostgreSQL 16.16 pada basis `rk04_final_dev` (klaster sesi, port 55484, hanya kueri baca):

| Fungsi | SECURITY DEFINER | search_path tetap | EXECUTE login aplikasi | EXECUTE PUBLIC |
|---|---|---|---|---|
| `require_family_owner` | ya (007) | `pg_catalog, rk, pg_temp` | tidak | tidak |
| `family_action`, `family_list` | ya | sama | ya (satu-satunya tambahan) | tidak |
| `record_family`, `family_member`, `end_membership`, `expire_family` | tidak, dipanggil dari fungsi definer | sama | tidak | tidak |

Pemilik semua fungsi adalah pemilik migrasi. Login aplikasi bukan superuser, tanpa BYPASSRLS, dan hanya punya satu hak tabel (`SELECT` pada `rk.demo_guides`). Pemilik migrasi pada klaster uji ini superuser karena binari tertanam. Di lingkungan nyata gunakan pemilik non-superuser. Pemeriksaan ini belum menjadi tes otomatis. Kandidat tes `database.test.ts` untuk sprint berikutnya.

**Catatan kriteria.** Product Owner mengklarifikasi pada 30 Desember 2026 bahwa S04-13 adalah pengujian regresi, bukan fitur produk. Kriteria ditambahkan di atas dengan bukti yang sudah ada.

## Peramban dan aksesibilitas

`pnpm e2e all` lulus **84/84 langkah pada build akhir**. Setiap mesin menjalankan 21 langkah akun dan 7 langkah keluarga. Pengulangan lengkap dilakukan setelah perbaikan pembacaan gambar QR di Firefox.

| Mesin Playwright | Hasil | Pemeriksaan tambahan |
|---|---|---|
| Chromium | 28/28 | axe, tangkapan layar dan tiga alur tambahan di skrip terpisah |
| Firefox | 28/28 | Pemindaian berkas dengan 30 kode acak pada masing-masing dari empat ukuran |
| WebKit | 28/28 | Uji pengembalian fokus setelah Escape dan alur QR dengan gambar |

- Akun meliputi OTP, onboarding, pemulihan kata sandi, pembatalan, benturan email, penautan, dua profil, rotasi, keluar antartab, 429 dan tampilan responsif. Tiga tab dibuka serentak tanpa navigator.locks dan BroadcastChannel di samping dua tab yang sudah aktif.
- Keluarga meliputi draf setelah muat ulang, navigasi keyboard, gambar QR, izin kamera ditolak atau tidak tersedia, status pemohon, keputusan, penunjukan Admin, respons tertahan saat pindah ruang, pencabutan saat halaman terbuka, tautan lama, arsip dan pemulihan dengan penyedia lokal. Konsol dan galat hydration diperiksa. Kegagalan jaringan 401/403/404 yang sengaja dipicu saat penolakan akses dikecualikan dari pemeriksaan konsol alur keluarga.
- [Alur tambahan Chromium](../../scripts/family-workflows.mjs) lulus. Dua respons simpan 409 disimulasikan, data tetap di asal dan bisa disimpan lagi. Video sintetis mengalirkan QR asli aplikasi ke pembaca kamera dan track berhenti setelah pemindaian. Penerima menyetujui transfer lalu akun mantan Owner ditutup dan aksesnya ditolak.
- Ketiga mesin memeriksa 10 layar pada lebar 360, 768 dan 1440 px dalam dua tema. Tidak ada gulir mendatar. Tab, Shift+Tab, Escape, fokus kembali ke pembuka, Enter dan konfirmasi diuji pada dialog pembuatan.
- Di Chromium, axe-core 4.14.1 melaporkan **0 pelanggaran pada 120 kombinasi**. Sepuluh layar × dua tema × enam keadaan, yaitu tiga lebar utama, reflow 320 px, emulasi zoom 200% pada 720×450 dengan skala perangkat 2 dan teks 200% di lebar 360. Cakupan mencakup WCAG 2.0/2.1 A dan AA, 2.2 AA dan best-practice. Pengujian otomatis ini belum membuktikan seluruh kriteria WCAG.

### Tangkapan layar

Bukti berikut diambil di Chromium dengan data fiktif. Area QR dan kolom kode disamarkan saat pengambilan. Tinggi viewport diperluas untuk menangkap isi hingga bawah tanpa tertutup navigasi tetap.

| Layar | Ponsel terang | Tablet terang | Desktop terang | Desktop 1440 |
|---|---|---|---|---|
| Pemilih ruang | [360](screenshots/sprint04-ruang-360-light.jpg) | [768](screenshots/sprint04-ruang-768-light.jpg) | [1440](screenshots/sprint04-ruang-1440-light.jpg) | [Gelap](screenshots/sprint04-ruang-1440-dark.jpg) |
| Buat keluarga | [360](screenshots/sprint04-baru-360-light.jpg) | [768](screenshots/sprint04-baru-768-light.jpg) | [1440](screenshots/sprint04-baru-1440-light.jpg) | [Gelap](screenshots/sprint04-baru-1440-dark.jpg) |
| Beranda keluarga | [360](screenshots/sprint04-keluarga-360-light.jpg) | [768](screenshots/sprint04-keluarga-768-light.jpg) | [1440](screenshots/sprint04-keluarga-1440-light.jpg) | [Gelap](screenshots/sprint04-keluarga-1440-dark.jpg) |
| Daftar anggota | [360](screenshots/sprint04-anggota-360-light.jpg) | [768](screenshots/sprint04-anggota-768-light.jpg) | [1440](screenshots/sprint04-anggota-1440-light.jpg) | [Gelap](screenshots/sprint04-anggota-1440-dark.jpg) |
| Detail anggota | [360](screenshots/sprint04-detail-360-light.jpg) | [768](screenshots/sprint04-detail-768-light.jpg) | [1440](screenshots/sprint04-detail-1440-light.jpg) | [Gelap](screenshots/sprint04-detail-1440-dark.jpg) |
| Undangan | [360](screenshots/sprint04-undangan-360-light.jpg) | [768](screenshots/sprint04-undangan-768-light.jpg) | [1440](screenshots/sprint04-undangan-1440-light.jpg) | [Gelap](screenshots/sprint04-undangan-1440-dark.jpg) |
| Pratinjau | [360](screenshots/sprint04-gabung-360-light.jpg) | [768](screenshots/sprint04-gabung-768-light.jpg) | [1440](screenshots/sprint04-gabung-1440-light.jpg) | [Gelap](screenshots/sprint04-gabung-1440-dark.jpg) |
| Status permintaan | [360](screenshots/sprint04-status-360-light.jpg) | [768](screenshots/sprint04-status-768-light.jpg) | [1440](screenshots/sprint04-status-1440-light.jpg) | [Gelap](screenshots/sprint04-status-1440-dark.jpg) |
| Kelola peran | [360](screenshots/sprint04-peran-360-light.jpg) | [768](screenshots/sprint04-peran-768-light.jpg) | [1440](screenshots/sprint04-peran-1440-light.jpg) | [Gelap](screenshots/sprint04-peran-1440-dark.jpg) |
| Pengaturan | [360](screenshots/sprint04-pengaturan-360-light.jpg) | [768](screenshots/sprint04-pengaturan-768-light.jpg) | [1440](screenshots/sprint04-pengaturan-1440-light.jpg) | [Gelap](screenshots/sprint04-pengaturan-1440-dark.jpg) |

## Temuan dan perbaikan

| Temuan | Perubahan dan verifikasi |
|---|---|
| Trigger Owner gagal pada akhir transaksi dengan login terbatas | Migrasi 007 memindahkan pemeriksaan ke hak fungsi dengan jalur pencarian tetap. Registrasi, pembuatan, rollback dan commit diuji ulang. |
| Riwayat lama dapat menampilkan nama keluarga terkini | Migrasi 006 membatasi label. Integrasi memeriksa penolakan dan pencabutan. |
| Pemindaian di Firefox kadang tidak membuka pratinjau | Sebelum perbaikan, 10 dari 30 QR acak ukuran 216 px gagal dalam uji terpisah. Gunakan kisi 41 kotak dengan lima piksel per kotak, lalu coba skala lain secara lokal jika pembacaan pertama gagal. Uji akhir pembacaan dengan pratinjau simulasi lulus 120/120 pada 205, 216, 246 dan 287 px. E2E juga memakai pratinjau API asli. |
| Setelah Escape, fokus WebKit bisa lepas dari tombol | Tombol bersama menyimpan fokus pemicu. Tes tiga mesin memeriksa fokus kembali ke Buat keluarga. |
| Ada peringatan pola input dan permintaan ikon pada penyedia tiruan | Perbaiki pola input Chromium dan gunakan ikon lokal yang diizinkan CSP di Firefox. Pemeriksaan konsol diulang. |
| Nama pengguna uji OAuth yang sama bisa dipakai ulang antarperamban | Persona unik per mesin dan run. URL Mailpit lokal diwajibkan secara eksplisit. Workflow menjalankan pengujian pemulihan proxy saat port API masih kosong. |

**Konflik dokumen.** Pratinjau awal berupa Space penuh dengan contoh ruang pribadi diganti nama dan jenis keluarga. Representasi anggota dipisahkan menurut D-16. Bukti persetujuan transfer bebas diganti jawaban penerima dari sesinya sendiri. Batas unik historis pada satu pemohon per QR disesuaikan dengan D-33. Contoh persetujuan otomatis di prototipe tidak dipakai. D-05 mendasari navigasi bawah ponsel, panel tablet yang bisa ditutup, sidebar 248 px dan lebar isi maksimal 1120 px. Modul mendatang tetap bertanda Segera sesuai D-18.

## Batas, keputusan dan pekerjaan tersisa

- Tidak ada keputusan bisnis baru yang harus disetujui agar alur lokal dapat diuji. Tinjauan hasil Sprint 04 masih diperlukan. **Sprint 05 belum dimulai.**
- Selama aturan retensi akhir D-31 ditunda, arsip tetap memiliki Owner untuk pemulihan. Penutupan akun ditolak selama pengguna masih memiliki keluarga termasuk arsip. Pulihkan dan alihkan terlebih dahulu. Penutupan menonaktifkan akses tanpa menghapus permanen data pribadi. Identitas visual keluarga memakai empat lambang lokal.
- Draf disimpan sebagai teks melalui fungsi terbatas. Batas 720 jam memutus akses. Pembersihan fisik draf, reset kata sandi dan riwayat sesuai retensi belum dijadwalkan. Status kedaluwarsa diperhitungkan saat membaca dan diperbarui saat tindakan terkait.
- Otorisasi server berlaku tiap permintaan. Pemeriksaan ulang halaman aktif dilakukan sekitar lima detik sekali serta saat kembali terlihat. Daftar ruang dimuat ulang berkala. Saat pindah, tampilan lama segera disembunyikan. Belum ada pemberitahuan perubahan waktu nyata. Daftar dipaginasi di API, tetapi web mengambil seluruh halaman. Uji beban dan optimasi keluarga besar masih perlu.
- Batas pengajuan bergabung 10 per profil per menit berlaku per proses. Tinjau pembatas terdistribusi sebelum skala multiproses. Kebijakan penggunaan ulang refresh token dan tinjauan OIDC mengikuti D-22/24.
- Belum diuji dengan Google atau Apple resmi, email keluar, HTTPS produksi, kamera fisik, browser ponsel asli, pembaca layar, pengelola kata sandi, zoom menu browser, audit keamanan independen atau GitHub Actions. Tidak ada koneksi Drive, AI atau produksi. Folder kerja tidak memiliki riwayat Git sehingga selisih terhadap commit tidak dapat dihitung.

## Menjalankan dan menguji

Gunakan Node 24 dan pnpm 11.25.0. Untuk penggunaan lokal lihat [README](../../README.md). Untuk pengujian otomatis gunakan salinan kerja dengan lingkungan khusus, nama proyek Compose unik, basis PostgreSQL 16 baru berakhiran `_integration_dev` dan Mailpit milik run. Jangan arahkan ke inbox atau basis harian.

1. Jalankan `pnpm install --frozen-lockfile` lalu `pnpm env:init`. Khusus lingkungan uji, atur POSTGRES_DB, POSTGRES_PORT yang kosong, MAILPIT_SMTP_PORT=11025, MAILPIT_UI_PORT=18025 dan RK_OAUTH_MODE=mock di .env. Biarkan kredensial acak lokal tetap privat. Pastikan port 3000 dan 3001 kosong. Contoh perintah menggunakan shell POSIX.
2. Pada instalasi Docker Compose baru, jalankan perintah berikut dari akar. Untuk PostgreSQL dan Mailpit yang disediakan sendiri, ganti setup dengan `pnpm db:migrate`, `pnpm db:runtime` lalu `pnpm db:seed`. Jalur lokal tanpa Docker dipakai pada sesi ini.

```sh
export COMPOSE_PROJECT_NAME=rk_s04_$(date +%s)
pnpm run setup
pnpm test
pnpm typecheck
pnpm build
pnpm db:test
RK_TEST_COMMIT=1 node --test apps/api/tests/sprint03.mjs apps/api/tests/sprint04.mjs
pnpm contracts
python3 docs/10/validate.py
python3 database/tests/check.py
pnpm smoke:proxy
pnpm e2e:browsers
```

3. Validator kontrak membutuhkan FastAPI, PyYAML dan jsonschema dengan dukungan format. Mode commit meninggalkan hanya fixture di basis uji khusus. Jalankan `pnpm --filter @rk/api start` dan `pnpm --filter @rk/web exec next start --hostname 127.0.0.1 -p 3000` di dua terminal. Port API saat build dan saat start harus sama.
4. Setelah health merespons, jalankan perintah berikut. Untuk menyertakan axe dan tangkapan layar, tetapkan RK_AXE_PATH ke berkas lokal axe-core/axe.min.js dan RK_SCREENSHOTS ke direktori kosong milik run sebelum menjalankan E2E.

```sh
pnpm smoke
MAILPIT_URL=http://127.0.0.1:18025 RK_OAUTH_MODE=mock pnpm e2e all
RK_OAUTH_MODE=mock node scripts/family-workflows.mjs
```

5. Buka [aplikasi lokal](http://127.0.0.1:3000). Masuk dengan dua akun uji terpisah, buat keluarga di /ruang, terbitkan QR dan ajukan di /gabung dari profil kedua. Setujui dari Undangan, coba peran, draf, pindah ruang dan transfer. Coba arsip dan pulihkan dari /ruang. Uji penutupan hanya pada akun fiktif sekali pakai. Hentikan kedua proses dengan Ctrl+C dan, bila memakai Compose, `pnpm db:stop` dari shell dengan nama proyek yang sama.

## Berkas utama

| Area | Berkas atau direktori |
|---|---|
| Skema dan akses | [Migrasi](../../database/migrations/) 005–007, [database.ts](../../apps/api/src/database.ts), [runtime-role.ts](../../apps/api/src/runtime-role.ts) |
| API | [family.controller.ts](../../apps/api/src/family.controller.ts), [app.module.ts](../../apps/api/src/app.module.ts), [penyedia uji](../../apps/api/src/auth/mock-idp.controller.ts) |
| Web | [Aplikasi](../../apps/web/app/) termasuk keluarga, gabung, ruang, akun, callback OAuth, family.tsx, family-form.tsx, family-tools.tsx, draft.ts, protected.tsx, session.ts, reauth.tsx, shell.tsx, home.tsx dan globals.css. [Proxy](../../apps/web/next.config.mjs), [manifest](../../apps/web/package.json) dan [lockfile](../../pnpm-lock.yaml) |
| Komponen dan kontrak | [UI](../../packages/ui/index.tsx), [tokens.css](../../packages/ui/tokens.css), [tipe API](../../packages/contracts/api.generated.ts), [OpenAPI, Explorer dan validasi](../10/) |
| Tes | [Tes API](../../apps/api/tests/) termasuk sprint04.mjs, database.test.ts dan runtime.mjs, [starter](../../tests/starter.test.mjs), [E2E](../../scripts/e2e.mjs), [keluarga](../../scripts/family-e2e.mjs), [alur tambahan](../../scripts/family-workflows.mjs), [workflow](../../.github/workflows/verify.yml) |
| Acuan | [README](../../README.md), [AGENTS](../../AGENTS.md), [PRD](../04-RumahKita-PRD-v1.0.md), [aturan dan izin](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md), [sitemap](../06-RumahKita-Sitemap-dan-Alur-v1.0.md), [ERD](../09/README.md), [kamus](../09/Kamus.md) dan [tahap 12](./) |
