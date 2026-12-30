# RumahKita · Backlog

## Sprint 07 · Agenda dan Kalender

- [x] Checkpoint A · Migrasi 019–020, API Agenda, hari spesial, dan pengingat. Tes HTTP terarah lulus.
- [ ] Checkpoint B–C · E2E, verifikasi akhir, dan penerimaan Product Owner. [Laporan Sprint 07](SPRINT-07.md).

## Sprint 06 · Checkpoint A–F

- [x] A1 dan A2 diterima. Security closure akun mandiri memakai migrasi 013, ECDSA, enkripsi klien dan fixture diary. [Laporan](PROGRESS.md).
- [ ] Account lifecycle dan privacy · Enrollment Managed Account Deferred. Perlu bukti independen. Profile Only tanpa akses. D-44 tetap diblokir.
- [x] Checkpoint B · Personal Diary privat akun mandiri, CRUD dengan bukti terikat tindakan, pencarian lokal dan antarmuka /diary.
- [x] Implementasi resume · migrasi 015–018, draf privat, pembagian dan pencabutan akses pembaca, mood privat dan refleksi mock. D-46 memilih verifikasi fingerprint di luar aplikasi. [Status kriteria, operasi dan perintah](SPRINT-06.md).
- [x] Checkpoint F · Pengujian lokal selesai. HTTP dan izin basis data, 42 tes dasar, 110 rollback dan 55 commit, tiga browser, 84 langkah regresi umum, 15 langkah anak dan wali, serta 42 pemeriksaan axe. Perintah melanjutkan dan resource uji tercatat di [laporan](SPRINT-06.md#menjalankan-dan-melanjutkan-lokal).
- [x] Product Owner menerima Sprint 06 berdasarkan implementasi dan pengujian lokal. Sprint 07 dimulai.
- [ ] RK-09 · Paginasi untuk koleksi besar serta kebijakan UX ketika isi entri yang telah dibagikan berubah. Versi lama saat ini ditutup sampai penulis menerbitkan versi baru.
- [ ] Review produksi · Distribusi klien, perlindungan XSS, uji perangkat dan audit kriptografi. Penanganan rekaman lama A2 memerlukan keputusan terpisah.

## Backlog teknis dan keamanan (dipertahankan atau ditambahkan 2 Januari 2027)

- [x] **Gate pertama Sprint 06 untuk akun mandiri:** implementasi Diary Vault sesuai [ADR-001](ADR-001-DIARY-VAULT.md) sebelum fitur diary, mood atau refleksi AI apa pun aktif.
- [ ] Pembatas laju terdistribusi sebelum produksi. Mitigasi lockout terarah. Pengujian brute force dan reset PIN berkelanjutan.
- [ ] Riwayat wali dan konversi di layar Riwayat.
- [ ] Migrasi dengan pemilik database bukan superuser dan verifikasi least privilege mendekati produksi.
- [ ] Pengujian layanan eksternal (Google, Apple, email keluar, HTTPS produksi, perangkat fisik, pembaca layar).
- [ ] Tinjauan hukum dan persetujuan anak dan orang tua sebelum produksi. Audit keamanan independen.
- [ ] Jalankan workflow GitHub Actions termasuk `child-e2e.mjs` (ditambahkan, **belum pernah dijalankan**).
- [ ] Tinjau retensi metadata warisan di skema 001 dan akses aktual sebelum migrasi data lama. Mood baru menyimpan nilai, tanggal dan catatan dalam ciphertext.
- [ ] Pembuktian perwalian hukum dan penyelesaian sengketa (Deferred sejak D-04).

## Account lifecycle (Deferred)

Dipindahkan dari S05-13 atas keputusan Product Owner (2 Januari 2027). **Bukan Implemented dan bukan Tested.**

- [ ] Klaim profil tanpa login (D-41): undangan klaim terpisah dari QR keluarga, token sekali pakai, berlaku singkat, terikat profil, identitas pemohon terverifikasi, bukti kepemilikan, persetujuan sesuai usia, tanpa auto merge, atomik, audit. Endpoint `POST .../claim` tetap tidak aktif.
- [ ] Konversi akun kelolaan ke mandiri dibuka kembali (D-44): perlu bukti identitas independen yang tidak dapat dipalsukan wali.
- [ ] Konversi lewat Google dan Apple.
- [ ] Pemulihan akun dewasa (D-42): kode pemulihan milik pengguna, email pemulihan yang sudah terverifikasi, pencabutan sesi, tanpa reset oleh wali atau administrator, tanpa membuka Diary Vault.
- [ ] Tinjauan hukum dan persetujuan anak dan orang tua sebelum produksi.

## Sprint 05

**Partially Accepted** · [SPRINT-05](SPRINT-05.md) · RK-01, RK-02, RK-06 untuk anak. Finalisasi 1 Januari 2027 selesai dan diuji.

- [x] Checkpoint A · migrasi 008, tes hak fungsi migrasi 007 dan 008, tes database.
- [x] Checkpoint B · API, kontrak, tes backend (11 endpoint, 59 dari 221 aktif).
- [x] Checkpoint C · antarmuka (4 halaman baru, 3 peramban, axe 0 pelanggaran).
- [x] Checkpoint D · integrasi dan regresi (commit 59/59, E2E 84/84).
- [x] Checkpoint E · verifikasi akhir dan laporan.
- [x] Finalisasi: wali dua pihak, kategori usia D-37, konversi akun kelolaan ke mandiri, migrasi 009.
- [x] D-39 (wali deklaratif) dan D-43 (di bawah 18 tahun) diimplementasikan. D-40 disetujui sebagai kebijakan dengan ADR, threat model dan PoC. D-41 dan D-42 Deferred ke account lifecycle. Konversi diblokir (D-44).
- [x] Product Owner menerima penutupan keamanan Sprint 05 dengan gate Diary Vault di awal Sprint 06. [Progres](PROGRESS.md#sprint-05--penutupan-keamanan-selesai--2-januari-2027).
- [ ] Utang teknis PIN: pembatas laju terdistribusi, mitigasi lockout terarah, pengujian brute force dan keamanan reset PIN berkelanjutan.
- [ ] **Keputusan Product Owner:** D-36 (konversi ke mandiri dan klaim), D-37 (batas usia tampilan), penegasan D-34 dan D-35.

## Sprint 04

**Accepted oleh Product Owner (30 Desember 2026)** · [Laporan S04-01–13](SPRINT-04.md). S04-13 adalah regresi Sprint 01–03.

- [x] S04-01/02 · Dua jenis keluarga, nama, lambang, detail, izin, pembentukan Owner atomik.
- [x] S04-03 · Banyak ruang, tautan langsung, pemulihan, pencabutan dan respons terlambat.
- [x] S04-04/05 · QR bersama, kamera atau gambar, kode, persetujuan, penolakan, permohonan ulang, pembatalan dan kedaluwarsa.
- [x] S04-06/07 · Data publik dan administratif, pengeluaran, peran serta audit terbatas.
- [x] S04-08 · Transfer 24 jam atomik dengan persetujuan penerima dewasa dan verifikasi pengalih.
- [x] S04-09/10 · Keluar, arsip lunak, blokir aktivitas dan pemulihan.
- [x] S04-11 · Draf privat 30 hari, versi dan keanggotaan asal.
- [x] S04-12 · Tolak penutupan selama memiliki keluarga. Uji penutupan setelah seluruh transfer.
- [x] S04-13 · Regresi Sprint 01–03 tanpa regresi terbuka. Keterbatasan pengujian dicatat.
- [x] Tinjauan Product Owner Sprint 04. Diterima, Sprint 05 disetujui dimulai.

**Technical debt dari Sprint 04.**

- [x] Tes hak database otomatis untuk fungsi migrasi 007 (`apps/api/tests/privileges.mjs`, selesai di Sprint 05 Checkpoint A).
- [ ] Uji migrasi dengan pemilik database bukan superuser. Klaster uji memakai pemilik superuser karena binari tertanam.
- [ ] Verifikasi konfigurasi hak minimum (least privilege) di lingkungan yang mendekati produksi sebelum produksi.
- [ ] Lockout PIN per username (DoS terarah), pembatas laju terdistribusi, riwayat wali di layar Riwayat, GitHub Actions untuk `child-e2e.mjs`.
- [ ] Eksternal dan keamanan sebelum produksi tetap berlaku: Google dan Apple resmi, email keluar, HTTPS, perangkat fisik, pembaca layar, audit independen, GitHub Actions.

## Sprint 03

**Diterima · RK-01/02 lanjutan · Setelah Sprint 02.** Bukti di [Finalisasi Sprint 03](PROGRESS.md#finalisasi-sprint-03). Keputusan D-20 sampai D-24 sudah ditinjau ([keputusan](DECISIONS.md#keputusan-teknis-sprint-03)). D-19 dilaksanakan.

- [x] Lupa dan reset kata sandi: jawaban tidak membedakan alamat, token acak sekali pakai yang hanya disimpan sebagai hash dan kedaluwarsa 30 menit, batas laju, Mailpit lokal, semua sesi dicabut, profil dan ruang tidak disentuh.
- [x] Google dan Apple lewat penyedia uji lokal: state, nonce, PKCE (Google), `form_post` (Apple), verifikasi issuer, audience, tanda tangan dan masa berlaku. Pembatalan, kegagalan dan callback kedaluwarsa tidak membuat sesi. Mode nyata terpisah, tanpa kredensial buatan dan tanpa rahasia di frontend.
- [x] Penautan akun tanpa penggabungan otomatis berdasarkan email, dengan bukti kepemilikan (sesi masuk dan verifikasi ulang). Tidak ada profil atau ruang ganda.
- [x] Daftar perangkat dengan penanda perangkat ini, cabut satu perangkat, keluar dari perangkat lain dan dari semua perangkat. Isolasi antarperangkat, penggunaan ulang refresh token dan pencabutan diuji.
- [x] Verifikasi ulang 5 menit untuk tindakan sensitif, lewat kata sandi atau penyedia.
- [x] Sesi bertahan setelah semua tab ditutup dan setelah simulasi restart dengan Playwright `storageState` tanpa melemahkan CSRF, origin atau cookie (D-20).
- [x] UI `/lupa-sandi`, `/reset`, `/oauth/callback`, `/akun` dan tombol penyedia sesuai sistem desain di 360, 768 dan 1440 px, terang dan gelap, dengan keadaan memuat, galat dan sukses. Komponen baru di `@rk/ui`.
- [x] Migrasi 004, kontrak JSON/YAML/Explorer, DTO dan tipe hasil generasi selaras. Tes regresi Sprint 01–02 dan tes Sprint 03 lulus di PostgreSQL 16.16, E2E di tiga browser.
- [ ] **Google dan Apple dengan kredensial resmi:** ditunda ke tahap integrasi atau staging atas keputusan Product Owner (29 Desember 2026). **Wajib lulus sebelum produksi.** Butuh kredensial resmi dan domain HTTPS.
- [ ] **Job `e2e` di GitHub Actions:** sudah ditulis, belum pernah dijalankan.

Di luar Sprint 03 pada saat peninjauan, lihat hasil lanjutan di atas untuk penutupan akun dan alih Owner (Sprint 04), keluarga, QR dan peran (Sprint 04), akun anak dan pemulihan terlindungi untuk anak (Sprint 05), pembersihan otomatis `rk.password_resets`, pengiriman email nyata.

## Sprint 02

**Selesai · RK-01/02/04 sebagian · Setelah Sprint 01.** Cakupan mengikuti [roadmap](ROADMAP.md#p0--penggunaan-pribadi-dan-keluarga). Bukti di [Finalisasi Sprint 02](PROGRESS.md#finalisasi-sprint-02) dan [Bukti Sprint 02](PROGRESS.md#bukti-sprint-02). D-17 dan D-18 diterima Product Owner, D-19 diterima dengan penyesuaian ([keputusan](DECISIONS.md)).

- [x] Daftar email dengan verifikasi OTP dan kirim ulang (jeda 60 detik, lima per jam), respons sama untuk email baru dan terdaftar.
- [x] Profil, akun, identitas, ruang pribadi dan keanggotaan dibuat atomik. Kegagalan di tengah membatalkan seluruhnya.
- [x] Lanjutkan onboarding yang tertunda, lalu ruang terakhir yang sah atau ruang pribadi. Pencabutan akses membuat ruang jatuh ke ruang pribadi.
- [x] Keluar dan masuk ulang, sesi bertahan setelah muat ulang, refresh antartab tidak menyebabkan keluar, sinyal masuk dan keluar antartab, serah terima CSRF ke tab baru dengan fallback aman.
- [x] Beranda, kerangka, halaman awal dan formulir sesuai sistem desain dan prototipe di 360, 768 dan 1440 px, terang dan gelap, dengan keadaan memuat, kosong, galat dan sukses.
- [x] Halaman awal dan demo selaras. Smoke dan `/demo` diperiksa.
- [x] Formulir dan navigasi di `@rk/ui`: `Sidebar`, `BottomNavigation`, `AccountMenu`, `NavigationItem` tanpa ketergantungan pada router. Router dan sesi tetap di `apps/web`.
- [x] Pesan 429 dengan lama tunggu, konsol bersih, tanpa gulir mendatar pada teks 200%, pemulihan proxy setelah API hidup kembali.
- [x] Pengujian PostgreSQL 16.16, migrasi 003 pada database baru dan yang sudah ada, tiga mesin browser, axe-core, zoom dan reflow.

Di luar Sprint 02: pemulihan sandi, daftar sesi, keluar semua perangkat, verifikasi ulang, Google dan Apple (dikerjakan di Sprint 03), keluarga, QR dan peran (Sprint 04), akun anak (Sprint 05). Pekerjaan lanjutan yang disarankan, bukan syarat: tambahkan `smoke:proxy` dan `e2e` ke workflow manual, uji pengelola kata sandi dan pembaca layar di perangkat nyata, dan tinjau ulang masa tunggu serah terima CSRF.

## Sprint 01

Kelima pekerjaan selesai dalam lingkup fondasi. Lihat [bukti pengujian](PROGRESS.md#bukti-sprint-01). Semua data uji fiktif dan pengganti sesi hanya dimuat oleh proses tes. Langkah berikutnya adalah meninjau [rancangan sesi web](#rancangan-sesi-web) untuk Sprint 02.

### S01-01 · Lingkungan dan hasil awal

**Selesai · A01 dan A06 · Infrastruktur.** [Audit 29 Desember](PROGRESS.md#verifikasi-29-desember-2026) membuktikan instalasi, build dan integrasi di salinan sementara pada PostgreSQL 18.7. Pengulangan sprint lulus di PostgreSQL 16.16. Periksa kapasitas disk dan jalankan `pnpm install --frozen-lockfile` dengan Node 24 dan pnpm 11.25.0.

- [x] Catat versi aktual, lokasi repo yang benar jika tersedia, hasil instalasi, tes, typecheck dan build. Bedakan kegagalan lingkungan dari kegagalan kode.
- [x] Pilih satu jalur [README](../../README.md). Gunakan Compose dengan volume pengembangan terisolasi atau PostgreSQL 16 lokal dengan database khusus berakhiran `_dev`. Konfirmasi target sebelum migrasi. Jangan menjalankan setup Docker pada jalur PostgreSQL lokal.
- [x] Tetapkan `API_PORT` sebelum `pnpm build` dan gunakan nilai yang sama saat API dan web dijalankan. Jika port berubah, bangun ulang web. Bandingkan respons health langsung dan via proxy.
- [x] Buktikan migrasi awal hanya diterapkan sekali, percobaan kedua tidak mengulang, dan dua eksekusi seed mempertahankan tiga ID artikel contoh. Jalankan tes transaksi dengan rollback dan smoke kedua layanan.

### S01-02 · Hak akses PostgreSQL

**Selesai · A02 · Database · Setelah S01-01.** Pisahkan role pemilik migrasi dan proses aplikasi. Rancang hak per tabel atau fungsi sesuai operasi yang diperlukan. Jangan menyalin kredensial ke web atau menyimpan rahasia di migrasi.

- [x] Proses aplikasi bisa membaca artikel demo serta menjalankan pemeriksaan kesehatan. Akses langsung yang tidak dibutuhkan ke jurnal, refleksi dan mutasi skema ditolak. Uji dengan role aplikasi sungguhan.
- [x] Bila perlu migrasi baru, tambahkan sesudah 001 dan daftarkan di [database.ts](../../apps/api/src/database.ts). Uji database pengembangan baru dan peningkatan dari 001. Pertahankan `synchronize: false`.
- [x] Profil dan ruang berasal dari sesi terverifikasi. Saat memakai fungsi SQL dengan konteks, gunakan transaksi dan pengelola koneksi yang sama. Setelah commit maupun rollback, permintaan berikutnya pada koneksi yang sama tidak mewarisi konteks.
- [x] Buktikan perintah lokal untuk migrasi, seed dan uji menolak target yang tidak sesuai sebelum menjalankan SQL. Gunakan pengujian konfigurasi tanpa menyambung ke database pengguna.

### S01-03 · Otorisasi dan isolasi

**Selesai · A03 · API · Setelah S01-02.** Susun pemeriksaan sesi, akun dan profil aktif, ruang serta keanggotaan, objek lalu tindakan. Gunakan pengganti verifikator sesi hanya di modul pengujian. Jangan menyediakan endpoint percobaan pada aplikasi utama.

| Skenario penerimaan | Hasil yang harus dibuktikan |
|---|---|
| Sesi sah, ruang pribadi sendiri atau anggota aktif dengan izin pada objek | Operasi yang diminta berhasil. Hanya atribut respons yang diizinkan dikembalikan. |
| Sesi hilang, kedaluwarsa, dicabut atau akun dinonaktifkan | 401 tanpa isi sensitif. |
| Anggota sah mencoba tindakan terlarang dalam ruang yang sudah diketahui | 403. Mengubah nama hubungan, tampilan umur atau ruang terakhir tidak memberi izin. |
| ID objek sama di A dan B, pengguna hanya berhak di A | Query selalu menyertakan `space_id` dan `id`. Objek B tersembunyi, 404 setara dengan objek tidak ada dan tanpa metadata. |
| Bukan pemilik ruang pribadi, permohonan masih tertunda, ruang diarsipkan, anggota keluar atau bergabung kembali | Tidak memperoleh izin dari masa keanggotaan sebelumnya. Uji ulang daftar, detail dan tautan setelah pencabutan. |
| Profil yang sama menjadi wali di A dan anggota biasa di B | Wewenang wali hanya berlaku di A. Periksa juga perubahan peran di tengah sesi. |
| Permintaan daftar kedua memakai cursor milik pengguna atau ruang lain | Tolak pemakaian lintas konteks dan evaluasi ulang izin pada halaman berikutnya. Gunakan daftar fiktif khusus pengujian. |
| Profil ditutup, ditandai sebagai kenangan atau dihapus saat sesi masih ada | Hentikan akses meski keanggotaan belum berakhir. Tidak ada data profil pada respons gagal. |

### S01-04 · Validasi dan kontrak

**Selesai · A04 · API dan web · Setelah S01-01.** Gunakan masukan dan respons fiktif pada tes integrasi. Rujuk [kontrak tahap 10](../10/README.md), D-01, D-02 dan D-16.

| Kelompok dalam draf API | Operasi perwakilan | Pemeriksaan yang disiapkan |
|---|---|---|
| 7 tanpa skema keamanan | `POST /auth/register`, `/auth/login`, `/auth/child`, `/auth/oauth/start`, `/auth/oauth`, `/auth/recovery`, `/auth/reset` | Daftar pengecualian eksplisit. Jangan membuka semua rute di bawah `/auth`. Pisahkan bukti reset dan OAuth dari verifikasi sesi. |
| 2 dengan cookie dan CSRF | `POST /auth/refresh` dan `POST /auth/logout` | Uji kombinasi lengkap, masing-masing syarat hilang, origin yang tidak sah dan sesi yang sudah dicabut. Logout berhasil memakai 204 tanpa badan respons. |
| 188 dengan Bearer | `GET /me`, `PUT /me`, `GET /me/spaces`, `PUT /me/active-space`, `DELETE /me/account` | Tinjau pemetaan profil dan keanggotaan, ruang terakhir yang sudah tidak sah, verifikasi ulang, akun nonaktif dan Owner keluarga yang belum mengalihkan peran. |

Matriks ini menjadi acuan untuk rancangan sesi dan pengujian komponen pengaman. Implementasi login, pemulihan, OAuth dan rute produk berada di sprint berikutnya.

- [x] Uji DTO NestJS dengan muatan sah, tipe salah dan properti asing. Uji pemetaan galat `code`, `message`, `requestId` serta `field` opsional. Pastikan log tidak memantulkan muatan, token atau isi privat. Verifikasi `Cache-Control: no-store` pada respons personal.
- [x] Dokumentasikan batas publik dan terlindungi serta alur registrasi, login, refresh, logout, `/me` dan `/me/spaces`. Sertakan usulan rotasi, pemeriksaan origin dan CSRF, koordinasi lintas tab, pencabutan dan respons lama setelah logout. Ikuti keputusan v1.1 dan dokumentasikan dampaknya terhadap kontrak.
- [x] Petakan urutan `/daftar` → `/mulai` → `/ruang` → `/saya` ke profil, akun, identitas, sesi, ruang pribadi dan keanggotaan. Tandai penanganan kegagalan parsial, kirim ulang, akun lama dan profil belum lengkap. Gunakan FK aktual bersama `x-access` dan `x-tables`.
- [x] Bandingkan JSON, YAML dan hasil `pnpm contracts` pada salinan bersih. Pastikan perbedaan hasil generator dapat terdeteksi. Pisahkan pemeriksaan skema dari uji izin runtime.

### S01-05 · Regresi dan serah terima

**Selesai · A05 dan A06 · Integrasi · Setelah S01-01 sampai S01-04.**

- [x] Jalankan kembali `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm db:test`, lalu `pnpm smoke` ketika web dan API aktif. Jalankan juga `python3 database/tests/check.py` dan `python3 docs/10/validate.py` dengan dependensinya.
- [x] Sertakan uji izin positif dan negatif dalam pemeriksaan lokal. Pastikan dua rute bootstrap tetap tersedia hanya sesuai konfigurasi pengembangan. Uji port bawaan dan port alternatif. Pastikan `GET /api/v1/me` dan `GET /api/v1/guides` masih 404 langsung maupun lewat proxy selama Sprint 01.
- [x] Rekam hasil per skenario, temuan yang belum teratasi dan keputusan yang diperlukan sebelum sprint 02. Bila hanya tes dengan sesi tiruan yang lulus, tandai login produk tetap belum tersedia.

### Rancangan sesi web

Rancangan teknis S01-04 ini menerapkan D-01/02/10/16 pada alur berikutnya. Nama rute API mengacu ke v1.0. Perubahan yang masih diperlukan tercantum dalam [adendum kontrak](../10/README.md).

1. **Daftar.** Di `/daftar`, kirim nama yang telah di-trim, email dan sandi ke `POST /auth/register`. Buat `profiles`, `accounts`, `identities`, `spaces` personal dan `members` pemilik dalam satu transaksi. Kegagalan parsial membatalkan seluruh pembuatan. Pengiriman ulang tidak boleh membuat akun atau ruang ganda. Email wajib diverifikasi. Sediakan kirim ulang dengan pembatasan laju. Sebelum implementasi, tentukan bentuk respons saat verifikasi tertunda karena kontrak v1.0 langsung mengembalikan Session.
2. **Masuk.** Verifikasi identitas dan status akun. Untuk `POST /auth/login`, validasi kredensial dan pembatasan laju. Untuk OAuth, ikat transaksi ke peramban, validasi balasan penyedia dan minta konfirmasi sebelum menautkan akun. Jangan masuk otomatis hanya karena email sama. Pembatalan tidak menghasilkan sesi.
3. **Lanjutkan profil.** `GET /me` menentukan kelengkapan profil. Jika belum selesai, arahkan ke `/mulai`, izinkan perubahan nama dan minta tanggal lahir sebenarnya. `PUT /me` menyimpan profil dan penanda selesai. `/ruang` menawarkan ruang pribadi tanpa memaksa pembuatan keluarga. Untuk akun lama, muat `GET /me/spaces` dan periksa kembali hak ruang terakhir di server. Bila tidak sah, pilih `/saya`. `PUT /me/active-space` menyimpan preferensi navigasi saja.
4. **Perbarui sesi.** Token akses 900 detik disimpan di memori. Refresh memakai cookie HttpOnly dan rotasi dengan akhir absolut 30 hari sejak penerbitan awal. Pertahankan Secure, SameSite sesuai konteks produksi dan origin tepercaya. Pisahkan konfigurasi lokal. `POST /auth/refresh` memerlukan cookie, CSRF sesuai sesi dan origin sah. Koordinasikan satu refresh antartab saat 401, ulangi permintaan yang aman sekali. Jika konteks CSRF hilang, minta login ulang. Jangan menaruh token di URL, log, atau pesan antartab.
5. **Keluar dan pencabutan.** `POST /auth/logout` memeriksa cookie, CSRF dan origin, mencabut sesi perangkat, membersihkan cookie serta mengembalikan 204. Daftar perangkat dan keluar semua memerlukan perluasan kontrak. Beri tahu tab lain saat masuk atau keluar tanpa kredensial. Kosongkan data pribadi, batalkan permintaan berjalan dan abaikan respons dari sesi sebelumnya. Periksa ulang status sesi di server. Reset sandi mencabut sesi lama. Tindakan sensitif memerlukan verifikasi ulang.
6. **Izin.** Identitas berasal dari sesi terverifikasi. Verifikasi status profil, ruang, keanggotaan, objek lalu tindakan pada setiap permintaan. Gunakan DTO berbeda untuk data diri, daftar umum dan pengelolaan. Server menetapkan izin efektif. Data tampilan, relasi dan peran aplikasi tidak menggantikan izin objek.

## Modul produk

Satu baris mewakili satu modul. **Operasi** menghitung metode HTTP per tag pada [OpenAPI](../10/openapi.json). **Sprint** mencakup implementasi awal serta pengujian ulang saat terhubung dengan modul lain. Contohnya, RK-09 diuji untuk P0 di sprint 06, lalu diuji lagi untuk lampiran di P1 dan suara di P2. Kriteria singkat perlu dibaca bersama [aturan BR dan U-01–11](../05-RumahKita-Aturan-dan-Hak-Akses-v1.0.md) dan [rute tahap 06](../06-RumahKita-Sitemap-dan-Alur-v1.0.md). Catat metode dan rute yang sudah diuji di PROGRESS.

### P0 · 14 modul dan 121 operasi

| RK dan modul | Sprint | Operasi | Status | Bukti penerimaan utama |
|---|---|---:|---|---|
| RK-01 Autentikasi | 02–05 | 25 | Sebagian · akun kelolaan dan PIN tersedia, konversi ditahan D-44 | Email terverifikasi dengan kirim ulang, pemulihan, Google, Apple dan akun anak. Daftar sesi, logout semua perangkat, rotasi dalam batas 30 hari dan verifikasi ulang. Pembatalan tanpa sesi, sesi lama dicabut dan keluar aman pada perangkat bersama. U-06. |
| RK-02 Profil | 02, 05 | 11 | Berjalan | Nama 1–100 setelah trim, tanggal lahir saat onboarding, lanjutkan profil belum lengkap. Tiga bentuk akun anak. Klaim mempertahankan identitas dan riwayat jajan. Tampilan tidak mengubah izin. |
| RK-03 Keluarga | 04 | 10 | Implemented dan Tested | Buat ruang inti atau besar beserta Owner secara atomik. Saat keluar atau dikeluarkan, akses ruang berakhir dan jurnal pribadi tetap tersedia. |
| RK-04 Pindah ruang | 02, 04, 07 | 4 | Berjalan | Muat hanya ruang aktif yang sah. Draf otomatis 30 hari sejak edit terakhir, hanya untuk pembuat yang masih berizin di ruang asal. Uji kegagalan simpan, kartu lama dan respons terlambat. U-04. |
| RK-05 Undangan QR | 04 | 7 | Implemented dan Tested | QR keluarga 24 jam, pratinjau nama, jenis dan foto opsional, pilihan unggah saat kamera ditolak, tanpa akses saat menunggu. Uji pemindaian ganda, kedaluwarsa dan pencabutan sebelum keputusan. U-08. |
| RK-06 Hak akses | 04–05 | 6 | Sebagian, wali belum aktif | Bedakan Owner, Admin, anggota dan wali per ruang. Uji atribut yang terlihat tiap pelaku sesuai D-16. Verifikasi alih Owner dan penunjukan wali. Riwayat terbatas, tanpa aktivitas diary. U-01 dan U-09 diuji lagi saat sumber tersedia. |
| RK-07 Beranda adaptif | 08 | 1 | Belum | Empat tampilan dan pilihan manual. Kartu mengikuti hak sumber, mode lansia memperbesar kontrol, ruang kosong menawarkan tindakan yang tersedia. |
| RK-08 Daily Mood | 06 | 8 | Sebagian · CRUD dan kalender privat akun mandiri | Satu mood aktif per penulis dan tanggal lokal. Perubahan tersimpan. Mood privat tidak muncul di keluarga. |
| RK-09 Diary | 06, 09, 17 | 20 | Sebagian · Vault, draf dan diary akun mandiri | Buat, ubah dan hapus. Cari isi jika perlindungan tersedia. Pisahkan revisi akses dan isi. Awali privat, cek penerima, cabut akses di semua jalur, tolak perubahan usang. Admin maupun wali tidak mendapat akses khusus. U-01 dan U-06. Ulangi untuk lampiran dan suara saat tersedia. |
| RK-10 Kalender | 07 | 7 | Diimplementasikan lokal | Agenda pribadi dan bersama, waktu lokal, peserta dan respons. Perubahan mengganti jadwal peserta, pembatalan menghentikan pengingat lama. |
| RK-11 Hari spesial | 07 | 5 | Diimplementasikan lokal | Hitung mundur mengikuti hari lokal. Acara tahunan muncul tepat sekali tahun berikutnya. Uji pergantian tahun dan tanggal khusus. |
| RK-12 Notifikasi | 07 | 6 | Diimplementasikan lokal | Pusat notifikasi serta baca dan ubah preferensi per kategori. Matikan kiriman, cegah duplikasi, periksa ulang sumber saat dibuka dan singkirkan cuplikan setelah izin habis. |
| RK-13 Panduan | 08 | 5 | Belum | Pengguna masuk tanpa keluarga atau diary bisa memfilter artikel terbit. Hanya editor aplikasi dapat mengelola. Tips personal hanya untuk pemilik. |
| RK-14 Refleksi AI | 06 | 6 | Sebagian · mock klien dengan persetujuan versi aktif | Jelaskan AI. Tanpa izin sah per versi, simpan tanpa AI. Dengan izin, proses asinkron saat menyimpan isi. Dilarang untuk pelatihan model. Simpan tetap berhasil saat AI gagal. Satu pekerjaan aktif per revisi, buang hasil terlambat setelah revisi, penghapusan atau pencabutan persetujuan. U-02 dan U-03. |

### P1 · 11 modul dan 86 operasi

| RK dan modul | Sprint | Operasi | Status | Bukti penerimaan utama |
|---|---|---:|---|---|
| RK-15 Google Drive | 09 | 10 | Belum | Izin terpisah dari login, tujuan unggah sah, kuota penuh dan percobaan ulang tanpa duplikasi. Uji dua lampiran dengan ID aset sama di dua ruang penulis. Cabut akses aplikasi segera, tunjukkan status izin penyedia. A08, U-07. |
| RK-16 Keuangan | 10 | 16 | Belum | Kas hanya di keluarga inti. Ambang baca bawaan dan usia dewasa 18, uji hubungan CHILD saat dewasa serta konflik wali. Uji sebelum dan tepat ulang tahun, lalu naikkan ambang. Pisahkan pencatat, kategori, tagihan dan pembalikan. Tanggal 1 dan 24 dalam bulan sama tidak boleh menciptakan dua anggaran untuk kategori yang sama di satu ruang. A07, U-04, U-05. |
| RK-17 Uang jajan | 10–11 | 6 | Belum | Sprint 10 mencakup `PUT /spaces/{spaceId}/children/{childId}/cash-access` dan audit wali berizin. Sprint 11 mencakup lima operasi jajan, sumber khusus, penghentian pemantauan pada usia 18 dan persetujuan lanjutan. Alokasi Rp100.000 lalu belanja Rp25.000 menyisakan Rp75.000. Beban kategori gabungan Rp25.000 sekali. Uji wali di keluarga lain dan pencatatan atas nama anak tanpa login. A09, U-09. |
| RK-18 Tabungan | 11 | 6 | Belum | Setoran Rp200.000 dari target Rp1 juta menghasilkan 20%. Koreksi memperbarui progres tanpa menambah beban eksternal. |
| RK-19 Scan struk | 12 | 4 | Belum | Pratinjau toko, tanggal, kategori, item dan total bisa dikoreksi. Batal tanpa transaksi. Konfirmasi ganda lalu pembalikan menghasilkan total bersih nol. U-10. |
| RK-20 Kenangan | 12 | 9 | Belum | Album dapat dikaitkan ke agenda. Foto, video, gambar kecil dan file hanya untuk penerima sah, termasuk setelah izin berubah. |
| RK-21 Liburan | 14 | 10 | Belum | Peserta, rencana, estimasi dan checklist terhubung ke satu agenda. Keluarga besar tidak mendapat akses saldo inti. |
| RK-22 Darurat | 13 | 6 | Belum | Kontak cepat menampilkan nomor sebelum memanggil. Tanpa permintaan lokasi. Data medis tersembunyi secara bawaan. |
| RK-23 Tugas | 13 | 7 | Belum | Pembuatan dan pembaruan mengikuti hak pembuat atau pelaksana. Perpanjang jendela 30 hari. Menyelesaikan satu kejadian tidak menutup jadwal selanjutnya. |
| RK-24 Belanja | 13 | 6 | Belum | Penandaan dan pembatalan pembelian terlihat di ruang yang benar. Tidak membuat transaksi kas otomatis. |
| RK-25 Voting | 13 | 6 | Belum | Satu suara per peserta. Perubahan mengganti suara lama sebelum tutup. Cegah perubahan opsi setelah suara pertama dan simpan riwayat pembatalan. |

Uji kas lintas modul dengan dua penarikan serentak Rp60.000 dari saldo Rp100.000. Hanya satu boleh berhasil. Uji pengulangan dengan kunci sama dan muatan berbeda menghasilkan 409. Dua kunci berbeda untuk satu struk tetap hanya boleh membuat satu transfer. Periksa izin ulang sebelum mengembalikan hasil lama.

### P2 · 8 modul dan 34 operasi

| RK dan modul | Sprint | Operasi | Status | Bukti penerimaan utama |
|---|---|---:|---|---|
| RK-26 Silsilah | 15 | 3 | Belum | Tampilkan profil tanpa akun, tolak siklus leluhur dan relasi pasangan ganda. Perubahan hubungan tidak mengubah hak wali. |
| RK-27 Kesehatan | 16 | 6 | Belum | Hanya pemilik, wali terverifikasi untuk profil kelolaan dan penerima sah sesuai tindakan. Pengingat tidak menyebut kondisi medis. |
| RK-28 Dokumen | 16 | 6 | Belum | Kategori, penerima pilihan, masa berlaku dan pengingat hanya bagi penerima. Berkas hilang dapat ditangani melalui status dan pilihan hubungkan ulang. U-07. |
| RK-29 Resep | 15 | 7 | Belum | Bahan, langkah, porsi dan cerita tersimpan. Hanya bahan yang dipilih masuk ke daftar belanja setelah konfirmasi keluarga tujuan. |
| RK-30 Kapsul waktu | 17 | 5 | Belum | Tolak pembukaan dini termasuk file langsung. Saat jatuh tempo, periksa kembali penerima yang keluar dan batalkan pengiriman kepadanya. U-11. |
| RK-31 Rekaman suara | 17 | 3 | Belum | Rekam, tinjau dan lampirkan pada diary atau album. Penolakan mikrofon menjaga teks. Akses rekaman berubah bersama induknya. |
| RK-32 Rekap keluarga | 18 | 2 | Belum | Periode bulanan dan tahunan memakai acara serta kenangan yang masih diizinkan. Tanpa jurnal privat atau aktivitas buatan pada periode kosong. |
| RK-33 Saran lanjutan | 18 | 2 | Belum | Sumber sah terlihat dan saran dapat disembunyikan. Uji keluarga identik dengan perbedaan hanya pada diary privat. Tidak ada perubahan jadwal, prioritas atau tindakan otomatis. Perluas bertahap sesuai D-15. U-02. |
