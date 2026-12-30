# ADR-001 · Diary Vault (D-40)

## Arsitektur berlaku · Security closure Sprint 06

D-40 mengharuskan pemrosesan kunci dan isi privat di klien. Contoh A2 dan rancangan awal di bawah merupakan riwayat. A2 mengirim secret, VK atau recovery melalui RSA-OAEP. Server memiliki private key transport, mendekripsi muatan, menurunkan KEK Argon2id dan membuka DEK. VK tersedia di klien serta di RAM server saat membuka atau memeriksa sesi. Server dapat mendekripsi entri dengan DEK tersebut. String JavaScript dan salinan memori berpotensi bertahan setelah operasi. TLS serta pembersihan buffer tidak mengatasi kepercayaan tersebut.

Klien sekarang menghasilkan DEK acak 32 bita dan kunci tanda tangan P-256 terpisah lewat Web Crypto. KEK diturunkan lokal dengan @noble/hashes 2.0.1 Argon2id, 19.456 KiB, 2 iterasi, paralelisme 1, salt 16 bita. VK simetris A2 dihapus. Sesi memegang CryptoKey non-ekstraktabel untuk tanda tangan dan DEK. Bundel 64 bita berisi DEK dan skalar privat P-256. AES-GCM dengan nonce acak 12 bita dan tag 16 bita membungkus bundel memakai KEK atau kunci pemulihan acak 32 bita milik pengguna. AAD memuat profil, tujuan, versi DEK, versi pembungkus dan public key. Server menyimpan salt, public key, pembungkus dan versi. Tidak ada private key transport atau operasi dekripsi di API. Data server tidak menyediakan material dekripsi langsung. Frasa lemah tetap berisiko terhadap tebakan luring.

POST /me/vault menerima purpose create, open, check atau rotate. Database menerbitkan nonce UUID acak 60 detik dengan identitas sesi dan profil dari server. Klien menandatangani array JSON UTF-8 berisi domain rk-vault-v1, nonce, sesi, profil, tujuan, versi kunci dan pembungkus, kedaluwarsa, public key yang diajukan, salt, pembungkus frasa dan recovery serta konteks operasi. Elemen opsional kosong bernilai null. ECDSA P-256 SHA-256 memakai tanda tangan P1363 64 bita. API memverifikasi dengan public key terdaftar. Database mengonsumsi nonce secara atomik dan memeriksa sesi lagi. Pembuatan pertama wajib verifikasi ulang dan bukti kunci baru. Rotasi lewat /open memerlukan tanda tangan lama, mengubah pembungkus dan mencabut sesi Vault. Public key tetap. Pemulihan lokal membuka bundel lalu membungkus ulang. Kunci recovery baru opsional. Jika tidak disertakan, pembungkus pemulihan lama dihapus. Tidak ada reset destruktif. Akun lama A2 tanpa public key diblokir, termasuk akses dengan login saja.

DELETE /me/vault mengunci sesi dan membatalkan tantangan. Check memerlukan bukti segar setiap kali dan akses aktif, dengan batas idle 15 menit. Logout, pencabutan, perubahan keanggotaan dan reset login mencabut akses. Objek diary memakai AAD JSON berisi rk-diary-v1, profil, ID, versi DEK dan revisi. Data terdekripsi hanya di klien. Pembaca lain, mood dan AI memerlukan desain terpisah sesuai D-40.




**Status:** Accepted sebagai kebijakan keamanan oleh Product Owner (2 Januari 2027). Desain dan bukti konsep (PoC) tersedia. **Belum ada implementasi produksi.** Implementasi Diary Vault terintegrasi dengan diary adalah acceptance gate pertama Sprint 06. Persetujuan desain bukan bukti keamanan produksi.

### Personal Diary · Checkpoint B

Migrasi 014 memberi akses lewat private_diary. Setiap permintaan content memakai X-Vault-Proof berisi JSON challenge, wrapVersion dan signature. Tujuan check. Konteks tanda tangan berupa array [diary, aksi, ID, revisi, ciphertext], dengan null untuk nilai yang tidak dipakai. Aksi list, read, create, update atau delete. Pada create, revisi null dan ciphertext terikat revisi 1. Pada update, revisi adalah revisi saat ini dan ciphertext terikat revisi berikutnya. Pada delete, X-Diary-Revision menentukan revisi. PostgreSQL mengonsumsi challenge, memeriksa Vault aktif dan melakukan operasi dalam transaksi yang sama. Konflik revisi menghasilkan 409. Penghapusan lunak menyembunyikan entri.

Tanggal lokal dan tulisan ada di JSON terenkripsi. Kolom local_day memakai tanggal tetap 1970-01-01 untuk memenuhi skema lama. Daftar hanya memuat baris private_vault milik profil dari sesi dan versi kunci saat ini. Web mendekripsi dan mencari di memori. Tidak ada pencarian teks di server. Penutupan tab, halaman tersembunyi, logout dan idle 15 menit mengunci tampilan. Sesi browser dan server mempunyai penghitung idle terpisah.

Migrasi 015 menambahkan draf satu per ruang pribadi asal dan ID keanggotaan penulis. Ciphertext draf memakai domain `rk-diary-draft-v1` dengan profil, versi DEK, ruang dan UUID revisi. Array bukti `[diary-draft, aksi, ruang, UUID lama, UUID baru, ciphertext]` memakai null pada nilai yang tak digunakan. Draf tersimpan otomatis saat jeda mengetik. Penguncian manual dan pemilih ruang menunggu penyimpanan yang sedang dijadwalkan. Saat tab disembunyikan mendadak, perubahan yang belum dikirim bisa hilang. Vault harus dibuka lagi untuk memulihkan draf sampai tenggat 30 hari.

### Sharing · Checkpoint C (D-46)

Kunci penerima memakai ECDH P-256. Browser menghasilkan pasangan kunci dan mengenkripsi skalar privat dengan DEK Vault penerima. Server menyimpan public key dan UUID versi. Enrollment dan rotasi memakai bukti Vault. Penulis memasukkan fingerprint SHA-256 yang dikonfirmasi langsung melalui saluran yang dikenali. Browser membandingkannya dengan fingerprint public key yang akan dipakai. PostgreSQL memeriksa ulang public key, UUID versi, ruang dan keanggotaan setiap amplop. Jika daftar anggota aktif yang memenuhi syarat berubah sebelum penerbitan keluarga, transaksi mengembalikan 409. Anggota mandiri tanpa kunci siap memblokir publikasi keluarga lengkap. Akun kelolaan dan profil tanpa login dikecualikan. Satu publikasi menerima paling banyak 100 penerima.

Browser menghasilkan kunci AES-GCM 256 bit per publikasi entri dan pasangan ECDH ephemeral per penerima. HKDF-SHA-256 menurunkan KEK pembungkus per penerima. AAD entri memuat domain, ruang, profil penulis, ID entri, revisi isi dan revisi akses. AAD amplop juga memuat ID keanggotaan penerima, versi dan public key penerima serta public key ephemeral. Hanya salinan isi dan tanggal yang dapat dipublikasikan. Endpoint baca mengulang validasi keanggotaan penulis dan penerima, status ruang, status penulis, versi kunci dan revisi isi. Grant memakai ID keanggotaan asal, sehingga penerima yang bergabung lagi memerlukan grant baru. Penerbitan ulang membuat kunci baru. Revisi isi yang berubah menghentikan seluruh akses ke publikasi lama sampai versi baru dibagikan. Menu pembaca memeriksa akses tiap 15 detik, saat membuka entri, dan membuang tampilan setelah penolakan atau penguncian Vault.

Format bukti `[sharing, aksi, ruang, ID entri, binding]`. Aksi `get-key`, `directory`, `get-audience`, `list` dan `read` memakai binding null. `put-key` menandatangani `[version, previous, publicKey, wrappedKey]`. `put-audience` menandatangani `[mode, revision, accessRevision, ciphertext, recipients]` dengan tiap amplop dalam urutan `[memberId, keyVersion, publicKey, ephemeralKey, wrappedKey]`. Ruang, entri atau nilai opsional diisi null jika tak digunakan.

### Mood · Checkpoint D

Migrasi 016 memisahkan mood dari tabel historis. Browser membuat ID tanggal pseudonim dengan HMAC-SHA-256 memakai kunci terpisah dari HKDF atas DEK, terskop profil. Tanggal, nilai dan catatan hanya berada di ciphertext AES-GCM yang terikat domain, profil, versi DEK, ID dan revisi. Bukti `[mood, aksi, ID, revisi, ciphertext]`. Penghapusan meniadakan ciphertext dan mempertahankan revisi untuk mencegah penyuntingan usang. Kalender, riwayat dan hubungan dengan tanggal entri dikerjakan di browser. Server masih mengetahui jumlah catatan, operasi dan pemakaian ulang ID per tanggal.

### Refleksi mock · Checkpoint E

Migrasi 018 memakai persetujuan per `mock-local-v1` untuk akun mandiri dewasa. Simpan diary selesai sebelum browser mencoba refleksi. Setelah claim, mock memproses teks pada browser dengan Vault terbuka. Server hanya menyimpan status, ID, revisi, persetujuan, UUID percobaan dan ciphertext. AAD `rk-reflection-mock-v1` terikat profil, versi DEK, entri, revisi, consent dan UUID percobaan. Bukti `[reflection, aksi, ID entri, binding]`. Binding null untuk `get-consent`, `revoke` dan `read`. `grant` menandatangani `[policyVersion]`, `claim` menandatangani `[revision, consentId]`, dan `complete` menandatangani `[revision, consentId, attempt, ciphertext]`. Satu lease 30 detik per revisi. Hasil terlambat ditolak setelah revisi berubah, entri dihapus, lease habis, akses ditutup atau consent dicabut. Pencabutan membersihkan ciphertext hasil. Pembaruan audience tidak menulis ke tabel pekerjaan. Penyedia nyata, retensi eksternal dan persetujuan anak masih Deferred menurut D-07.

## Riwayat · Adendum implementasi A2 · Sprint 06

A1 diterima Product Owner. Kebijakan D-40 dan larangan mengirim VK atau rahasia polos lebih ketat daripada contoh alur awal di bawah. Bagian ini menggantikan contoh pengiriman rahasia dan pengembalian VK untuk uji lokal. Pilihan transport berikut memerlukan tinjauan keamanan. Server dipercaya selama operasi, karena server memproses nilai sesaat di memori. Desain ini tidak melindungi terhadap server aktif yang sudah dikuasai.

- Semua jalur memakai awalan `/api/v1`, Bearer dan respons `no-store`. SessionGuard memuat identitas dari sesi database melalui Sessions.lookup dan session_account. Fungsi vault_gate mengunci akun dan sesi, memeriksa auth_state dan menolak akun kelolaan. Tidak ada ID identitas dalam DTO.
- `POST /me/vault` dengan badan kosong mengembalikan status keberadaan, versi jika tersedia, tantangan acak 32 bita dalam heksadesimal dan kunci publik SPKI DER base64url. Tantangan berlaku 60 detik, sekali pakai, terikat sesi. Respons tidak membuktikan Vault terbuka.
- Tiga POST berikut memakai VaultEnvelope dengan challenge dan ciphertext. Enkripsi JSON UTF-8 memakai RSA-OAEP 3072 bit, SHA-256, label UTF-8 berupa challenge diikuti tanda | dan aksi create, open atau check. Hasil base64url tanpa padding. Gunakan tantangan baru untuk setiap operasi. Wajib TLS dengan server terautentikasi di luar pengujian loopback. Kunci transport privat dan tantangan hanya di proses API lokal. Perubahan proses mengharuskan tantangan baru.
- `POST /me/vault/create` memerlukan verifikasi ulang login. Muatan terenkripsi berisi secret dan opsional recovery. Frasa minimal 12 karakter, maksimal 96 bita UTF-8, tanpa spasi tepi dan tidak seluruhnya angka. Klien membuat recovery dari 32 bita acak dan menyimpannya sendiri di luar aplikasi. Jangan pakai ulang kata sandi login. Penimpaan Vault ditolak 409.
- `POST /me/vault/open` menerima secret dan vk. Klien membuat VK acak 32 bita baru setiap kali, hanya di memori. VK dan recovery dikodekan sebagai 64 digit hex kecil di dalam amplop. Untuk penggantian kirim secret dan next. Untuk pemulihan kirim recovery dan next. Keduanya menaikkan wrapVersion, mempertahankan DEK serta kunci pemulihan yang ada, dan mencabut semua sesi Vault akun. Tidak ada reset destruktif.
- `POST /me/vault/check` menerima vk dalam amplop. Server membuka pembungkus AES-GCM dengan AAD berisi tujuan, sesi, akun, profil, versi DEK dan versi pembungkus. Perpanjang 15 menit hanya jika pembungkus masih sama, belum kedaluwarsa dan sesi masih sah. Hasil boolean tidak boleh dipakai sebagai tiket untuk membaca entri.
- `DELETE /me/vault` tanpa muatan mengunci sesi tersebut. Pencabutan sesi login membersihkan pembungkus akun melalui trigger. Salinan data dan kunci yang sudah diambil pihak lain tidak bisa ditarik kembali.
- Implementasi lokal memakai Argon2id dari Node 24 dan AES-256-GCM yang sama dengan A1. Kunci Data versi 1. Penggantian frasa tidak merotasi DEK. Operasi sinkron, manajemen memori JavaScript, batas laju per proses, rotasi recovery dan strategi multiproses perlu ditinjau sebelum produksi. Penghapusan buffer eksplisit tidak menjamin penghapusan string, salinan internal atau heap.
- Belum ada enrollment independen untuk anak kelolaan. Semua operasi Vault mereka ditolak. Konversi D-44 tetap tertutup. Jalur isi diary, mood dan refleksi belum diaktifkan. Setiap operasi konten kelak membutuhkan bukti baru yang mengikat tindakan dan objek serta pemeriksaan ulang sesi saat akses.

## Konteks awal

Bukti di Sprint 05 (`children-db.mjs` dan `sprint05.mjs`, tes "KETERBATASAN DIKETAHUI"): wali yang mengatur ulang PIN menentukan kredensial baru, dapat masuk sebagai anak lewat `POST /auth/child` dan memperoleh sesi profil penulis. Otorisasi baca diary di database (`read_journal`) berbasis profil pelaku, jadi sesi itu membuka diary. Kredensial login tidak dapat membedakan anak dari wali yang mengetahui PIN-nya. Karena itu keamanan diary tidak boleh bergantung pada kredensial login.

## Keputusan

Diary privat dienkripsi dengan kunci yang hanya dapat dibuka oleh **rahasia Vault** milik penulis. Rahasia itu tidak sama dengan PIN atau kata sandi, tidak dapat ditentukan atau diatur ulang pihak lain dan tidak pernah disimpan server. Reset PIN, pemulihan akun login, perubahan peran dan konversi akun tidak menyentuh Vault.

### Hierarki kunci

| Kunci | Asal | Disimpan di server | Fungsi |
|---|---|---|---|
| Rahasia Vault | Dipilih pengguna (frasa sandi, minimal 12 karakter, bukan PIN) | **Tidak pernah** | Sumber KEK |
| KEK | Argon2id(rahasia, salt acak 16 bita, parameter tercatat) | Tidak | Membungkus DEK |
| DEK (kunci data) | 32 bita acak dari CSPRNG, satu per versi kunci | Hanya bentuk terbungkus | Mengenkripsi entri, draf dan refleksi |
| Kunci pemulihan | 32 bita acak, ditampilkan sekali kepada pengguna | Tidak. Hanya DEK terbungkus olehnya | Jalur pemulihan opsional milik pengguna |
| Kunci sesi Vault (VK) | 32 bita acak per pembukaan Vault | Tidak (hanya di memori klien selama sesi) | Membungkus salinan DEK sementara di server |

Primitif: AES-256-GCM (enkripsi terautentikasi dan pembungkus kunci dengan AAD terikat profil, jenis dan versi) dari OpenSSL lewat `node:crypto`, Argon2id dan HKDF dari `node:crypto` (Node 24). **Tidak ada algoritma buatan sendiri.** Entri memakai nonce 96 bit acak dan AAD berisi ID profil, ID entri dan versi kunci, sehingga ciphertext tidak dapat dipindah antar entri atau pengguna. Versi kunci disimpan di tiap ciphertext dan pembungkus untuk rotasi. Pustaka kriptografi tambahan (misalnya libsodium) dievaluasi pada Sprint 06 sebelum produksi. PoC tidak menambah dependensi.

### Pembukaan dan penguncian

1. Pengguna memasukkan rahasia Vault ke klien. Klien mengirimnya lewat TLS ke endpoint pembukaan khusus. Server menurunkan KEK, membuka DEK, membuat VK acak, membungkus DEK dengan VK dan menyimpan **hanya DEK terbungkus-VK** beserta ID sesi login, waktu kedaluwarsa dan penghitung percobaan. Server segera membuang rahasia, KEK dan DEK dari memori.
2. Klien menyimpan VK **hanya di memori halaman** (bukan `localStorage`, `sessionStorage`, cookie atau log) dan mengirimkannya pada setiap permintaan diary lewat header khusus. Tanpa VK, DEK terbungkus-VK tidak berguna.
3. Server membuka DEK per permintaan, memakainya dan membuangnya. Tidak ada cache DEK di proses.
4. Vault terkunci saat: kedaluwarsa menganggur (usulan 15 menit), pengguna mengunci, logout, **reset PIN**, pencabutan sesi, atau perubahan keanggotaan yang relevan. Semua pembungkus terikat-VK untuk akun itu dihapus.
5. Access token dan refresh token **tidak** memuat dan tidak dapat menurunkan VK atau DEK.

### Pembuatan, penggantian dan pemulihan

- Vault dibuat sekali per profil oleh pemilik yang sedang masuk dengan kredensialnya, setelah verifikasi ulang. **Jika Vault sudah ada, pembuatan Vault baru ditolak** kecuali pemilik membuktikan rahasia lama atau kunci pemulihan.
- Penggantian rahasia (mengetahui rahasia lama): bungkus ulang DEK yang sama dengan KEK baru, versi pembungkus naik.
- Pemulihan dengan kunci pemulihan: membuka DEK lalu menetapkan rahasia baru. Kunci pemulihan baru dapat dibuat.
- **Reset Vault tanpa rahasia lama atau kunci pemulihan** (misalnya lupa semua): hanya dengan menghapus kemampuan membuka entri lama. Dibuat DEK baru. Entri lama tetap terenkripsi dan permanen tidak terbaca. Tindakan ini tidak memberi akses ke entri lama kepada siapa pun dan wali tidak dapat memulainya. Pengguna diberi peringatan jelas sebelum melakukannya.
- Pemulihan akun login (email, kode pemulihan akun, reset PIN, reset kata sandi) **tidak pernah** memulihkan atau membuka Vault.
- Kehilangan rahasia dan kunci pemulihan berarti diary lama tidak dapat dipulihkan. Ini diterima dan dijelaskan kepada pengguna.

### Cakupan perlindungan

| Data | Perlakuan |
|---|---|
| Isi diary (`journals.body_cipher`) | DEK, AES-256-GCM, AAD terikat |
| Draf diary privat | Sama. Draf lokal ke server dienkripsi sebelum disimpan. Draf pengaturan keluarga tidak termasuk |
| Refleksi AI pribadi (`reflections.result_cipher`) | Dienkripsi dengan DEK yang sama. Data turunan dan cache refleksi sama |
| Pencarian atau indeks teks | Tidak disimpan di server. Pencarian dilakukan di klien setelah Vault terbuka atau ditunda |
| Cadangan | Hanya ciphertext dan DEK terbungkus. Tanpa rahasia, kunci pemulihan atau VK |
| Log, audit, riwayat | Tidak memuat isi, judul, panjang yang presisi atau rahasia. Audit hanya "diary dibuat" tanpa tautan ke keluarga |
| Metadata sensitif | Perlu keputusan: `mood` (nilai 1–5), `local_day` dan jumlah entri di skema 001 berupa teks biasa. Usulan: mood dan hari entri dienkripsi atau dikaburkan sebelum fitur mood Sprint 06 |

### Dampak terhadap AI Reflection

- Refleksi hanya memakai satu jalur: **pengguna memberi persetujuan, Vault sedang terbuka dan permintaan membawa VK sah**. Server membuka DEK per permintaan, mengirim isi entri ke penyedia AI hanya untuk pemilik, lalu menyimpan hasil terenkripsi DEK.
- **Background worker tidak pernah memegang DEK atau VK.** Antrian hanya memuat ID entri dan status, tanpa isi. Jika Vault terkunci saat diary disimpan, refleksi menunggu sampai pengguna membuka Vault berikutnya, atau pengguna memilih tidak meminta refleksi.
- Penyedia AI menerima teks diary saat refleksi diminta. Ini tetap memerlukan persetujuan per versi, evaluasi penyedia dan retensi (D-07), dan bukan bagian enkripsi simpanan.
- Diary privat, refleksi dan data turunan tidak pernah menjadi sumber rekomendasi keluarga, kalender, saran atau notifikasi (BR-07).

### Kontrak keamanan wajib untuk Sprint 06

1. Tidak ada endpoint atau fungsi yang mengembalikan isi diary privat tanpa VK sah. Otorisasi sesi login saja tidak cukup.
2. `journals.body_cipher` dan `reflections.result_cipher` hanya berisi ciphertext. Kolom teks biasa tidak boleh dibuat untuk isi.
3. Endpoint Vault tidak menerima ID profil dari klien. Profil selalu dari sesi.
4. Reset PIN, pencabutan sesi, logout dan perubahan akun menghapus sesi Vault.
5. Pembuatan Vault baru ditolak bila ada Vault. Tidak ada jalur administratif yang membuat, membuka atau mengganti Vault orang lain.
6. Tes wajib: wali masuk sebagai anak setelah reset PIN tidak dapat membuka diary, kunci Vault tidak dapat diperoleh dari token, dan Vault yang diganti tidak membuka entri lama.
7. Tidak ada rahasia Vault, VK atau DEK di log, respons, `localStorage` atau berkas.

## Konsekuensi

- Keamanan diary bergantung pada rahasia pengguna. Tidak ada bypass, jadi dukungan tidak dapat memulihkan diary yang hilang.
- Pencarian dan fitur turunan (ringkasan, saran) membutuhkan Vault terbuka.
- Biaya Argon2id ditanggung saat pembukaan Vault. Parameter perlu diuji pada perangkat sasaran.
- Ancaman yang tidak dicakup dicantumkan di [threat model](THREAT-MODEL-DIARY-VAULT.md).

## Bukti konsep

`apps/api/src/vault-poc.ts` dan `apps/api/tests/vault-poc.test.ts` memakai data fiktif dan hanya `node:crypto`. Mereka membuktikan pemisahan keamanan login dan diary pada model di atas. PoC tidak terhubung ke endpoint, database atau diary apa pun.
