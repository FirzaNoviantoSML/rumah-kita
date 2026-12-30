# RumahKita · Kontrak API v1.0

## Adendum v1.10 · Sprint 06

90 dari 238 operasi aktif, 158 jalur dan 225 skema. Draf, mood privat, pengelolaan pembaca, daftar diary bersama dan refleksi mock memakai `X-Vault-Proof`. Operasi baru menyimpan ciphertext dan merespons dengan `Cache-Control: no-store`. Entri bersama memakai revisi isi dan akses. Saat isi berubah, versi yang dibagikan berhenti dapat dibaca hingga diterbitkan ulang. [Daftar operasi](../12-development/SPRINT-06.md#kontrak-dan-migrasi) · [pengikatan bukti](../12-development/ADR-001-DIARY-VAULT.md).

## Riwayat v1.9 · Sprint 06

69 dari 229 operasi aktif. Lima rute Vault menggunakan ECDSA P-256 dan lima operasi diary privat memakai X-Vault-Proof. Isi dan tanggal lokal dienkripsi di klien. PUT dan DELETE memerlukan revisi. Integrasi lain dan berbagi masih rancangan. Lihat [protokol aktual](../12-development/ADR-001-DIARY-VAULT.md).

## Riwayat v1.7 · Sprint 06 A2

Lima operasi Vault memakai sesi terverifikasi, respons no-store dan [amplop sekali pakai](../12-development/ADR-001-DIARY-VAULT.md). [Rute dan batas pengujian](../12-development/PROGRESS.md). Akun kelolaan diblokir dan rute konten belum dibuka.


## Adendum v1.3 · Sprint 04 · 30 Desember 2026

Kontrak v1.3.0 memiliki 145 jalur, 215 operasi dan 186 skema. Sebanyak 48 operasi produk aktif ditandai `x-sprint`, termasuk 24 di Sprint 04. [Daftar dan matriks](../12-development/SPRINT-04.md). Operasi lain tetap rancangan. Semua operasi Sprint 04 memakai Bearer dan `Cache-Control: no-store`. Gunakan ID anggota dalam ruang terkait. Daftar memakai cursor terikat sesi, operasi, ruang dan urutan, 20 per halaman dan maksimal 100.

- `SpaceDetail` berisi izin sendiri. Hanya pengelola mendapat undangan aktif dan hanya pihak transfer melihat permintaan aktif. QR berisi token buram. `InvitationPreview` hanya memuat label dan jenis keluarga. Pengulangan saat pending mengembalikan permintaan yang sama. Penolakan mengizinkan ID baru.
- D-16 mengganti bentuk anggota untuk keluarga. `MemberPublicDto` hanya ID dan nama. `MemberManagementDto` menambah role, dengan eligible khusus Owner. Skema lama Member masih untuk operasi lain yang belum aktif.
- `POST /spaces/{spaceId}/ownership` menerima successorId. `PUT /spaces/{spaceId}/ownership/{transferId}` menerima decision dari penerima atau pembatalan Owner. Tidak ada acceptanceProof bebas.
- Draf kosong dibaca sebagai `{}`. PUT pertama berisi content, berikutnya wajib revision dari versi yang dibaca. Draf terpisah per keanggotaan. DELETE keluarga mengarsipkan. DELETE akun menonaktifkan akses dan mengembalikan 202.
- Galat tanpa detail internal. 400 bentuk salah, 401 sesi, 403 tindakan atau REAUTH_REQUIRED, 404 ruang atau objek tidak tersedia, 409 konflik atau OWNER_REQUIRED, 422 zona atau kelayakan, 429 batas laju dengan Retry-After 1–3600 detik. Contoh umum ada pada responses dan contoh per operasi di JSON dan YAML.

## Adendum v1.1 · 29 Desember 2026

[Keputusan Product Owner](../12-development/DECISIONS.md) berlaku jika berbeda dengan draf v1.0. Cakupan berikut adalah spesifikasi pengembangan. Status aktual tersedia di [progres](../12-development/PROGRESS.md).

**Perubahan kontrak yang diperlukan.** JSON, YAML, Explorer dan tipe saat ini menyimpan kontrak v1.0 (197 operasi). Sprint 01 menguji konsistensi dan fondasi HTTP tanpa menerbitkan operasi produk. Gunakan daftar berikut ketika melakukan revisi per modul. Nomor operasi dan nama rute baru belum dikunci. Perbarui JSON, YAML, contoh, Explorer, validator, hitungan tes dan hasil `pnpm contracts` bersama-sama.

| Keputusan | Selisih terhadap v1.0 dan tindakan |
|---|---|
| D-01/02 | Batasi nama hasil trim 1–100 di registrasi dan profil. Tentukan respons verifikasi email, kirim ulang, penanda onboarding dan ruang sah terakhir. Tambahkan daftar sesi serta keluar semua perangkat, verifikasi ulang, galat batas laju dan penanganan rotasi 15 menit/30 hari absolut. Pertahankan proteksi cookie, origin dan CSRF. |
| D-03/04/06 | Ganti pratinjau Space dengan nama, foto opsional dan jenis core/extended. Singkirkan ID, zona dan contoh personal. Perlihatkan pembatalan pending. Pisahkan pengajuan anak, persetujuan dan verifikasi wali. Tambahkan alur persetujuan penerima Owner serta verifikasi ulang pengalih. |
| D-10/16 | Pisahkan MemberPublicDto, MemberManagementDto dan MyMembershipDto. Sediakan izin efektif diri sendiri. Bedakan izin pengelola panduan dan peran ruang. Dokumentasikan no-store serta pembatasan atribut per pelaku. |
| D-07/08 | Sediakan status persetujuan per versi, simpan tanpa AI, cabut izin dan periksa lagi sebelum retry. Bedakan revisi isi positif dan kendali revisi pembaca. Gunakan 409, tampilkan teks refleksi hanya saat siap dan sah. Tunda pencarian isi jika perlindungannya belum tersedia. |
| D-09 | Tambahkan operasi draf privat di ruang asal, pengecualian pengulangan, resolusi sumber notifikasi serta GET pendamping PUT /me/notification-preferences. |
| D-11/14 | Dokumentasikan tujuan unggahan, kuota awal 25 MiB dan izin penyedia. Bedakan ruang pembaca dari pasangan ruang penyimpanan dan aset. Modelkan penerima lintas keluarga untuk kartu pribadi, kategori dan penerima dokumen, cerita serta pembagian resep. |
| D-12/13 | Tambahkan izin kelanjutan pemantauan jajan, pendanaan khusus dan konflik wali. Contoh anggaran harus bertanggal satu. Tolak tanggal lain. Petakan kategori Uang Jajan Anak, agregat tanpa rincian privat, pratinjau dan koreksi pedagang, tanggal, item, kategori dan total. Jaga idempotensi dan konflik 409. |
| D-15 | Saran awal menggunakan agenda. Rancang sumber tambahan secara bertahap dengan izin per penerima dan pembaruan setelah pencabutan. |

Pemetaan sesi dan kontrak uji Sprint 01 tersedia di [backlog](../12-development/BACKLOG.md#sprint-01). Kebijakan provider, retensi serta persetujuan anak yang masih Deferred tidak boleh dianggap final.

## Adendum v1.2 · Sprint 03 · 29 Desember 2026

Kontrak kini memuat **141 jalur dan 209 operasi** (Sprint 02: 131 dan 199). 24 operasi aktif di server: 10 dari Sprint 02 dan 14 dari Sprint 03. Operasi lain tetap kontrak. Semua operasi Sprint 03 ditandai `x-sprint: '03'`.

| Operasi | Fungsi | Catatan |
|---|---|---|
| `POST /auth/recovery` | Minta tautan reset | Selalu 202 dengan isi sama. 429 dengan `Retry-After` |
| `POST /auth/reset` | Kata sandi baru dari token | 204. Mencabut semua sesi. 400 `INVALID_TOKEN` |
| `POST /auth/oauth/start` | URL otorisasi Google atau Apple untuk masuk | Memasang cookie pengikat `rk_oauth`. 503 `PROVIDER_NOT_CONFIGURED` |
| `POST /auth/oauth` | Selesaikan masuk dengan `code` dan `state` | Sesi baru, atau 409 `OAUTH_LINK_REQUIRED`, 422 `OAUTH_EMAIL_UNVERIFIED`, 400 `OAUTH_FAILED` |
| `POST /auth/oauth/apple/callback` | Penerima `form_post` Apple | `security: []`. Hanya meneruskan ke `/oauth/callback` dengan 303 |
| `POST /me/reauth` | Verifikasi ulang dengan kata sandi | 5 menit per sesi. 403 `INVALID_PASSWORD` atau `NO_PASSWORD` |
| `POST /me/oauth/start`, `POST /me/oauth` | Hubungkan penyedia (`link`) atau verifikasi ulang lewat penyedia (`reauth`) | `link` butuh verifikasi ulang. 409 `IDENTITY_IN_USE` |
| `GET /me/identities`, `DELETE /me/identities/{identityId}` | Daftar dan putuskan cara masuk | Putus butuh verifikasi ulang. 409 `LAST_LOGIN_METHOD` |
| `GET /me/sessions`, `DELETE /me/sessions/{sessionId}` | Daftar perangkat (`current` menandai perangkat ini) dan cabut satu | Mencabut perangkat lain butuh verifikasi ulang |
| `POST /me/sessions/logout-others`, `POST /me/sessions/logout-all` | Keluar dari perangkat lain atau semua | Butuh verifikasi ulang. `logout-all` menghapus cookie |

Kode galat baru: `REAUTH_REQUIRED` (403), `INVALID_PASSWORD` (403), `NO_PASSWORD` (403), `INVALID_TOKEN` (400), `OAUTH_FAILED` (400), `OAUTH_EMAIL_UNVERIFIED` (422), `OAUTH_LINK_REQUIRED` (409), `IDENTITY_IN_USE` (409), `LAST_LOGIN_METHOD` (409), `PROVIDER_NOT_CONFIGURED` (503), `PROVIDER_UNAVAILABLE` (503). Penyedia uji `/api/v1/mock-idp/{provider}/{authorize,token,jwks}` bukan bagian kontrak dan menjawab 404 di luar `RK_OAUTH_MODE=mock`. Keputusan terkait: D-20 sampai D-24 di [DECISIONS](../12-development/DECISIONS.md#keputusan-teknis-sprint-03).

## Arsip v1.0 · 24 Desember 2026

Tahap 10 • 24 Desember 2026 • Draf untuk ditinjau sebelum implementasi NestJS dan Next.js.

Buka Explorer.html secara lokal untuk menelusuri seluruh operasi. Cari berdasarkan kode RK, nama tabel, kata kunci, atau bagian rute. Buka detail skema untuk melihat alternatif pembaca diary. openapi.yaml dan openapi.json memuat kontrak yang sama. Gunakan salah satunya di Swagger Editor atau perangkat pengembangan yang mendukung OpenAPI 3.1. Semua nilai contoh bersifat fiktif. Server relatif /api/v1 belum tersedia.

## Cakupan dan konvensi

- 33 modul dipetakan ke operasi dan tabel tahap 09 melalui tags serta x-tables. x-access menjelaskan syarat izin yang harus diterapkan di server. Ini belum merupakan guard NestJS.
- Nama properti JSON memakai camelCase, kolom PostgreSQL memakai snake_case. data DTO dengan properti asing ditolak. Jangan mengembalikan entity TypeORM secara langsung. Pilih hanya kolom respons yang diizinkan.
- Gunakan GET untuk membaca, POST untuk membuat atau menjalankan tindakan, PUT untuk mengganti nilai atau subresource, DELETE untuk menghapus secara logis, membatalkan, atau menarik akses. Respons 204 tidak membawa JSON. Status 202 menandakan proses diterima dan belum tentu selesai.
- ID adalah UUID. spaceId menentukan ruang tujuan, memberId dan childId mengacu ke members.id dalam ruang itu. profileId merupakan identitas pribadi. Selalu ikat ID objek dengan ruang saat memuat data. Pilihan ruang terakhir adalah preferensi navigasi.
- Untuk endpoints resources, id publik pada album, resep, kapsul, kesehatan, kartu darurat, dan dokumen merujuk ke resources.id. Periksa kind serta baris detail yang benar. Asset dan item album memiliki ID berbeda.
- Waktu absolut memakai ISO 8601 dengan offset, keluaran disarankan UTC. Tanggal lokal memakai YYYY-MM-DD dan zona IANA. Batas from inklusif, to eksklusif. recurrence adalah aturan RRULE yang divalidasi oleh layanan kalender. Tolak rentang terbalik, tanggal lahir di masa depan, dan jadwal tidak valid.
- Daftar mengembalikan items dan nextCursor opsional. Permintaan pertama tanpa cursor. Bawaan limit 20, maksimum 100. Urutkan berdasarkan createdAt dan id sebagai pemecah seri dengan arah yang sama. Cursor terikat ke pengguna, ruang, filter, dan urutan. Ulangi pemeriksaan izin di setiap halaman. Jangan mengirim field nextCursor bila sudah habis.
- Contoh GET /api/v1/spaces/{spaceId}/events?from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z&limit=20&sort=createdAt:asc. Filter waktu agenda menyertakan kejadian berulang yang beririsan dengan jendela tersebut.
- Nominal ditransfer sebagai string rupiah tanpa pemisah, pecahan atau notasi ilmiah. Mutasi positif dibatasi 18 digit sebagai usulan API. Saldo hasil agregasi dapat lebih besar.

## Autentikasi dan otorisasi

1. Gunakan POST /auth/register atau /auth/login. Akun anak memakai /auth/child dengan pembatasan percobaan lebih ketat. Usulan PIN simulasi 6–12 digit belum menjadi kebijakan final. Jangan mencatat sandi, PIN, OTP, token, atau isi privat ke log.
2. Untuk Google atau Apple, minta /auth/oauth/start. Buka authorizationUrl. Kirim code dan state ke /auth/oauth. Server mengikat transaksi ke sesi peramban, memverifikasi respons penyedia dan menggunakan redirect terdaftar. PKCE dipakai pada alur yang mendukungnya. Jangan tautkan akun lama hanya karena alamat email sama.
3. Akses web menggunakan Authorization: Bearer <accessToken>. Masa berlaku yang diusulkan 900 detik. Validasi algoritma yang diizinkan, penerbit, tujuan, masa berlaku, subjek dan sesi aktif. Tentukan peran dan izin objek dari database pada setiap akses. Gunakan HTTPS dan jangan menyimpan token dalam URL.
4. *(Sprint 03, D-20: token CSRF kini juga dipasang sebagai cookie `rk_csrf` yang dapat dibaca skrip, menggantikan `sessionStorage` per tab. Header tetap dicocokkan dengan hash sesi di server.)* Gunakan cookie refresh Secure, HttpOnly, SameSite=Lax dengan Path=/ dan tanpa Domain. Refresh dan logout memerlukan X-CSRF-Token sesuai sesi serta pemeriksaan origin. Rotasi refresh saat berhasil. Tangani 401 dengan satu percobaan refresh terkoordinasi. Token CSRF awal diberikan dalam respons sesi. Simpan token CSRF di sessionStorage per tab, access token di memori, dan minta login ulang bila konteks CSRF hilang. Sinkronisasi sesi lintas tab perlu diuji.
5. Pada NestJS gunakan guard sesi, konteks ruang, kebijakan per objek dan DTO per operasi. Aktifkan whitelist dan penolakan field asing. Jika memakai fungsi rk.read_journal, setel rk.profile_id dan rk.space_id secara lokal dalam transaksi dari sesi terverifikasi. Akun aplikasi tidak menerima izin bebas ke tabel sensitif.
6. Gunakan 403 untuk tindakan yang dilarang pada ruang yang sudah diketahui dan 404 tanpa metadata untuk objek tersembunyi, kedaluwarsa, atau milik ruang lain. Jangan membedakan catatan privat yang ada dari yang tidak ada. Cache-Control: no-store untuk respons personal dan transaksi.

## Alur yang perlu diuji bersama

### P0 · QR dan ruang

Owner menerbitkan QR melalui POST /spaces/{spaceId}/invites. Pemindai mengirim token melalui body /invites/preview, lalu /join-requests. Pratinjau tidak memuat daftar anggota. Tidak ada akses keluarga selama pending. Pengelola meninjau permintaan dan menggunakan PUT /spaces/{spaceId}/join-requests/{requestId}/decision. Periksa masa berlaku dan pencabutan QR dalam transaksi yang sama dengan pembuatan anggota. Setelah disetujui, muat ulang /me/spaces. Usulan masa berlaku QR 24 jam. Jika permintaan dibatalkan, pemohon tetap bisa menggunakan ruang pribadi.

### P0 · Diary dan AI

POST /me/diaries dengan contoh berikut.

```json
{"localDay":"2026-12-24","body":"Kami memasak bersama.","mood":5,"audience":{"visibility":"private"}}
```

Jika audience tidak dikirim, simpan privat. Setelah izin pemrosesan terpenuhi, antrekan refleksi pribadi menggunakan id dan revision. Pengguna dapat melihat status melalui GET /me/diaries/{entryId}/reflection. Jangan mengirim isi diary ke layanan rekomendasi keluarga. Kegagalan penyedia tidak membatalkan penyimpanan.

PUT /me/diaries/{entryId}/audience mengganti keseluruhan daftar pembaca. Gunakan revision dari respons terakhir, bukan angka tetap.

```json
{"revision":1,"audience":{"visibility":"selected","spaceId":"b714a6c6-5fb3-4e09-9f14-67d7b5084908","memberIds":["48e06981-a145-4930-be4a-2665627521fa"]}}
```

Mode family memakai spaceId tanpa memberIds. Simpan snapshot penerima saat itu. Saat kembali privat, cabut semua grant lama. Perubahan pembaca harus mengunci entri dan memeriksa versi. Usulan tahap 09 menaikkan revision pada setiap UPDATE jurnal. Jika perubahan pembaca menyentuh baris jurnal, jadwalkan ulang refleksi hanya untuk penulis dan jangan tampilkan hasil versi lama. Tolak update usang dengan 409. Pembaca memakai /spaces/{spaceId}/shared/diaries/{entryId} dan tidak menerima audience maupun refleksi.

### P1 · Kas dan jajan anak

Wali memberi dana lewat POST /spaces/{spaceId}/children/{childId}/allowance/allocations dengan cashWalletId dan amountIdr "100000". Anak mencatat belanja lewat POST /spaces/{spaceId}/children/{childId}/allowance/expenses.

```json
{"amountIdr":"25000","note":"Bekal sekolah"}
```

Harapan uji dari saldo jajan nol adalah balanceIdr "75000" dan kenaikan expenseIdr "25000". Pemberian dana merupakan mutasi internal. Jangan izinkan pemanggil mengganti dompet anak dengan fromId. Cek riwayat wali, keanggotaan, saldo, serta hak baca kas secara terpisah. Endpoint alokasi tidak otomatis mengizinkan akses daftar dompet bagi wali tanpa izin kas. Sumber alokasi bagi kasus itu masih harus diputuskan.

Jika Idempotency-Key diwajibkan, buat UUID untuk satu maksud transaksi dan pakai ulang saat retry. Cocokkan pelaku, ruang, rute serta payload yang dinormalisasi. Hasil identik mengembalikan ID yang sama. Payload berbeda dengan kunci yang sama menghasilkan 409. Periksa ulang hak sebelum mengembalikan hasil. Gunakan transaksi database untuk mengunci kedua dompet, memeriksa saldo, membuat transfers dan mencatat audit. Pembalikan mengacu ke transfer asli.

### P1–P2 · Drive, media dan scan struk

Pisahkan persetujuan Google Drive dari login. Gunakan /me/drive/start, /me/drive/connect lalu /spaces/{spaceId}/storage. Usulkan scope drive.file untuk berkas yang dipilih atau dibuat aplikasi. Unggah multipart melalui /spaces/{spaceId}/assets dengan storageId, purpose dan file. Contoh ukuran maksimum 25 MiB merupakan usulan awal. Periksa kepemilikan dan jenis isi. Hanya aset siap yang dapat ditautkan. Bila izin dicabut, hentikan akses aplikasi segera dan tampilkan status pencabutan penyedia sampai tuntas.

Untuk diary privat, unggah ke ruang personal sebelum menautkan assetId ke entri. Pembaca jurnal bersama meminta berkas melalui ruang penerima. Server menelusuri grant aktif, pengirim, entri dan lampiran. Jangan memberikan akses umum ke folder pribadi penulis. Kapsul yang belum terbuka harus menolak akses berkas langsung.

Untuk struk, unggah aset berjenis receipt, POST /spaces/{spaceId}/finance/receipts lalu baca pratinjau. UI meminta pengguna mengoreksi nilai. Hanya /confirm yang membuat mutasi. Transaksi dan konfirmasi harus atomik. Satu receiptId tidak boleh menghasilkan dua transfer, termasuk bila dua kunci retry berbeda digunakan.

## Kesalahan

```json
{"code":"INVALID_INPUT","message":"Periksa isian.","requestId":"req_demo","field":"amountIdr"}
```

400 untuk bentuk permintaan, 401 untuk sesi, 403 untuk larangan, 404 untuk konten tak tersedia, 409 untuk konflik, 413 untuk batas ukuran, 415 untuk jenis media, 422 untuk aturan input, 429 untuk batas laju dan 503 untuk ketergantungan yang gagal. Respons 429 menyertakan header `Retry-After` berisi detik tunggu (bilangan bulat 1–3600). Klien menampilkan lama tunggu dan memakai pesan umum bila header tidak ada. Header ini terdokumentasi pada respons bersama `RATE_LIMITED` di JSON, YAML dan Explorer (`minimum` 1, `maximum` 3600 sejak Sprint 03). Pesan boleh diterjemahkan. Aplikasi memakai code sebagai acuan. Jangan menyalin payload privat ke pesan kesalahan.

## Kesenjangan tahap 09 yang perlu ditangani

| Area | Keputusan implementasi sebelum rilis |
|---|---|
| Login | Penyimpanan sementara transaksi OAuth, throttle, pemulihan email, pencabutan keluarga token, persetujuan pengalihan Owner dan klaim akun anak belum lengkap. |
| Otorisasi | Bentuk role database runtime, kebijakan per objek, dan peran editor aplikasi. Jangan menganggap Owner keluarga sebagai editor panduan. |
| Jurnal dan pekerjaan asinkron | Siapkan antrean, retry, batas retensi, izin wali dan kunci versi untuk pembaca. Satu keputusan masih terbuka untuk penanganan jurnal anak jika persetujuan belum terpenuhi. |
| Idempotensi | transfers.request_key sudah unik per ruang. Tambahkan sidik payload dan catatan hasil untuk membedakan retry, termasuk pembuatan wallet dan pemindaian struk yang tidak langsung membuat transfer. |
| Agenda dan tugas | Tentukan jendela pembuatan task_runs dan penanganan pengecualian agenda berulang. Jangan membuat acara ganda untuk trip. |
| Kemampuan AI | RK-33 baru memuat saran sumber agenda sesuai skema. Saran keuangan, pengasuhan, dan liburan membutuhkan persetujuan, aturan sumber, serta perluasan skema tersendiri. |
| Operasional | Belum ada API transfer uang nyata, chatbot, lokasi, iklan, atau penyedia AI aktif. Tidak ada data yang dikirim oleh Explorer. |

## Validasi dan acuan

Jalankan python validate.py dengan fastapi, PyYAML, dan jsonschema beserta dukungan format. Lihat hasil.txt. Pemeriksaan mencakup pemuatan model OpenAPI FastAPI, referensi internal, kesetaraan JSON dan YAML, contoh JSON, properti terlarang pada diary bersama, dan beberapa kasus nominal. Ini belum menguji server atau integrasi. Contoh per operasi berdiri sendiri dan tidak membentuk satu sesi berurutan.

- [OpenAPI 3.1.0](https://spec.openapis.org/oas/v3.1.0.html)
- [JWT Best Current Practices, RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html)
- [OAuth 2.0 Security Best Current Practice, RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)
- [Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)


## Adendum v1.4 · Sprint 05 · 30 Desember 2026

Versi 1.4.0 memuat 221 operasi (6 baru) dan 59 aktif (`x-sprint` 02–05). Sebelas operasi aktif di Sprint 05: `POST` dan `GET /spaces/{spaceId}/children`, `GET` dan `PUT .../children/{childId}`, `POST` dan `DELETE .../children/{childId}/account`, `PUT .../account/pin`, `PUT` dan `DELETE .../guardians/{memberId}`, `POST /auth/child` dan `PUT /me/pin`. `POST .../claim` tetap hanya kontrak (D-36).

Perubahan terhadap rancangan awal: `proof` pada verifikasi wali diganti `confirmed` (selalu `true`) dan `setsAge` hanya `false`. `proof` dibuang dari aktivasi akun dan `bornOn` pembuatan profil anak menjadi opsional. `GET /me` menambah `accountKind` dan `pinChangeRequired`. Kode galat baru: `PIN_TOO_WEAK`, `PIN_INVALID`, `PIN_UNCHANGED` dan `USERNAME_TAKEN`. `REAUTH_REQUIRED` berlaku untuk verifikasi wali, aktivasi, reset PIN dan penonaktifan.


## Adendum v1.5 · finalisasi Sprint 05 · 1 Januari 2027

Versi 1.5.0 memuat 224 operasi (3 baru) dan 62 aktif. Baru: `POST /me/conversion`, `POST /me/conversion/verify` dan `PUT /spaces/{spaceId}/children/{childId}/conversion`. `PUT .../guardians/{memberId}` kini memakai `step` (`request` atau `approve`). `ChildGuardian` memuat `status`, `requestedBy` dan `canApprove`. `ageCategory` bernilai `child`, `teen`, `adult`, `elderly` atau `unknown`, `layout` menerima empat tampilan. `GET /me` menambah `ageCategory` dan `conversionStatus`. `POST .../claim` tetap tidak aktif (D-41). Kode galat baru: `CONVERSION_AGE` dan `INVALID_CODE`.


## Adendum v1.6 · penutupan keamanan Sprint 05 · 2 Januari 2027

Versi 1.6.0. `PUT .../guardians/{memberId}` menerima `step=declare` dengan `responsibility=true` (wali deklaratif, D-39). `ChildGuardian.status` bernilai `pending`, `declarative` atau `verified` dan `ChildProfile.canDeclare` memberi tahu apakah pemanggil dapat menyatakan diri. Operasi konversi (`POST /me/conversion`, `POST /me/conversion/verify`, `PUT .../children/{childId}/conversion`) tetap ada tetapi **tidak aktif**: menjawab `403 CONVERSION_BLOCKED` (D-44) dan tidak memiliki `x-sprint`. **59 dari 224 operasi aktif.**
